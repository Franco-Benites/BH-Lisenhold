package postgres

import (
	"context"
	"crypto/sha256"
	"encoding/binary"
	"encoding/hex"
	"errors"
	"io"
	"net/netip"
	"regexp"
	"time"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgconn"
	"github.com/jackc/pgx/v5/pgxpool"

	"github.com/Franco-Benites/BH-Lisenhold/backend/internal/identity/domain"
)

// LimitStage identifies an independent account throttling stage.
// Both TOTP and recovery codes share StageFactor (FR-019).
type LimitStage string

const (
	StagePassword LimitStage = "password"
	StageFactor   LimitStage = "factor"
)

// LimitReason reports which scope rejected an admission request.
type LimitReason string

const (
	LimitNone            LimitReason = ""
	LimitIPExceeded      LimitReason = "ip_limit"
	LimitAccountBlocked  LimitReason = "account_blocked"
	LimitAccountCapacity LimitReason = "account_capacity"
)

var (
	ErrInvalidLimitConfig  = errors.New("invalid sign-in limit configuration")
	ErrAttemptNotFound     = errors.New("sign-in attempt not found")
	ErrWidgetTokenReplayed = errors.New("widget token digest already reserved")
	ErrReservationNotFound = errors.New("in-flight reservation not found")

	uuidFormat = regexp.MustCompile(`^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$`)
)

// StagePolicy configures the rolling failure window, fixed pause, and bounded
// in-flight reservation TTL for one account stage.
type StagePolicy struct {
	MaxFailures int
	Window      time.Duration
	Pause       time.Duration
	InFlightTTL time.Duration
}

// LimitPolicy holds configurable sign-in throttling rules matching authentication.md.
type LimitPolicy struct {
	Password      StagePolicy
	Factor        StagePolicy
	IPSubmissions int
	IPWindow      time.Duration
}

// DefaultLimitPolicy returns the approved FR-019 defaults:
// 5 password failures in 15m (15m pause), 5 combined factor failures in 15m
// (15m pause), and 60 admitted submissions per trusted IP in 60s.
func DefaultLimitPolicy() LimitPolicy {
	return LimitPolicy{
		Password: StagePolicy{
			MaxFailures: 5,
			Window:      15 * time.Minute,
			Pause:       15 * time.Minute,
			InFlightTTL: time.Minute,
		},
		Factor: StagePolicy{
			MaxFailures: 5,
			Window:      15 * time.Minute,
			Pause:       15 * time.Minute,
			InFlightTTL: time.Minute,
		},
		IPSubmissions: 60,
		IPWindow:      60 * time.Second,
	}
}

// Validate checks that every limit count and duration is strictly positive.
func (p LimitPolicy) Validate() error {
	if !validStagePolicy(p.Password) || !validStagePolicy(p.Factor) {
		return ErrInvalidLimitConfig
	}
	if p.IPSubmissions < 1 || p.IPWindow <= 0 {
		return ErrInvalidLimitConfig
	}
	return nil
}

func validStagePolicy(s StagePolicy) bool {
	return s.MaxFailures >= 1 && s.Window > 0 && s.Pause > 0 && s.InFlightTTL > 0
}

func (p LimitPolicy) forStage(stage LimitStage) (StagePolicy, bool) {
	switch stage {
	case StagePassword:
		return p.Password, true
	case StageFactor:
		return p.Factor, true
	default:
		return StagePolicy{}, false
	}
}

// AdmitRequest requests atomic IP and account-stage capacity admission.
type AdmitRequest struct {
	SourceIP      netip.Addr
	SubjectDigest []byte
	Stage         LimitStage
	Now           time.Time
}

// Admission describes the result of an atomic throttling decision.
// On denial, no allowance is consumed and no penalty is extended.
type Admission struct {
	Allowed           bool
	Reason            LimitReason
	ReservationID     int64
	AdmissionID       int64
	RetryUntil        time.Time
	RetryAfterSeconds int64
}

// FailureRequest converts an admitted in-flight reservation into a counted
// credential or factor failure.
type FailureRequest struct {
	SubjectDigest []byte
	Stage         LimitStage
	ReservationID int64
	Now           time.Time
}

// FailureOutcome reports whether the recorded failure started a fixed pause.
// The triggering failure itself still returns its normal authentication denial.
type FailureOutcome struct {
	FailedCount  int
	Blocked      bool
	BlockedUntil time.Time
}

// CleanupResult counts expired state released during maintenance.
type CleanupResult struct {
	ReleasedDigests int64
	DeletedAttempts int64
	DeletedIPRows   int64
	DeletedSamples  int64
	DeletedBlocks   int64
}

// AttemptRepository persists short-lived sign-in attempts, shared five-minute
// widget token digest reservations, and cross-instance rolling limit state in
// PostgreSQL 17. It never stores raw widget tokens, passwords, or factor codes,
// and keeps every database transaction short without external or crypto calls.
type AttemptRepository struct {
	pool   *pgxpool.Pool
	policy LimitPolicy
}

// NewAttemptRepository validates pool and policy and returns a repository ready
// for concurrent multi-instance use against the 002_04_access.sql schema.
func NewAttemptRepository(pool *pgxpool.Pool, policy LimitPolicy) (*AttemptRepository, error) {
	if pool == nil {
		return nil, ErrInvalidLimitConfig
	}
	if err := policy.Validate(); err != nil {
		return nil, err
	}
	return &AttemptRepository{pool: pool, policy: policy}, nil
}

// AccountLimitKey derives an opaque SHA-256 subject digest scoped to role and
// normalized identifier. Unknown identifiers produce keys indistinguishable from
// real accounts without disclosing existence.
func AccountLimitKey(role domain.Role, normalizedIdentifier string) []byte {
	h := sha256.New()
	writeKeyPart(h, "bh-lisenhold:limit:v1")
	writeKeyPart(h, string(role))
	writeKeyPart(h, normalizedIdentifier)
	return h.Sum(nil)
}

func writeKeyPart(w io.Writer, value string) {
	var lenBuf [8]byte
	binary.BigEndian.PutUint64(lenBuf[:], uint64(len(value)))
	_, _ = w.Write(lenBuf[:])
	_, _ = io.WriteString(w, value)
}

// PostgreSQL stores whole microseconds. Keep the remaining nanoseconds alongside
// each timestamp so comparisons and round trips use the same instant as Go.
func subMicrosecondNS(t time.Time) int16 {
	return int16(t.Nanosecond() % 1000)
}

// CreateAttempt persists a new pending attempt before applying sign-in limits.
func (r *AttemptRepository) CreateAttempt(ctx context.Context, attempt domain.SignInAttempt) error {
	if err := attempt.Validate(); err != nil {
		return err
	}
	if attempt.State != domain.AttemptPending || !uuidFormat.MatchString(string(attempt.ID)) {
		return domain.ErrInvalidAttempt
	}
	if attempt.ExpiresAt.After(attempt.CreatedAt.Add(domain.AttemptWindow)) {
		return domain.ErrInvalidAttempt
	}
	var subject any
	if attempt.Subject != "" {
		if !uuidFormat.MatchString(attempt.Subject) {
			return domain.ErrInvalidAttempt
		}
		subject = attempt.Subject
	}
	var generation any
	if attempt.Generation > 0 {
		generation = attempt.Generation
	}
	var digest any
	if len(attempt.TokenDigest) > 0 {
		digest = attempt.TokenDigest
	}
	_, err := r.pool.Exec(ctx, `INSERT INTO sign_in_attempts (
		attempt_id, pre_authentication_binding, role, subject, generation,
		expected_widget_action, token_digest, verified_at, state, created_at, expires_at,
		created_at_subus_ns, expires_at_subus_ns
	) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)`,
		string(attempt.ID), attempt.PreAuthenticationBinding, string(attempt.Role),
		subject, generation, attempt.ExpectedWidgetAction, digest, attempt.VerifiedAt,
		string(attempt.State), attempt.CreatedAt.Truncate(time.Microsecond), attempt.ExpiresAt.Truncate(time.Microsecond),
		subMicrosecondNS(attempt.CreatedAt), subMicrosecondNS(attempt.ExpiresAt))
	if isUniqueViolation(err) {
		return ErrWidgetTokenReplayed
	}
	return err
}

const attemptSelectColumns = `attempt_id::text, pre_authentication_binding, role, subject::text, generation,
	expected_widget_action, token_digest, token_reserved_at, reserved_until, verified_at,
	state, created_at, expires_at, verified_at_subus_ns, created_at_subus_ns, expires_at_subus_ns`

// GetAttempt loads and validates one attempt, rejecting inconsistent restored
// rows (missing widget reservations or deadlines beyond the allowed window).
func (r *AttemptRepository) GetAttempt(ctx context.Context, id domain.AttemptID) (domain.SignInAttempt, error) {
	if !uuidFormat.MatchString(string(id)) {
		return domain.SignInAttempt{}, domain.ErrInvalidAttempt
	}
	row, err := scanAttemptRow(r.pool.QueryRow(ctx, `SELECT `+attemptSelectColumns+`
		FROM sign_in_attempts WHERE attempt_id = $1`, string(id)))
	if errors.Is(err, pgx.ErrNoRows) {
		return domain.SignInAttempt{}, ErrAttemptNotFound
	}
	if err != nil {
		return domain.SignInAttempt{}, err
	}
	return restoreAttempt(row)
}

// ReserveWidgetToken atomically reserves tokenDigest for five minutes in the
// namespace shared by both administrator and unit forms. Expired reservations
// for the same digest are released first; any live duplicate returns
// ErrWidgetTokenReplayed without modifying either attempt.
func (r *AttemptRepository) ReserveWidgetToken(ctx context.Context, id domain.AttemptID, tokenDigest []byte, now time.Time) (domain.SignInAttempt, error) {
	if !uuidFormat.MatchString(string(id)) || len(tokenDigest) == 0 || now.IsZero() {
		return domain.SignInAttempt{}, domain.ErrInvalidAttempt
	}
	var updated domain.SignInAttempt
	err := withinTx(ctx, r.pool, pgx.ReadWrite, func(tx pgx.Tx) error {
		if _, err := tx.Exec(ctx, `UPDATE sign_in_attempts
			SET token_digest = NULL, reserved_until = NULL
			WHERE token_digest = $1 AND reserved_until <= clock_timestamp()`, tokenDigest); err != nil {
			return err
		}
		row, err := scanAttemptRow(tx.QueryRow(ctx, `SELECT `+attemptSelectColumns+`
			FROM sign_in_attempts WHERE attempt_id = $1 FOR UPDATE`, string(id)))
		if errors.Is(err, pgx.ErrNoRows) {
			return ErrAttemptNotFound
		}
		if err != nil {
			return err
		}
		current, err := restoreAttempt(row)
		if err != nil {
			return err
		}
		if current.State != domain.AttemptPending || len(current.TokenDigest) != 0 {
			return domain.ErrAttemptTransition
		}
		if !now.Before(current.ExpiresAt) {
			return domain.ErrAttemptExpired
		}
		saved, err := scanAttemptRow(tx.QueryRow(ctx, `UPDATE sign_in_attempts
			SET token_digest = $2
			WHERE attempt_id = $1
			RETURNING `+attemptSelectColumns,
			string(id), tokenDigest))
		if isUniqueViolation(err) {
			return ErrWidgetTokenReplayed
		}
		if err != nil {
			return err
		}
		updated, err = restoreAttempt(saved)
		return err
	})
	return updated, err
}

// MarkVerified advances an admitted pending attempt (with a widget reservation)
// to verified before its deadline and preserves the exact verification instant.
func (r *AttemptRepository) MarkVerified(ctx context.Context, id domain.AttemptID, now time.Time) (domain.SignInAttempt, error) {
	if !uuidFormat.MatchString(string(id)) || now.IsZero() {
		return domain.SignInAttempt{}, domain.ErrInvalidAttempt
	}
	var updated domain.SignInAttempt
	err := withinTx(ctx, r.pool, pgx.ReadWrite, func(tx pgx.Tx) error {
		row, err := scanAttemptRow(tx.QueryRow(ctx, `SELECT `+attemptSelectColumns+`
			FROM sign_in_attempts WHERE attempt_id = $1 FOR UPDATE`, string(id)))
		if errors.Is(err, pgx.ErrNoRows) {
			return ErrAttemptNotFound
		}
		if err != nil {
			return err
		}
		current, err := restoreAttempt(row)
		if err != nil {
			return err
		}
		next, err := current.Verify(now)
		if err != nil {
			return err
		}
		saved, err := scanAttemptRow(tx.QueryRow(ctx, `UPDATE sign_in_attempts
			SET state = $2, verified_at = $3, verified_at_subus_ns = $4
			WHERE attempt_id = $1
			RETURNING `+attemptSelectColumns,
			string(id), string(next.State), next.VerifiedAt.Truncate(time.Microsecond), subMicrosecondNS(*next.VerifiedAt)))
		if err != nil {
			return err
		}
		updated, err = restoreAttempt(saved)
		return err
	})
	return updated, err
}

// StartChallenge binds a previously verified administrator attempt to the owner
// ID, active generation, and challenge deadline while preserving both VerifiedAt
// and the original widget token reservation window intact.
func (r *AttemptRepository) StartChallenge(ctx context.Context, id domain.AttemptID, adminID domain.AdministratorID, generation int64, expiresAt, now time.Time) (domain.SignInAttempt, error) {
	if !uuidFormat.MatchString(string(id)) || !uuidFormat.MatchString(string(adminID)) || generation <= 0 || now.IsZero() {
		return domain.SignInAttempt{}, domain.ErrInvalidAttempt
	}
	var updated domain.SignInAttempt
	err := withinTx(ctx, r.pool, pgx.ReadWrite, func(tx pgx.Tx) error {
		row, err := scanAttemptRow(tx.QueryRow(ctx, `SELECT `+attemptSelectColumns+`
			FROM sign_in_attempts WHERE attempt_id = $1 FOR UPDATE`, string(id)))
		if errors.Is(err, pgx.ErrNoRows) {
			return ErrAttemptNotFound
		}
		if err != nil {
			return err
		}
		current, err := restoreAttempt(row)
		if err != nil {
			return err
		}
		next, err := current.StartChallenge(adminID, generation, expiresAt, now)
		if err != nil {
			return err
		}
		saved, err := scanAttemptRow(tx.QueryRow(ctx, `UPDATE sign_in_attempts
			SET state = $2, subject = $3, generation = $4, expires_at = $5, expires_at_subus_ns = $6
			WHERE attempt_id = $1
			RETURNING `+attemptSelectColumns,
			string(id), string(next.State), next.Subject, next.Generation,
			next.ExpiresAt.Truncate(time.Microsecond), subMicrosecondNS(next.ExpiresAt)))
		if err != nil {
			return err
		}
		updated, err = restoreAttempt(saved)
		return err
	})
	return updated, err
}

// TerminateAttempt transitions a non-terminal attempt to a terminal state
// while preserving VerifiedAt and any live widget token reservation deadline.
func (r *AttemptRepository) TerminateAttempt(ctx context.Context, id domain.AttemptID, target domain.AttemptState, now time.Time) (domain.SignInAttempt, error) {
	if !uuidFormat.MatchString(string(id)) || now.IsZero() {
		return domain.SignInAttempt{}, domain.ErrInvalidAttempt
	}
	var updated domain.SignInAttempt
	err := withinTx(ctx, r.pool, pgx.ReadWrite, func(tx pgx.Tx) error {
		row, err := scanAttemptRow(tx.QueryRow(ctx, `SELECT `+attemptSelectColumns+`
			FROM sign_in_attempts WHERE attempt_id = $1 FOR UPDATE`, string(id)))
		if errors.Is(err, pgx.ErrNoRows) {
			return ErrAttemptNotFound
		}
		if err != nil {
			return err
		}
		current, err := restoreAttempt(row)
		if err != nil {
			return err
		}
		var next domain.SignInAttempt
		if target == domain.AttemptSuccess {
			next, err = current.CompleteSuccess(now)
		} else {
			next, err = current.Terminate(target, now)
		}
		if err != nil {
			return err
		}
		saved, err := scanAttemptRow(tx.QueryRow(ctx, `UPDATE sign_in_attempts
			SET state = $2
			WHERE attempt_id = $1
			RETURNING `+attemptSelectColumns,
			string(id), string(next.State)))
		if err != nil {
			return err
		}
		updated, err = restoreAttempt(saved)
		return err
	})
	return updated, err
}

// Admit checks the trusted source IP rolling window, active account block, and
// in-flight + failed account capacity atomically across instances. When any
// limit denies admission, it returns RetryUntil and ceiling-rounded
// RetryAfterSeconds without consuming allowance or extending penalties.
func (r *AttemptRepository) Admit(ctx context.Context, req AdmitRequest) (Admission, error) {
	ip, err := normalizeSourceIP(req.SourceIP)
	if err != nil {
		return Admission{}, err
	}
	stagePolicy, ok := r.policy.forStage(req.Stage)
	if !ok || len(req.SubjectDigest) == 0 || req.Now.IsZero() {
		return Admission{}, ErrInvalidLimitConfig
	}

	var result Admission
	err = withinTx(ctx, r.pool, pgx.ReadWrite, func(tx pgx.Tx) error {
		// Fixed lock order prevents deadlocks: IP key first, then account-stage key.
		if err := lockIPKey(ctx, tx, ip.String()); err != nil {
			return err
		}
		if err := lockAccountStageKey(ctx, tx, req.SubjectDigest, req.Stage); err != nil {
			return err
		}

		// Expire stale rows for these locked keys before evaluating capacity.
		if _, err := tx.Exec(ctx, `DELETE FROM ip_admissions WHERE source_ip = $1::inet AND expires_at <= $2`,
			ip.String(), req.Now); err != nil {
			return err
		}
		if _, err := tx.Exec(ctx, `DELETE FROM account_blocks WHERE subject_digest = $1 AND stage = $2 AND blocked_until <= $3`,
			req.SubjectDigest, string(req.Stage), req.Now); err != nil {
			return err
		}
		if _, err := tx.Exec(ctx, `DELETE FROM account_limit_samples WHERE subject_digest = $1 AND stage = $2 AND expires_at <= $3`,
			req.SubjectDigest, string(req.Stage), req.Now); err != nil {
			return err
		}

		var reason LimitReason
		var retryUntil time.Time

		var ipRelease time.Time
		ipErr := tx.QueryRow(ctx, `SELECT expires_at FROM (SELECT expires_at, count(*) OVER () total, row_number() OVER (ORDER BY expires_at, admission_id) rn FROM ip_admissions WHERE source_ip = $1::inet AND expires_at > $2) a WHERE total >= $3 AND rn = total - $3 + 1`, ip.String(), req.Now, r.policy.IPSubmissions).Scan(&ipRelease)
		if ipErr == nil {
			reason, retryUntil = LimitIPExceeded, ipRelease
		} else if !errors.Is(ipErr, pgx.ErrNoRows) {
			return ipErr
		}

		var blockedUntil time.Time
		err := tx.QueryRow(ctx, `SELECT blocked_until FROM account_blocks
			WHERE subject_digest = $1 AND stage = $2 AND blocked_until > $3`,
			req.SubjectDigest, string(req.Stage), req.Now).Scan(&blockedUntil)
		if err != nil && !errors.Is(err, pgx.ErrNoRows) {
			return err
		}
		if err == nil && blockedUntil.After(retryUntil) {
			reason = LimitAccountBlocked
			retryUntil = blockedUntil
		}

		// Failed checks can occupy every slot beyond a shorter fixed pause.
		var release time.Time
		capErr := tx.QueryRow(ctx, `SELECT expires_at FROM (
			SELECT expires_at, count(*) OVER () total,
				row_number() OVER (ORDER BY expires_at, sample_id) rn
			FROM account_limit_samples
			WHERE subject_digest = $1 AND stage = $2 AND expires_at > $3
		) a WHERE total >= $4 AND rn = total - $4 + 1`,
			req.SubjectDigest, string(req.Stage), req.Now, stagePolicy.MaxFailures).Scan(&release)
		if capErr == nil && release.After(retryUntil) {
			reason, retryUntil = LimitAccountCapacity, release
		} else if capErr != nil && !errors.Is(capErr, pgx.ErrNoRows) {
			return capErr
		}

		if reason != LimitNone {
			result = Admission{
				Allowed:           false,
				Reason:            reason,
				RetryUntil:        retryUntil,
				RetryAfterSeconds: ceilRetryAfterSeconds(retryUntil.Sub(req.Now)),
			}
			return nil
		}

		var admissionID int64
		if err := tx.QueryRow(ctx, `INSERT INTO ip_admissions (source_ip, admitted_at, expires_at)
			VALUES ($1::inet, $2, $3) RETURNING admission_id`,
			ip.String(), req.Now, req.Now.Add(r.policy.IPWindow)).Scan(&admissionID); err != nil {
			return err
		}
		var reservationID int64
		if err := tx.QueryRow(ctx, `INSERT INTO account_limit_samples (subject_digest, stage, state, recorded_at, expires_at)
			VALUES ($1, $2, 'in_flight', $3, $4) RETURNING sample_id`,
			req.SubjectDigest, string(req.Stage), req.Now, req.Now.Add(stagePolicy.InFlightTTL)).Scan(&reservationID); err != nil {
			return err
		}
		result = Admission{
			Allowed:       true,
			AdmissionID:   admissionID,
			ReservationID: reservationID,
		}
		return nil
	})
	return result, err
}

// ReleaseReservation releases an admitted in-flight capacity reservation without
// counting a failure. Calling it more than once is safe and idempotent.
func (r *AttemptRepository) ReleaseReservation(ctx context.Context, reservationID int64) error {
	if reservationID <= 0 {
		return nil
	}
	return withinTx(ctx, r.pool, pgx.ReadWrite, func(tx pgx.Tx) error {
		var subjectDigest []byte
		var stage string
		if err := tx.QueryRow(ctx, `SELECT subject_digest, stage FROM account_limit_samples
			WHERE sample_id = $1 AND state = 'in_flight'`, reservationID).Scan(&subjectDigest, &stage); errors.Is(err, pgx.ErrNoRows) {
			return nil
		} else if err != nil {
			return err
		}
		if err := lockAccountStageKey(ctx, tx, subjectDigest, LimitStage(stage)); err != nil {
			return err
		}
		_, err := tx.Exec(ctx, `DELETE FROM account_limit_samples
			WHERE sample_id = $1 AND subject_digest = $2 AND stage = $3 AND state = 'in_flight'`,
			reservationID, subjectDigest, stage)
		return err
	})
}

// RecordFailure atomically consumes an admitted in-flight reservation, records
// a failed proof sample, and starts a fixed pause when the rolling threshold is
// reached. Active penalties are never extended.
func (r *AttemptRepository) RecordFailure(ctx context.Context, req FailureRequest) (FailureOutcome, error) {
	stagePolicy, ok := r.policy.forStage(req.Stage)
	if !ok || len(req.SubjectDigest) == 0 || req.ReservationID <= 0 || req.Now.IsZero() {
		return FailureOutcome{}, ErrInvalidLimitConfig
	}

	var outcome FailureOutcome
	err := withinTx(ctx, r.pool, pgx.ReadWrite, func(tx pgx.Tx) error {
		if err := lockAccountStageKey(ctx, tx, req.SubjectDigest, req.Stage); err != nil {
			return err
		}
		if _, err := tx.Exec(ctx, `SELECT 1 FROM account_blocks WHERE subject_digest = $1 AND stage = $2 FOR UPDATE`, req.SubjectDigest, string(req.Stage)); err != nil {
			return err
		}
		if _, err := tx.Exec(ctx, `DELETE FROM account_blocks WHERE subject_digest = $1 AND stage = $2 AND blocked_until <= $3`, req.SubjectDigest, string(req.Stage), req.Now); err != nil {
			return err
		}
		tag, err := tx.Exec(ctx, `DELETE FROM account_limit_samples
			WHERE sample_id = $1 AND subject_digest = $2 AND stage = $3
				AND state = 'in_flight' AND expires_at > $4`,
			req.ReservationID, req.SubjectDigest, string(req.Stage), req.Now)
		if err != nil {
			return err
		}
		if tag.RowsAffected() != 1 {
			return ErrReservationNotFound
		}
		if _, err := tx.Exec(ctx, `DELETE FROM account_limit_samples WHERE subject_digest = $1 AND stage = $2 AND expires_at <= $3`,
			req.SubjectDigest, string(req.Stage), req.Now); err != nil {
			return err
		}

		if _, err := tx.Exec(ctx, `INSERT INTO account_limit_samples (subject_digest, stage, state, recorded_at, expires_at)
			VALUES ($1, $2, 'failed', $3, $4)`,
			req.SubjectDigest, string(req.Stage), req.Now, req.Now.Add(stagePolicy.Window)); err != nil {
			return err
		}

		var failedCount int
		if err := tx.QueryRow(ctx, `SELECT count(*) FROM account_limit_samples
			WHERE subject_digest = $1 AND stage = $2 AND state = 'failed' AND expires_at > $3`,
			req.SubjectDigest, string(req.Stage), req.Now).Scan(&failedCount); err != nil {
			return err
		}
		outcome.FailedCount = failedCount

		if failedCount >= stagePolicy.MaxFailures {
			candidate := req.Now.Add(stagePolicy.Pause)
			var blockedUntil time.Time
			if err := tx.QueryRow(ctx, `INSERT INTO account_blocks (subject_digest, stage, blocked_until)
				VALUES ($1, $2, $3)
				ON CONFLICT (subject_digest, stage) DO UPDATE
				SET blocked_until = CASE
					WHEN account_blocks.blocked_until <= $4 THEN EXCLUDED.blocked_until
					ELSE account_blocks.blocked_until
				END
				RETURNING blocked_until`,
				req.SubjectDigest, string(req.Stage), candidate, req.Now).Scan(&blockedUntil); err != nil {
				return err
			}
			outcome.Blocked = true
			outcome.BlockedUntil = blockedUntil
		}
		return nil
	})
	return outcome, err
}

// CleanupExpired releases elapsed widget reservations (honoring the database
// trigger's clock_timestamp guard) and deletes expired attempts and limit rows.
func (r *AttemptRepository) CleanupExpired(ctx context.Context, now time.Time) (CleanupResult, error) {
	if now.IsZero() {
		return CleanupResult{}, ErrInvalidLimitConfig
	}
	var res CleanupResult
	err := withinTx(ctx, r.pool, pgx.ReadWrite, func(tx pgx.Tx) error {
		tag, err := tx.Exec(ctx, `UPDATE sign_in_attempts
			SET token_digest = NULL, reserved_until = NULL
			WHERE token_digest IS NOT NULL AND reserved_until <= LEAST($1::timestamptz, clock_timestamp())`, now)
		if err != nil {
			return err
		}
		res.ReleasedDigests = tag.RowsAffected()

		tag, err = tx.Exec(ctx, `DELETE FROM sign_in_attempts
			WHERE (expires_at, expires_at_subus_ns) <= ($1, $2) AND token_digest IS NULL`,
			now.Truncate(time.Microsecond), subMicrosecondNS(now))
		if err != nil {
			return err
		}
		res.DeletedAttempts = tag.RowsAffected()

		tag, err = tx.Exec(ctx, `DELETE FROM ip_admissions WHERE expires_at <= $1`, now)
		if err != nil {
			return err
		}
		res.DeletedIPRows = tag.RowsAffected()

		tag, err = tx.Exec(ctx, `DELETE FROM account_blocks WHERE blocked_until <= $1`, now)
		if err != nil {
			return err
		}
		res.DeletedBlocks = tag.RowsAffected()

		tag, err = tx.Exec(ctx, `DELETE FROM account_limit_samples WHERE expires_at <= $1`, now)
		if err != nil {
			return err
		}
		res.DeletedSamples = tag.RowsAffected()
		return nil
	})
	return res, err
}

func lockIPKey(ctx context.Context, tx pgx.Tx, ipText string) error {
	_, err := tx.Exec(ctx, `SELECT pg_advisory_xact_lock(hashtextextended(current_schema() || '|ip|' || $1, 0))`, ipText)
	return err
}

func lockAccountStageKey(ctx context.Context, tx pgx.Tx, subjectDigest []byte, stage LimitStage) error {
	key := string(stage) + "|" + hex.EncodeToString(subjectDigest)
	_, err := tx.Exec(ctx, `SELECT pg_advisory_xact_lock(hashtextextended(current_schema() || '|acct|' || $1, 0))`, key)
	return err
}

func normalizeSourceIP(addr netip.Addr) (netip.Addr, error) {
	if !addr.IsValid() {
		return netip.Addr{}, ErrInvalidLimitConfig
	}
	// An IPv6 zone identifies a local interface and is not part of an inet address.
	return addr.WithZone("").Unmap(), nil
}

func ceilRetryAfterSeconds(remaining time.Duration) int64 {
	if remaining <= 0 {
		return 0
	}
	secs := remaining / time.Second
	if remaining%time.Second != 0 {
		secs++
	}
	return int64(secs)
}

func isUniqueViolation(err error) bool {
	var pgErr *pgconn.PgError
	return errors.As(err, &pgErr) && pgErr.Code == "23505"
}

type attemptRow struct {
	ID              string
	Binding         []byte
	Role            string
	Subject         *string
	Generation      *int64
	WidgetAction    string
	TokenDigest     []byte
	TokenReservedAt *time.Time
	ReservedUntil   *time.Time
	VerifiedAt      *time.Time
	State           string
	CreatedAt       time.Time
	ExpiresAt       time.Time
}

func scanAttemptRow(row pgx.Row) (attemptRow, error) {
	var r attemptRow
	var verifiedNS, createdNS, expiresNS int16
	err := row.Scan(
		&r.ID, &r.Binding, &r.Role, &r.Subject, &r.Generation,
		&r.WidgetAction, &r.TokenDigest, &r.TokenReservedAt, &r.ReservedUntil,
		&r.VerifiedAt, &r.State, &r.CreatedAt, &r.ExpiresAt, &verifiedNS, &createdNS, &expiresNS,
	)
	if err != nil {
		return attemptRow{}, err
	}
	if r.VerifiedAt != nil {
		*r.VerifiedAt = r.VerifiedAt.Add(time.Duration(verifiedNS))
	}
	r.CreatedAt = r.CreatedAt.Add(time.Duration(createdNS))
	r.ExpiresAt = r.ExpiresAt.Add(time.Duration(expiresNS))
	return r, nil
}

// restoreAttempt validates persisted sign_in_attempts rows against domain rules
// and the T032 restoration invariants:
//   - pending and verified attempts cannot exceed CreatedAt + AttemptWindow.
//   - verified and challenge attempts must have an exact VerifiedAt and proof of
//     widget token reservation (either currently reserved or previously reserved
//     and later released after expiry).
//   - challenge attempts cannot exceed VerifiedAt + AttemptWindow.
func restoreAttempt(row attemptRow) (domain.SignInAttempt, error) {
	role := domain.Role(row.Role)
	state := domain.AttemptState(row.State)
	if row.CreatedAt.IsZero() || row.ExpiresAt.IsZero() || !row.ExpiresAt.After(row.CreatedAt) {
		return domain.SignInAttempt{}, domain.ErrInvalidAttempt
	}
	if (len(row.TokenDigest) == 0) != (row.ReservedUntil == nil) {
		return domain.SignInAttempt{}, domain.ErrInvalidAttempt
	}
	if len(row.TokenDigest) > 0 && (row.TokenReservedAt == nil || row.TokenReservedAt.IsZero()) {
		return domain.SignInAttempt{}, domain.ErrInvalidAttempt
	}
	if row.TokenReservedAt != nil && row.TokenReservedAt.IsZero() {
		return domain.SignInAttempt{}, domain.ErrInvalidAttempt
	}

	var subject string
	if row.Subject != nil {
		subject = *row.Subject
	}
	var generation int64
	if row.Generation != nil {
		if *row.Generation <= 0 {
			return domain.SignInAttempt{}, domain.ErrInvalidAttempt
		}
		generation = *row.Generation
	}

	var verifiedAt *time.Time
	if row.VerifiedAt != nil {
		if row.VerifiedAt.IsZero() || row.VerifiedAt.Before(row.CreatedAt) {
			return domain.SignInAttempt{}, domain.ErrInvalidAttempt
		}
		v := *row.VerifiedAt
		verifiedAt = &v
	}

	hasReservationProof := len(row.TokenDigest) > 0 || row.TokenReservedAt != nil
	switch state {
	case domain.AttemptPending:
		if verifiedAt != nil || row.ExpiresAt.After(row.CreatedAt.Add(domain.AttemptWindow)) {
			return domain.SignInAttempt{}, domain.ErrInvalidAttempt
		}
	case domain.AttemptVerified:
		if verifiedAt == nil || !hasReservationProof || row.ExpiresAt.After(row.CreatedAt.Add(domain.AttemptWindow)) {
			return domain.SignInAttempt{}, domain.ErrInvalidAttempt
		}
	case domain.AttemptChallenge:
		if verifiedAt == nil || !hasReservationProof || row.ExpiresAt.After(verifiedAt.Add(domain.AttemptWindow)) {
			return domain.SignInAttempt{}, domain.ErrInvalidAttempt
		}
	}

	attempt := domain.SignInAttempt{
		ID:                       domain.AttemptID(row.ID),
		PreAuthenticationBinding: row.Binding,
		Role:                     role,
		Subject:                  subject,
		Generation:               generation,
		ExpectedWidgetAction:     row.WidgetAction,
		TokenDigest:              row.TokenDigest,
		ReservedUntil:            row.ReservedUntil,
		VerifiedAt:               verifiedAt,
		State:                    state,
		CreatedAt:                row.CreatedAt,
		ExpiresAt:                row.ExpiresAt,
	}
	if err := attempt.Validate(); err != nil {
		return domain.SignInAttempt{}, err
	}
	return attempt, nil
}
