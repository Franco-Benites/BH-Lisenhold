package postgres

import (
	"bytes"
	"context"
	"crypto/subtle"
	"errors"
	"time"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgconn"
	"github.com/jackc/pgx/v5/pgxpool"

	"github.com/Franco-Benites/BH-Lisenhold/backend/internal/identity/domain"
)

var (
	// ErrInvalidFactorConfig indicates missing pool, callback, or invalid request input.
	ErrInvalidFactorConfig = errors.New("invalid factor repository configuration")
	// ErrOwnerNotFound indicates that the installation administrator has not been activated.
	ErrOwnerNotFound = errors.New("administrator account not found")
	// ErrOwnerAlreadyExists indicates an attempt to provision a second administrator.
	ErrOwnerAlreadyExists = errors.New("administrator account already exists")
	// ErrEnrollmentNotFound indicates that the requested enrollment record does not exist.
	ErrEnrollmentNotFound = errors.New("enrollment not found")
	// ErrEnrollmentContextMismatch indicates wrong enrollment purpose, subject, or proof binding.
	ErrEnrollmentContextMismatch = errors.New("enrollment context does not match")
	// ErrStaleEnrollment indicates an enrollment that is no longer pending.
	ErrStaleEnrollment = errors.New("stale enrollment")
	// ErrReplacementProofNotFound indicates that the supplied replacement proof does not exist.
	ErrReplacementProofNotFound = errors.New("replacement authorization not found")
	// ErrReplacementProofInvalid indicates a mismatched, revoked, or stale replacement proof.
	ErrReplacementProofInvalid = errors.New("replacement authorization is invalid or stale")
	// ErrReplacementProofUsed indicates a replacement proof that was already consumed.
	ErrReplacementProofUsed = errors.New("replacement authorization already used")
	// ErrReplacementProofExpired indicates a replacement proof past its five-minute lifetime.
	ErrReplacementProofExpired = errors.New("replacement authorization has expired")
)

// GenerationStatus reports the active factor generation and remaining recovery
// code count without exposing seeds, salts, digests, or printable codes.
type GenerationStatus struct {
	AdminID               domain.AdministratorID
	Generation            int64
	RemainingCodes        int
	HasPendingReplacement bool
}

// ReplacementAuthorization represents a persisted single-use five-minute proof
// authorizing the start of an authenticator replacement.
type ReplacementAuthorization struct {
	ProofDigest []byte
	AdminID     domain.AdministratorID
	SessionID   domain.SessionID
	Generation  int64
	IssuedAt    time.Time
	ExpiresAt   time.Time
	UsedAt      *time.Time
}

// String redacts authorization proof material from standard formatting.
func (ReplacementAuthorization) String() string { return "ReplacementAuthorization{redacted}" }

// GoString redacts authorization proof material from debug formatting.
func (ReplacementAuthorization) GoString() string { return "ReplacementAuthorization{redacted}" }

// BeginInitialEnrollmentRequest describes a pending initial owner setup enrollment.
type BeginInitialEnrollmentRequest struct {
	ID                   domain.EnrollmentID
	Subject              domain.AdministratorID
	PendingEncryptedSeed []byte
	ProofBinding         []byte
	CreatedAt            time.Time
	ExpiresAt            time.Time
}

// ActivateInitialOwnerRequest confirms initial setup and activates the singleton
// administrator, generation-one authenticator, and ten recovery codes atomically.
type ActivateInitialOwnerRequest struct {
	EnrollmentID     domain.EnrollmentID
	Subject          domain.AdministratorID
	ProofBinding     []byte
	Email            string
	PasswordVerifier string
	ActivationStep   int64
	RecoveryCodes    []domain.RecoveryCode
	Now              time.Time
}

// IssueReplacementProofRequest binds a fresh five-minute proof to an active owner
// session and its current factor generation.
type IssueReplacementProofRequest struct {
	ProofDigest []byte
	AdminID     domain.AdministratorID
	SessionID   domain.SessionID
	Generation  int64
	IssuedAt    time.Time
}

// BeginReplacementEnrollmentRequest consumes a fresh replacement authorization and
// creates a pending replacement enrollment without altering active authentication.
type BeginReplacementEnrollmentRequest struct {
	ID                   domain.EnrollmentID
	AdminID              domain.AdministratorID
	SessionID            domain.SessionID
	ExpectedGeneration   int64
	ProofDigest          []byte
	PendingEncryptedSeed []byte
	ProofBinding         []byte
	CreatedAt            time.Time
	ExpiresAt            time.Time
}

// ConfirmReplacementRequest atomically rotates the owner's factor generation,
// activates the pending seed, invalidates all previous recovery codes, and
// installs ten fresh single-use codes without creating or altering sessions.
// SessionID must match the active owner session that started the replacement.
type ConfirmReplacementRequest struct {
	EnrollmentID       domain.EnrollmentID
	AdminID            domain.AdministratorID
	SessionID          domain.SessionID
	ExpectedGeneration int64
	ProofBinding       []byte
	ActivationStep     int64
	RecoveryCodes      []domain.RecoveryCode
	Now                time.Time
}

// CancelReplacementRequest cancels a pending replacement enrollment on behalf
// of the same active owner session that started it.
type CancelReplacementRequest struct {
	EnrollmentID       domain.EnrollmentID
	AdminID            domain.AdministratorID
	SessionID          domain.SessionID
	ExpectedGeneration int64
	ProofBinding       []byte
	Now                time.Time
}

// ConfirmReplacementResult returns the committed factor state and consumed enrollment.
type ConfirmReplacementResult struct {
	State      domain.OwnerFactorState
	Enrollment domain.Enrollment
}

// ConsumeTOTPStepRequest identifies a verified TOTP time step to consume once.
type ConsumeTOTPStepRequest struct {
	AdminID            domain.AdministratorID
	ExpectedGeneration int64
	MatchedStep        int64
	Now                time.Time
}

// ConsumeRecoveryCodeRequest identifies one recovery code slot to consume once.
type ConsumeRecoveryCodeRequest struct {
	AdminID            domain.AdministratorID
	ExpectedGeneration int64
	SetID              domain.RecoverySetID
	Slot               int
	Now                time.Time
}

// RecoveryConsumeResult reports the consumed recovery code record and remaining count.
type RecoveryConsumeResult struct {
	Code      domain.RecoveryCode
	Remaining int
}

// FactorRepository persists the singleton administrator, enrollments, active
// authenticator, ten-slot recovery sets, and replacement authorizations in
// PostgreSQL 17. All mutating owner operations serialize on a schema-scoped
// advisory lock first (covering initial setup before an administrator row exists)
// followed by rows in a fixed order: administrators, authenticators,
// enrollments, recovery_codes, sessions, and replacement_authorizations.
type FactorRepository struct {
	pool  *pgxpool.Pool
	clock func() time.Time
}

// NewFactorRepository validates pool and returns a repository safe for
// concurrent multi-instance use against 002_01_owner.sql and 002_04_access.sql.
func NewFactorRepository(pool *pgxpool.Pool) (*FactorRepository, error) {
	if pool == nil {
		return nil, ErrInvalidFactorConfig
	}
	return &FactorRepository{pool: pool, clock: time.Now}, nil
}

func (r *FactorRepository) currentTime() time.Time {
	if r.clock != nil {
		return r.clock().UTC().Round(0)
	}
	return time.Now().UTC().Round(0)
}

func (r *FactorRepository) withinOwnerTx(ctx context.Context, run func(pgx.Tx) error) error {
	return withinTx(ctx, r.pool, pgx.ReadWrite, func(tx pgx.Tx) error {
		if err := lockOwnerSingleton(ctx, tx); err != nil {
			return err
		}
		return run(tx)
	})
}

func withinSnapshotTx(ctx context.Context, pool *pgxpool.Pool, read func(pgx.Tx) error) error {
	return pgx.BeginTxFunc(ctx, pool, pgx.TxOptions{
		IsoLevel:   pgx.RepeatableRead,
		AccessMode: pgx.ReadOnly,
	}, read)
}

func lockOwnerSingleton(ctx context.Context, tx pgx.Tx) error {
	_, err := tx.Exec(ctx, `SELECT pg_advisory_xact_lock(hashtextextended(current_schema() || '|owner|singleton', 0))`)
	return err
}

func toPGTime(t time.Time) time.Time {
	return t.UTC().Truncate(time.Microsecond)
}

// bindReplacementProof cryptographically binds a caller's opaque proof binding
// to the exact administrator, initiating session, and expected generation so
// confirmation and cancellation can revalidate session ownership even after the
// original replacement authorization expires and is cleaned up.
func bindReplacementProof(sessionID domain.SessionID, adminID domain.AdministratorID, generation int64, rawBinding []byte) []byte {
	return domain.ReplacementBinding(sessionID, adminID, generation, rawBinding)
}

func isReplacementBindingMatch(e domain.Enrollment, sessionID domain.SessionID, adminID domain.AdministratorID, rawBinding []byte) bool {
	expected := bindReplacementProof(sessionID, adminID, e.ExpectedGeneration, rawBinding)
	return subtle.ConstantTimeCompare(e.ProofBinding, expected) == 1
}

// validateEnrollmentTimes checks raw Go instants and strips monotonic clock
// readings while preserving full nanosecond precision for PostgreSQL storage
// via created_at_subus_ns and expires_at_subus_ns (matching T036).
func validateEnrollmentTimes(createdAt, expiresAt time.Time) (time.Time, time.Time, error) {
	if createdAt.IsZero() || expiresAt.IsZero() {
		return time.Time{}, time.Time{}, domain.ErrInvalidEnrollment
	}
	createdExact := createdAt.UTC().Round(0)
	expiresExact := expiresAt.UTC().Round(0)
	if !expiresExact.After(createdExact) || expiresExact.After(createdExact.Add(domain.EnrollmentWindow)) {
		return time.Time{}, time.Time{}, domain.ErrInvalidEnrollment
	}
	return createdExact, expiresExact, nil
}

// GetOwner returns the singleton administrator account or ErrOwnerNotFound.
func (r *FactorRepository) GetOwner(ctx context.Context) (domain.AdministratorAccount, error) {
	return loadOwnerRow(ctx, r.pool, false)
}

// GetOwnerFactorState loads the complete owner factor aggregate from a single
// repeatable-read snapshot and validates it against now.
func (r *FactorRepository) GetOwnerFactorState(ctx context.Context, now time.Time) (domain.OwnerFactorState, error) {
	if now.IsZero() {
		return domain.OwnerFactorState{}, domain.ErrInvalidAdministrator
	}
	var state domain.OwnerFactorState
	err := withinSnapshotTx(ctx, r.pool, func(tx pgx.Tx) error {
		var err error
		state, err = loadOwnerFactorStateTx(ctx, tx, false)
		return err
	})
	if err != nil {
		return domain.OwnerFactorState{}, err
	}
	if err := domain.ValidateOwnerFactorState(state, now); err != nil {
		return domain.OwnerFactorState{}, err
	}
	return state, nil
}

// GetActiveGenerationStatus returns the active generation, remaining unused
// recovery code count, and pending replacement flag from one atomic query.
func (r *FactorRepository) GetActiveGenerationStatus(ctx context.Context) (GenerationStatus, error) {
	var status GenerationStatus
	var adminID string
	err := r.pool.QueryRow(ctx, `SELECT a.admin_id::text, a.active_generation,
		count(c.slot) FILTER (WHERE c.used_at IS NULL)::int,
		EXISTS (
			SELECT 1 FROM enrollments e
			WHERE e.subject = a.admin_id
			  AND e.purpose = 'replacement'
			  AND e.state = 'pending'
		)
	FROM administrators a
	LEFT JOIN recovery_codes c
	  ON c.admin_id = a.admin_id AND c.generation = a.active_generation
	GROUP BY a.admin_id, a.active_generation`).Scan(
		&adminID, &status.Generation, &status.RemainingCodes, &status.HasPendingReplacement,
	)
	if errors.Is(err, pgx.ErrNoRows) {
		return GenerationStatus{}, ErrOwnerNotFound
	}
	if err != nil {
		return GenerationStatus{}, err
	}
	status.AdminID = domain.AdministratorID(adminID)
	return status, nil
}

// GetEnrollment loads and validates one enrollment record by ID.
func (r *FactorRepository) GetEnrollment(ctx context.Context, id domain.EnrollmentID) (domain.Enrollment, error) {
	if !uuidFormat.MatchString(string(id)) {
		return domain.Enrollment{}, domain.ErrInvalidEnrollment
	}
	return loadEnrollmentRow(ctx, r.pool, id, false)
}

// GetRecoverySet loads the active generation's ten hashed recovery code records
// without revealing printable values. Retired generations return ErrStaleGeneration.
func (r *FactorRepository) GetRecoverySet(ctx context.Context, adminID domain.AdministratorID, generation int64) ([]domain.RecoveryCode, error) {
	if !uuidFormat.MatchString(string(adminID)) || generation <= 0 {
		return nil, domain.ErrInvalidRecoverySet
	}
	var codes []domain.RecoveryCode
	err := withinSnapshotTx(ctx, r.pool, func(tx pgx.Tx) error {
		admin, err := loadOwnerRow(ctx, tx, false)
		if err != nil {
			return err
		}
		if admin.ID != adminID {
			return ErrOwnerNotFound
		}
		if admin.ActiveGeneration != generation {
			return domain.ErrStaleGeneration
		}
		codes, err = loadRecoveryCodesTx(ctx, tx, adminID, generation, false)
		if err != nil {
			return err
		}
		return domain.ValidateRecoverySet(adminID, generation, codes)
	})
	if err != nil {
		return nil, err
	}
	return codes, nil
}

// BeginInitialEnrollment creates a pending initial setup enrollment (generation 0)
// before any administrator row exists. Duplicate pending setups or existing
// owners are rejected under the singleton advisory lock.
func (r *FactorRepository) BeginInitialEnrollment(ctx context.Context, req BeginInitialEnrollmentRequest) (domain.Enrollment, error) {
	return r.beginInitialEnrollment(ctx, req, nil)
}

// BeginAuthorizedInitialEnrollment checks the local authorization deadline
// after acquiring the singleton lock.
func (r *FactorRepository) BeginAuthorizedInitialEnrollment(ctx context.Context, req BeginInitialEnrollmentRequest, authorizationExpiresAt time.Time) (domain.Enrollment, error) {
	return r.beginInitialEnrollment(ctx, req, &authorizationExpiresAt)
}

func (r *FactorRepository) beginInitialEnrollment(ctx context.Context, req BeginInitialEnrollmentRequest, authorizationExpiresAt *time.Time) (domain.Enrollment, error) {
	if !uuidFormat.MatchString(string(req.ID)) || !uuidFormat.MatchString(string(req.Subject)) {
		return domain.Enrollment{}, domain.ErrInvalidEnrollment
	}
	if len(req.PendingEncryptedSeed) == 0 || len(req.ProofBinding) == 0 {
		return domain.Enrollment{}, domain.ErrInvalidEnrollment
	}
	createdUS, expiresUS, err := validateEnrollmentTimes(req.CreatedAt, req.ExpiresAt)
	if err != nil {
		return domain.Enrollment{}, err
	}
	candidate := domain.Enrollment{
		ID:                   req.ID,
		Purpose:              domain.EnrollmentInitial,
		Subject:              req.Subject,
		ExpectedGeneration:   0,
		PendingEncryptedSeed: bytes.Clone(req.PendingEncryptedSeed),
		ProofBinding:         bytes.Clone(req.ProofBinding),
		CreatedAt:            createdUS,
		ExpiresAt:            expiresUS,
		State:                domain.EnrollmentPending,
	}
	if err := candidate.Validate(); err != nil {
		return domain.Enrollment{}, err
	}

	var saved domain.Enrollment
	err = r.withinOwnerTx(ctx, func(tx pgx.Tx) error {
		if authorizationExpiresAt != nil && (authorizationExpiresAt.IsZero() || !r.currentTime().Before(*authorizationExpiresAt)) {
			return domain.ErrEnrollmentExpired
		}
		exists, err := ownerExistsTx(ctx, tx)
		if err != nil {
			return err
		}
		if exists {
			return ErrOwnerAlreadyExists
		}
		if _, err := tx.Exec(ctx, `UPDATE enrollments
			SET state = 'expired', pending_encrypted_seed = NULL
			WHERE purpose = 'initial' AND state = 'pending'
			  AND (expires_at, expires_at_subus_ns) <= ($1, $2)`,
			toPGTime(createdUS), subMicrosecondNS(createdUS)); err != nil {
			return err
		}
		var hasPending bool
		if err := tx.QueryRow(ctx, `SELECT EXISTS (
			SELECT 1 FROM enrollments
			WHERE state = 'pending' AND (purpose = 'initial' OR subject = $1)
		)`, string(req.Subject)).Scan(&hasPending); err != nil {
			return err
		}
		if hasPending {
			return domain.ErrPendingExists
		}
		saved, err = insertEnrollmentTx(ctx, tx, candidate)
		if isUniqueViolation(err) {
			return domain.ErrPendingExists
		}
		return err
	})
	if err != nil {
		return domain.Enrollment{}, err
	}
	return saved, nil
}

// ActivateInitialOwner atomically activates the singleton administrator,
// generation-one authenticator (recording the enrollment TOTP step as used),
// and ten distinct recovery codes while destroying the pending enrollment seed.
// It never creates a session.
func (r *FactorRepository) ActivateInitialOwner(ctx context.Context, req ActivateInitialOwnerRequest) (domain.OwnerFactorState, domain.Enrollment, error) {
	return r.activateInitialOwner(ctx, req, func() time.Time { return req.Now })
}

// ActivateInitialOwnerFresh samples the server clock after acquiring the
// singleton and enrollment locks.
func (r *FactorRepository) ActivateInitialOwnerFresh(ctx context.Context, req ActivateInitialOwnerRequest) (domain.OwnerFactorState, domain.Enrollment, error) {
	return r.activateInitialOwner(ctx, req, r.currentTime)
}

func (r *FactorRepository) activateInitialOwner(ctx context.Context, req ActivateInitialOwnerRequest, clock func() time.Time) (domain.OwnerFactorState, domain.Enrollment, error) {
	if !uuidFormat.MatchString(string(req.EnrollmentID)) || !uuidFormat.MatchString(string(req.Subject)) {
		return domain.OwnerFactorState{}, domain.Enrollment{}, domain.ErrInvalidEnrollment
	}
	if len(req.ProofBinding) == 0 || req.Now.IsZero() {
		return domain.OwnerFactorState{}, domain.Enrollment{}, domain.ErrInvalidEnrollment
	}

	var (
		activated  domain.OwnerFactorState
		consumed   domain.Enrollment
		expiredErr error
	)
	err := r.withinOwnerTx(ctx, func(tx pgx.Tx) error {
		exists, err := ownerExistsTx(ctx, tx)
		if err != nil {
			return err
		}
		if exists {
			return ErrOwnerAlreadyExists
		}
		enrollment, err := loadEnrollmentRow(ctx, tx, req.EnrollmentID, true)
		if err != nil {
			return err
		}
		if enrollment.Purpose != domain.EnrollmentInitial ||
			enrollment.ExpectedGeneration != 0 ||
			enrollment.Subject != req.Subject ||
			subtle.ConstantTimeCompare(enrollment.ProofBinding, req.ProofBinding) != 1 {
			return ErrEnrollmentContextMismatch
		}
		if enrollment.State != domain.EnrollmentPending {
			return ErrStaleEnrollment
		}
		nowExact := clock().UTC().Round(0)
		if nowExact.Before(enrollment.CreatedAt) {
			return domain.ErrInvalidEnrollment
		}
		if !nowExact.Before(enrollment.ExpiresAt) {
			if _, err := clearEnrollmentTx(ctx, tx, enrollment.ID, domain.EnrollmentExpired); err != nil {
				return err
			}
			expiredErr = domain.ErrEnrollmentExpired
			return nil
		}

		state, done, err := domain.ActivateInitialOwner(
			enrollment,
			req.Email,
			req.PasswordVerifier,
			req.ActivationStep,
			req.RecoveryCodes,
			nowExact,
		)
		if err != nil {
			return err
		}
		activatedUS := toPGTime(state.Admin.ActivatedAt)
		state.Admin.ActivatedAt = activatedUS
		state.Active.ActivatedAt = activatedUS

		if _, err := tx.Exec(ctx, `INSERT INTO administrators
			(admin_id, singleton_key, email, password_verifier, active_generation, activated_at)
			VALUES ($1, true, $2, $3, $4, $5)`,
			string(state.Admin.ID), state.Admin.Email, state.Admin.PasswordVerifier,
			state.Admin.ActiveGeneration, state.Admin.ActivatedAt); err != nil {
			if isUniqueViolation(err) {
				return ErrOwnerAlreadyExists
			}
			return err
		}
		if _, err := tx.Exec(ctx, `INSERT INTO authenticators
			(admin_id, generation, encrypted_seed, last_accepted_step, activated_at)
			VALUES ($1, $2, $3, $4, $5)`,
			string(state.Active.AdminID), state.Active.Generation, state.Active.EncryptedSeed,
			state.Active.LastAcceptedStep, state.Active.ActivatedAt); err != nil {
			return err
		}
		if err := insertRecoverySetTx(ctx, tx, state.RecoveryCodes); err != nil {
			return err
		}
		consumed, err = clearEnrollmentTx(ctx, tx, enrollment.ID, domain.EnrollmentConsumed)
		if err != nil {
			return err
		}
		if consumed.State != done.State {
			return ErrStaleEnrollment
		}
		activated = state
		return nil
	})
	if err != nil {
		return domain.OwnerFactorState{}, domain.Enrollment{}, err
	}
	if expiredErr != nil {
		return domain.OwnerFactorState{}, domain.Enrollment{}, expiredErr
	}
	return activated, consumed, nil
}

// IssueReplacementProof inserts a single-use five-minute replacement authorization
// bound to an active owner session and the current active factor generation.
func (r *FactorRepository) IssueReplacementProof(ctx context.Context, req IssueReplacementProofRequest) (ReplacementAuthorization, error) {
	var saved ReplacementAuthorization
	err := r.withinOwnerTx(ctx, func(tx pgx.Tx) error {
		var err error
		saved, err = r.IssueReplacementProofTx(ctx, tx, req)
		return err
	})
	if err != nil {
		return ReplacementAuthorization{}, err
	}
	return saved, nil
}

// IssueReplacementProofTx joins a newly authenticated owner's session transaction.
func (r *FactorRepository) IssueReplacementProofTx(ctx context.Context, tx pgx.Tx, req IssueReplacementProofRequest) (ReplacementAuthorization, error) {
	if tx == nil {
		return ReplacementAuthorization{}, ErrInvalidFactorConfig
	}
	if len(req.ProofDigest) == 0 ||
		!uuidFormat.MatchString(string(req.AdminID)) ||
		!uuidFormat.MatchString(string(req.SessionID)) ||
		req.Generation <= 0 ||
		req.IssuedAt.IsZero() {
		return ReplacementAuthorization{}, ErrReplacementProofInvalid
	}
	// Normalize to PostgreSQL's microsecond UTC floor so legitimate Go instants
	// with sub-microsecond nanoseconds match sessions.issued_at without ever
	// extending expires_at past req.IssuedAt + EnrollmentWindow.
	issuedAtUS := toPGTime(req.IssuedAt)
	expiresAtUS := issuedAtUS.Add(domain.EnrollmentWindow)

	if err := lockOwnerSingleton(ctx, tx); err != nil {
		return ReplacementAuthorization{}, err
	}
	var saved ReplacementAuthorization
	err := func() error {
		admin, err := loadOwnerRow(ctx, tx, true)
		if err != nil {
			return err
		}
		if admin.ID != req.AdminID || admin.ActiveGeneration != req.Generation {
			return ErrReplacementProofInvalid
		}
		if err := verifyActiveAdminSessionTx(ctx, tx, req.SessionID, req.AdminID, &issuedAtUS, nil, ErrReplacementProofInvalid); err != nil {
			return err
		}
		var adminIDStr, sessionIDStr string
		err = tx.QueryRow(ctx, `INSERT INTO replacement_authorizations
			(proof_digest, admin_id, session_id, generation, issued_at, expires_at)
			VALUES ($1, $2, $3, $4, $5, $6)
			RETURNING proof_digest, admin_id::text, session_id::text, generation, issued_at, expires_at, used_at`,
			req.ProofDigest, string(req.AdminID), string(req.SessionID), req.Generation, issuedAtUS, expiresAtUS).Scan(
			&saved.ProofDigest, &adminIDStr, &sessionIDStr, &saved.Generation, &saved.IssuedAt, &saved.ExpiresAt, &saved.UsedAt,
		)
		if isUniqueViolation(err) || isCheckViolation(err) || isForeignKeyViolation(err) {
			return ErrReplacementProofInvalid
		}
		if err != nil {
			return err
		}
		saved.AdminID = domain.AdministratorID(adminIDStr)
		saved.SessionID = domain.SessionID(sessionIDStr)
		return nil
	}()
	if err != nil {
		return ReplacementAuthorization{}, err
	}
	return saved, nil
}

// CleanupExpiredReplacementProofs deletes only proofs whose five-minute window
// has elapsed on both the caller clock and PostgreSQL clock_timestamp(), so
// early cleanup can never reopen a session's unique slot.
func (r *FactorRepository) CleanupExpiredReplacementProofs(ctx context.Context, now time.Time) (int64, error) {
	if now.IsZero() {
		return 0, ErrInvalidFactorConfig
	}
	var deleted int64
	err := r.withinOwnerTx(ctx, func(tx pgx.Tx) error {
		tag, err := tx.Exec(ctx, `DELETE FROM replacement_authorizations
			WHERE expires_at <= LEAST($1::timestamptz, clock_timestamp())`, toPGTime(now))
		if err != nil {
			return err
		}
		deleted = tag.RowsAffected()
		return nil
	})
	return deleted, err
}

// BeginReplacementEnrollment verifies and consumes a fresh replacement proof and
// records at most one pending replacement enrollment bound to the current active
// generation, leaving the active authenticator and recovery codes untouched.
func (r *FactorRepository) BeginReplacementEnrollment(ctx context.Context, req BeginReplacementEnrollmentRequest) (domain.Enrollment, error) {
	return r.beginReplacementEnrollment(ctx, req, false)
}

// BeginReplacementEnrollmentFresh checks proof and session deadlines after lock waits.
func (r *FactorRepository) BeginReplacementEnrollmentFresh(ctx context.Context, req BeginReplacementEnrollmentRequest) (domain.Enrollment, error) {
	return r.beginReplacementEnrollment(ctx, req, true)
}

func (r *FactorRepository) beginReplacementEnrollment(ctx context.Context, req BeginReplacementEnrollmentRequest, fresh bool) (domain.Enrollment, error) {
	if !uuidFormat.MatchString(string(req.ID)) ||
		!uuidFormat.MatchString(string(req.AdminID)) ||
		!uuidFormat.MatchString(string(req.SessionID)) ||
		req.ExpectedGeneration <= 0 {
		return domain.Enrollment{}, domain.ErrInvalidEnrollment
	}
	if len(req.ProofDigest) == 0 || len(req.PendingEncryptedSeed) == 0 || len(req.ProofBinding) == 0 {
		return domain.Enrollment{}, domain.ErrInvalidEnrollment
	}
	createdUS, expiresUS, err := validateEnrollmentTimes(req.CreatedAt, req.ExpiresAt)
	if err != nil {
		return domain.Enrollment{}, err
	}

	var saved domain.Enrollment
	err = r.withinOwnerTx(ctx, func(tx pgx.Tx) error {
		if fresh {
			now := r.currentTime()
			if _, err := tx.Exec(ctx, `UPDATE enrollments SET state = 'expired', pending_encrypted_seed = NULL
				WHERE purpose = 'replacement' AND state = 'pending'
				  AND (expires_at, expires_at_subus_ns) <= ($1, $2)`,
				toPGTime(now), subMicrosecondNS(now)); err != nil {
				return err
			}
		}
		state, err := loadOwnerFactorStateTx(ctx, tx, true)
		if err != nil {
			return err
		}
		if state.Admin.ID != req.AdminID {
			return ErrOwnerNotFound
		}
		if state.Admin.ActiveGeneration != req.ExpectedGeneration {
			return domain.ErrStaleGeneration
		}
		if err := verifyActiveAdminSessionTx(ctx, tx, req.SessionID, req.AdminID, nil, &req.CreatedAt, ErrReplacementProofInvalid); err != nil {
			return err
		}

		proof, err := loadReplacementProofTx(ctx, tx, req.ProofDigest, true)
		if err != nil {
			return err
		}
		checkedAt := req.CreatedAt
		if fresh {
			checkedAt = r.currentTime()
			if err := verifyActiveAdminSessionTx(ctx, tx, req.SessionID, req.AdminID, nil, &checkedAt, ErrReplacementProofInvalid); err != nil {
				return err
			}
			if !checkedAt.Before(expiresUS) {
				return domain.ErrEnrollmentExpired
			}
		}
		if proof.AdminID != req.AdminID ||
			proof.SessionID != req.SessionID ||
			proof.Generation != req.ExpectedGeneration {
			return ErrReplacementProofInvalid
		}
		if proof.UsedAt != nil {
			return ErrReplacementProofUsed
		}
		if req.CreatedAt.Before(proof.IssuedAt) {
			return ErrReplacementProofInvalid
		}
		if !checkedAt.Before(proof.ExpiresAt) {
			return ErrReplacementProofExpired
		}

		boundProof := bindReplacementProof(req.SessionID, req.AdminID, req.ExpectedGeneration, req.ProofBinding)
		_, pending, err := domain.BeginReplacementEnrollment(
			state, req.ID, req.PendingEncryptedSeed, boundProof, expiresUS, createdUS,
		)
		if err != nil {
			return err
		}

		// Wrap the proof consumption in a savepoint so a PostgreSQL trigger
		// SQLSTATE 23514 can be rolled back cleanly before reclassifying.
		sp, err := tx.Begin(ctx)
		if err != nil {
			return err
		}
		tag, err := sp.Exec(ctx, `UPDATE replacement_authorizations
			SET used_at = $2
			WHERE proof_digest = $1 AND used_at IS NULL`,
			req.ProofDigest, toPGTime(createdUS))
		if isCheckViolation(err) {
			if rbErr := sp.Rollback(ctx); rbErr != nil {
				return rbErr
			}
			var dbExpired, dbUsed bool
			if qErr := tx.QueryRow(ctx, `SELECT clock_timestamp() >= expires_at, used_at IS NOT NULL
				FROM replacement_authorizations WHERE proof_digest = $1`, req.ProofDigest).Scan(&dbExpired, &dbUsed); qErr != nil {
				if errors.Is(qErr, pgx.ErrNoRows) {
					return ErrReplacementProofNotFound
				}
				return qErr
			}
			if dbExpired {
				return ErrReplacementProofExpired
			}
			if dbUsed {
				return ErrReplacementProofUsed
			}
			return ErrReplacementProofInvalid
		}
		if err != nil {
			_ = sp.Rollback(ctx)
			return err
		}
		if err := sp.Commit(ctx); err != nil {
			return err
		}
		if tag.RowsAffected() != 1 {
			return ErrReplacementProofUsed
		}

		saved, err = insertEnrollmentTx(ctx, tx, pending)
		if isUniqueViolation(err) {
			return domain.ErrPendingExists
		}
		return err
	})
	if err != nil {
		return domain.Enrollment{}, err
	}
	return saved, nil
}

// ConfirmReplacementEnrollment atomically advances the owner's active factor
// generation, activates the pending seed (recording its confirmation step),
// invalidates all previous recovery codes, installs ten fresh codes, and clears
// the pending seed. Replaying a committed or cancelled confirmation returns
// ErrStaleEnrollment without issuing another code set. Sessions are never modified.
func (r *FactorRepository) ConfirmReplacementEnrollment(ctx context.Context, req ConfirmReplacementRequest) (ConfirmReplacementResult, error) {
	if !uuidFormat.MatchString(string(req.EnrollmentID)) ||
		!uuidFormat.MatchString(string(req.AdminID)) ||
		!uuidFormat.MatchString(string(req.SessionID)) ||
		req.ExpectedGeneration <= 0 {
		return ConfirmReplacementResult{}, domain.ErrInvalidEnrollment
	}
	if len(req.ProofBinding) == 0 || req.Now.IsZero() {
		return ConfirmReplacementResult{}, domain.ErrInvalidEnrollment
	}

	var (
		result     ConfirmReplacementResult
		expiredErr error
	)
	err := r.withinOwnerTx(ctx, func(tx pgx.Tx) error {
		admin, err := loadOwnerRow(ctx, tx, true)
		if err != nil {
			return err
		}
		if admin.ID != req.AdminID {
			return ErrEnrollmentContextMismatch
		}
		active, err := loadAuthenticatorRow(ctx, tx, admin.ID, true)
		if err != nil {
			return err
		}
		enrollment, err := loadEnrollmentRow(ctx, tx, req.EnrollmentID, true)
		if err != nil {
			return err
		}
		if enrollment.Purpose != domain.EnrollmentReplacement || enrollment.Subject != req.AdminID {
			return ErrEnrollmentContextMismatch
		}
		codes, err := loadRecoveryCodesTx(ctx, tx, admin.ID, admin.ActiveGeneration, true)
		if err != nil {
			return err
		}
		if err := verifyActiveAdminSessionTx(ctx, tx, req.SessionID, req.AdminID, nil, nil, domain.ErrInvalidSession); err != nil {
			return err
		}
		// Sample server time only after all relevant locks (including sessions) are held.
		nowExact := r.currentTime()
		if err := verifyActiveAdminSessionTx(ctx, tx, req.SessionID, req.AdminID, nil, &nowExact, domain.ErrInvalidSession); err != nil {
			return err
		}
		if !isReplacementBindingMatch(enrollment, req.SessionID, req.AdminID, req.ProofBinding) {
			return ErrEnrollmentContextMismatch
		}
		if enrollment.State != domain.EnrollmentPending {
			return ErrStaleEnrollment
		}
		if enrollment.ExpectedGeneration != req.ExpectedGeneration || admin.ActiveGeneration != req.ExpectedGeneration {
			return domain.ErrStaleGeneration
		}
		if nowExact.Before(enrollment.CreatedAt) {
			return domain.ErrInvalidEnrollment
		}
		if !nowExact.Before(enrollment.ExpiresAt) {
			if _, err := clearEnrollmentTx(ctx, tx, enrollment.ID, domain.EnrollmentExpired); err != nil {
				return err
			}
			expiredErr = domain.ErrEnrollmentExpired
			return nil
		}

		pendingCopy := enrollment.Clone()
		state := domain.OwnerFactorState{
			Admin:              admin,
			Active:             &active,
			RecoveryCodes:      codes,
			PendingReplacement: &pendingCopy,
		}
		nextState, doneEnrollment, err := domain.ConfirmReplacementEnrollment(
			state, req.EnrollmentID, req.ActivationStep, req.RecoveryCodes, nowExact,
		)
		if err != nil {
			return err
		}
		nextState.Active.ActivatedAt = toPGTime(nextState.Active.ActivatedAt)

		consumed, err := clearEnrollmentTx(ctx, tx, enrollment.ID, domain.EnrollmentConsumed)
		if err != nil {
			return err
		}
		if consumed.State != doneEnrollment.State {
			return ErrStaleEnrollment
		}
		if _, err := tx.Exec(ctx, `DELETE FROM recovery_codes WHERE admin_id = $1 AND generation = $2`,
			string(admin.ID), admin.ActiveGeneration); err != nil {
			return err
		}
		tag, err := tx.Exec(ctx, `UPDATE authenticators
			SET generation = $2, encrypted_seed = $3, last_accepted_step = $4, activated_at = $5
			WHERE admin_id = $1 AND generation = $6`,
			string(admin.ID), nextState.Active.Generation, nextState.Active.EncryptedSeed,
			nextState.Active.LastAcceptedStep, nextState.Active.ActivatedAt, admin.ActiveGeneration)
		if err != nil {
			return err
		}
		if tag.RowsAffected() != 1 {
			return domain.ErrStaleGeneration
		}
		tag, err = tx.Exec(ctx, `UPDATE administrators
			SET active_generation = $2
			WHERE admin_id = $1 AND active_generation = $3`,
			string(admin.ID), nextState.Admin.ActiveGeneration, admin.ActiveGeneration)
		if err != nil {
			return err
		}
		if tag.RowsAffected() != 1 {
			return domain.ErrStaleGeneration
		}
		if err := insertRecoverySetTx(ctx, tx, nextState.RecoveryCodes); err != nil {
			return err
		}
		result = ConfirmReplacementResult{
			State:      nextState,
			Enrollment: consumed,
		}
		return nil
	})
	if err != nil {
		return ConfirmReplacementResult{}, err
	}
	if expiredErr != nil {
		return ConfirmReplacementResult{}, expiredErr
	}
	return result, nil
}

// CancelEnrollment cancels a pending initial setup enrollment and destroys its
// pending seed. Replacement enrollments must use CancelReplacementEnrollment so
// the initiating owner session is revalidated inside the transaction.
func (r *FactorRepository) CancelEnrollment(ctx context.Context, id domain.EnrollmentID, subject domain.AdministratorID, proofBinding []byte) (domain.Enrollment, error) {
	if !uuidFormat.MatchString(string(id)) || !uuidFormat.MatchString(string(subject)) || len(proofBinding) == 0 {
		return domain.Enrollment{}, domain.ErrInvalidEnrollment
	}
	var cancelled domain.Enrollment
	err := r.withinOwnerTx(ctx, func(tx pgx.Tx) error {
		if _, err := lockOwnerIfPresentTx(ctx, tx); err != nil {
			return err
		}
		enrollment, err := loadEnrollmentRow(ctx, tx, id, true)
		if err != nil {
			return err
		}
		if enrollment.Purpose != domain.EnrollmentInitial ||
			enrollment.Subject != subject ||
			subtle.ConstantTimeCompare(enrollment.ProofBinding, proofBinding) != 1 {
			return ErrEnrollmentContextMismatch
		}
		if enrollment.State != domain.EnrollmentPending {
			return ErrStaleEnrollment
		}
		cancelled, err = clearEnrollmentTx(ctx, tx, id, domain.EnrollmentCancelled)
		return err
	})
	if err != nil {
		return domain.Enrollment{}, err
	}
	return cancelled, nil
}

// CancelReplacementEnrollment cancels a pending replacement enrollment after
// revalidating the initiating active owner session, generation, and binding in
// the same transaction. Active authenticator and remaining codes stay intact.
func (r *FactorRepository) CancelReplacementEnrollment(ctx context.Context, req CancelReplacementRequest) (domain.Enrollment, error) {
	return r.cancelReplacementEnrollment(ctx, req, false)
}

// CancelReplacementEnrollmentFresh revalidates the session after lock waits.
func (r *FactorRepository) CancelReplacementEnrollmentFresh(ctx context.Context, req CancelReplacementRequest) (domain.Enrollment, error) {
	return r.cancelReplacementEnrollment(ctx, req, true)
}

func (r *FactorRepository) cancelReplacementEnrollment(ctx context.Context, req CancelReplacementRequest, fresh bool) (domain.Enrollment, error) {
	if !uuidFormat.MatchString(string(req.EnrollmentID)) ||
		!uuidFormat.MatchString(string(req.AdminID)) ||
		!uuidFormat.MatchString(string(req.SessionID)) ||
		req.ExpectedGeneration <= 0 ||
		len(req.ProofBinding) == 0 ||
		req.Now.IsZero() {
		return domain.Enrollment{}, domain.ErrInvalidEnrollment
	}
	var cancelled domain.Enrollment
	var expired bool
	err := r.withinOwnerTx(ctx, func(tx pgx.Tx) error {
		admin, err := loadOwnerRow(ctx, tx, true)
		if err != nil {
			return err
		}
		if admin.ID != req.AdminID {
			return ErrEnrollmentContextMismatch
		}
		enrollment, err := loadEnrollmentRow(ctx, tx, req.EnrollmentID, true)
		if err != nil {
			return err
		}
		if enrollment.Purpose != domain.EnrollmentReplacement || enrollment.Subject != req.AdminID {
			return ErrEnrollmentContextMismatch
		}
		now := req.Now
		if fresh {
			if err := verifyActiveAdminSessionTx(ctx, tx, req.SessionID, req.AdminID, nil, nil, domain.ErrInvalidSession); err != nil {
				return err
			}
			now = r.currentTime()
		}
		if err := verifyActiveAdminSessionTx(ctx, tx, req.SessionID, req.AdminID, nil, &now, domain.ErrInvalidSession); err != nil {
			return err
		}
		if !isReplacementBindingMatch(enrollment, req.SessionID, req.AdminID, req.ProofBinding) {
			return ErrEnrollmentContextMismatch
		}
		if enrollment.State != domain.EnrollmentPending {
			return ErrStaleEnrollment
		}
		if enrollment.ExpectedGeneration != req.ExpectedGeneration || admin.ActiveGeneration != req.ExpectedGeneration {
			return domain.ErrStaleGeneration
		}
		if fresh && !now.Before(enrollment.ExpiresAt) {
			expired = true
			cancelled, err = clearEnrollmentTx(ctx, tx, req.EnrollmentID, domain.EnrollmentExpired)
			return err
		}
		cancelled, err = clearEnrollmentTx(ctx, tx, req.EnrollmentID, domain.EnrollmentCancelled)
		return err
	})
	if err != nil {
		return domain.Enrollment{}, err
	}
	if expired {
		return cancelled, domain.ErrEnrollmentExpired
	}
	return cancelled, nil
}

// CleanupExpiredEnrollments destroys abandoned pending seeds independently of
// the success of a subsequent enrollment request.
func (r *FactorRepository) CleanupExpiredEnrollments(ctx context.Context) error {
	return r.withinOwnerTx(ctx, func(tx pgx.Tx) error {
		now := r.currentTime()
		_, err := tx.Exec(ctx, `UPDATE enrollments SET state = 'expired', pending_encrypted_seed = NULL
			WHERE state = 'pending' AND (expires_at, expires_at_subus_ns) <= ($1, $2)`,
			toPGTime(now), subMicrosecondNS(now))
		return err
	})
}

// ExpireEnrollment marks an elapsed pending enrollment expired and destroys its
// pending seed while preserving active authentication state.
func (r *FactorRepository) ExpireEnrollment(ctx context.Context, id domain.EnrollmentID, now time.Time) (domain.Enrollment, error) {
	if !uuidFormat.MatchString(string(id)) || now.IsZero() {
		return domain.Enrollment{}, domain.ErrInvalidEnrollment
	}
	var expired domain.Enrollment
	err := r.withinOwnerTx(ctx, func(tx pgx.Tx) error {
		if _, err := lockOwnerIfPresentTx(ctx, tx); err != nil {
			return err
		}
		enrollment, err := loadEnrollmentRow(ctx, tx, id, true)
		if err != nil {
			return err
		}
		if enrollment.State != domain.EnrollmentPending {
			return ErrStaleEnrollment
		}
		if now.Before(enrollment.ExpiresAt) {
			return domain.ErrInvalidEnrollment
		}
		expired, err = clearEnrollmentTx(ctx, tx, id, domain.EnrollmentExpired)
		return err
	})
	if err != nil {
		return domain.Enrollment{}, err
	}
	return expired, nil
}

// ConsumeTOTPStepWithTx serializes on the owner, validates the matched TOTP step
// against the active generation using domain rules, advances last_accepted_step,
// and executes withTx (typically session creation) in the exact same transaction.
// Any error from withTx or commit failure rolls back both effects atomically.
func (r *FactorRepository) ConsumeTOTPStepWithTx(
	ctx context.Context,
	req ConsumeTOTPStepRequest,
	withTx func(context.Context, pgx.Tx, domain.Authenticator) error,
) (domain.Authenticator, error) {
	if withTx == nil || !uuidFormat.MatchString(string(req.AdminID)) || req.ExpectedGeneration <= 0 || req.Now.IsZero() {
		return domain.Authenticator{}, ErrInvalidFactorConfig
	}

	var updated domain.Authenticator
	err := r.withinOwnerTx(ctx, func(tx pgx.Tx) error {
		state, err := loadOwnerFactorStateTx(ctx, tx, true)
		if err != nil {
			return err
		}
		if state.Admin.ID != req.AdminID {
			return ErrOwnerNotFound
		}
		nextState, err := state.ConsumeTOTPStep(req.ExpectedGeneration, req.MatchedStep, toPGTime(req.Now))
		if err != nil {
			return err
		}
		tag, err := tx.Exec(ctx, `UPDATE authenticators
			SET last_accepted_step = $2
			WHERE admin_id = $1 AND generation = $3 AND last_accepted_step < $2`,
			string(req.AdminID), nextState.Active.LastAcceptedStep, req.ExpectedGeneration)
		if err != nil {
			return err
		}
		if tag.RowsAffected() != 1 {
			return domain.ErrInvalidTOTPStep
		}
		if err := withTx(ctx, tx, nextState.Active.Clone()); err != nil {
			return err
		}
		updated = nextState.Active.Clone()
		return nil
	})
	if err != nil {
		return domain.Authenticator{}, err
	}
	return updated, nil
}

// ConsumeRecoveryCodeWithTx serializes on the owner, validates one unused code
// against the active generation and set using domain rules, marks used_at, and
// executes withTx (typically session creation) in the exact same transaction.
// Any error from withTx or commit failure rolls back both effects atomically.
func (r *FactorRepository) ConsumeRecoveryCodeWithTx(
	ctx context.Context,
	req ConsumeRecoveryCodeRequest,
	withTx func(context.Context, pgx.Tx, RecoveryConsumeResult) error,
) (RecoveryConsumeResult, error) {
	if withTx == nil ||
		!uuidFormat.MatchString(string(req.AdminID)) ||
		req.ExpectedGeneration <= 0 ||
		!uuidFormat.MatchString(string(req.SetID)) ||
		req.Now.IsZero() {
		return RecoveryConsumeResult{}, ErrInvalidFactorConfig
	}

	var result RecoveryConsumeResult
	err := r.withinOwnerTx(ctx, func(tx pgx.Tx) error {
		state, err := loadOwnerFactorStateTx(ctx, tx, true)
		if err != nil {
			return err
		}
		if state.Admin.ID != req.AdminID {
			return ErrOwnerNotFound
		}
		nowUS := toPGTime(req.Now)
		nextState, err := state.ConsumeRecoveryCode(req.ExpectedGeneration, req.SetID, req.Slot, nowUS)
		if err != nil {
			return err
		}
		tag, err := tx.Exec(ctx, `UPDATE recovery_codes
			SET used_at = $4
			WHERE admin_id = $1 AND generation = $2 AND set_id = $3 AND slot = $5 AND used_at IS NULL`,
			string(req.AdminID), req.ExpectedGeneration, string(req.SetID), nowUS, req.Slot)
		if err != nil {
			return err
		}
		if tag.RowsAffected() != 1 {
			return domain.ErrRecoveryCodeUsed
		}
		var consumed domain.RecoveryCode
		for _, c := range nextState.RecoveryCodes {
			if c.Slot == req.Slot {
				consumed = c.Clone()
				break
			}
		}
		res := RecoveryConsumeResult{
			Code:      consumed,
			Remaining: nextState.RemainingRecoveryCodes(),
		}
		if err := withTx(ctx, tx, res); err != nil {
			return err
		}
		result = res
		return nil
	})
	if err != nil {
		return RecoveryConsumeResult{}, err
	}
	return result, nil
}

type queryRower interface {
	QueryRow(ctx context.Context, sql string, args ...any) pgx.Row
}

func ownerExistsTx(ctx context.Context, tx pgx.Tx) (bool, error) {
	var exists bool
	if err := tx.QueryRow(ctx, `SELECT EXISTS (SELECT 1 FROM administrators)`).Scan(&exists); err != nil {
		return false, err
	}
	return exists, nil
}

func lockOwnerIfPresentTx(ctx context.Context, tx pgx.Tx) (bool, error) {
	var id string
	err := tx.QueryRow(ctx, `SELECT admin_id::text FROM administrators FOR UPDATE`).Scan(&id)
	if errors.Is(err, pgx.ErrNoRows) {
		return false, nil
	}
	if err != nil {
		return false, err
	}
	return true, nil
}

func loadOwnerRow(ctx context.Context, q queryRower, forUpdate bool) (domain.AdministratorAccount, error) {
	sql := `SELECT admin_id::text, singleton_key, email, password_verifier, active_generation, activated_at
		FROM administrators`
	if forUpdate {
		sql += " FOR UPDATE"
	}
	var admin domain.AdministratorAccount
	var id string
	err := q.QueryRow(ctx, sql).Scan(
		&id, &admin.SingletonKey, &admin.Email, &admin.PasswordVerifier,
		&admin.ActiveGeneration, &admin.ActivatedAt,
	)
	if errors.Is(err, pgx.ErrNoRows) {
		return domain.AdministratorAccount{}, ErrOwnerNotFound
	}
	if err != nil {
		return domain.AdministratorAccount{}, err
	}
	admin.ID = domain.AdministratorID(id)
	return admin, nil
}

func loadAuthenticatorRow(ctx context.Context, q queryRower, adminID domain.AdministratorID, forUpdate bool) (domain.Authenticator, error) {
	sql := `SELECT admin_id::text, generation, encrypted_seed, last_accepted_step, activated_at
		FROM authenticators WHERE admin_id = $1`
	if forUpdate {
		sql += " FOR UPDATE"
	}
	var auth domain.Authenticator
	var id string
	err := q.QueryRow(ctx, sql, string(adminID)).Scan(
		&id, &auth.Generation, &auth.EncryptedSeed, &auth.LastAcceptedStep, &auth.ActivatedAt,
	)
	if errors.Is(err, pgx.ErrNoRows) {
		return domain.Authenticator{}, domain.ErrInvalidAuthenticator
	}
	if err != nil {
		return domain.Authenticator{}, err
	}
	auth.AdminID = domain.AdministratorID(id)
	return auth, nil
}

const enrollmentSelectColumns = `enrollment_id::text, purpose, subject::text, expected_generation,
	pending_encrypted_seed, proof_binding, created_at, created_at_subus_ns, expires_at, expires_at_subus_ns, state`

func loadEnrollmentRow(ctx context.Context, q queryRower, id domain.EnrollmentID, forUpdate bool) (domain.Enrollment, error) {
	sql := `SELECT ` + enrollmentSelectColumns + `
		FROM enrollments WHERE enrollment_id = $1`
	if forUpdate {
		sql += " FOR UPDATE"
	}
	return scanEnrollment(q.QueryRow(ctx, sql, string(id)))
}

func loadPendingReplacementTx(ctx context.Context, tx pgx.Tx, adminID domain.AdministratorID, forUpdate bool) (*domain.Enrollment, error) {
	sql := `SELECT ` + enrollmentSelectColumns + `
		FROM enrollments
		WHERE subject = $1 AND purpose = 'replacement' AND state = 'pending'`
	if forUpdate {
		sql += " FOR UPDATE"
	}
	e, err := scanEnrollment(tx.QueryRow(ctx, sql, string(adminID)))
	if errors.Is(err, ErrEnrollmentNotFound) {
		return nil, nil
	}
	if err != nil {
		return nil, err
	}
	return &e, nil
}

func scanEnrollment(row pgx.Row) (domain.Enrollment, error) {
	var e domain.Enrollment
	var id, purpose, subject, state string
	var createdNS, expiresNS int16
	err := row.Scan(
		&id, &purpose, &subject, &e.ExpectedGeneration,
		&e.PendingEncryptedSeed, &e.ProofBinding,
		&e.CreatedAt, &createdNS, &e.ExpiresAt, &expiresNS, &state,
	)
	if errors.Is(err, pgx.ErrNoRows) {
		return domain.Enrollment{}, ErrEnrollmentNotFound
	}
	if err != nil {
		return domain.Enrollment{}, err
	}
	e.CreatedAt = e.CreatedAt.UTC().Add(time.Duration(createdNS))
	e.ExpiresAt = e.ExpiresAt.UTC().Add(time.Duration(expiresNS))
	e.ID = domain.EnrollmentID(id)
	e.Purpose = domain.EnrollmentPurpose(purpose)
	e.Subject = domain.AdministratorID(subject)
	e.State = domain.EnrollmentState(state)
	if err := e.Validate(); err != nil {
		return domain.Enrollment{}, err
	}
	return e, nil
}

func loadRecoveryCodesTx(ctx context.Context, tx pgx.Tx, adminID domain.AdministratorID, generation int64, forUpdate bool) ([]domain.RecoveryCode, error) {
	sql := `SELECT admin_id::text, generation, set_id::text, slot, salt, digest, used_at
		FROM recovery_codes
		WHERE admin_id = $1 AND generation = $2
		ORDER BY slot`
	if forUpdate {
		sql += " FOR UPDATE"
	}
	rows, err := tx.Query(ctx, sql, string(adminID), generation)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	codes := make([]domain.RecoveryCode, 0, domain.RecoveryCodeCount)
	for rows.Next() {
		var c domain.RecoveryCode
		var adminStr, setStr string
		var slot int16
		if err := rows.Scan(&adminStr, &c.Generation, &setStr, &slot, &c.Salt, &c.Digest, &c.UsedAt); err != nil {
			return nil, err
		}
		c.AdminID = domain.AdministratorID(adminStr)
		c.SetID = domain.RecoverySetID(setStr)
		c.Slot = int(slot)
		codes = append(codes, c)
	}
	if err := rows.Err(); err != nil {
		return nil, err
	}
	return codes, nil
}

func loadOwnerFactorStateTx(ctx context.Context, tx pgx.Tx, forUpdate bool) (domain.OwnerFactorState, error) {
	admin, err := loadOwnerRow(ctx, tx, forUpdate)
	if err != nil {
		return domain.OwnerFactorState{}, err
	}
	active, err := loadAuthenticatorRow(ctx, tx, admin.ID, forUpdate)
	if err != nil {
		return domain.OwnerFactorState{}, err
	}
	pending, err := loadPendingReplacementTx(ctx, tx, admin.ID, forUpdate)
	if err != nil {
		return domain.OwnerFactorState{}, err
	}
	codes, err := loadRecoveryCodesTx(ctx, tx, admin.ID, admin.ActiveGeneration, forUpdate)
	if err != nil {
		return domain.OwnerFactorState{}, err
	}
	return domain.OwnerFactorState{
		Admin:              admin,
		Active:             &active,
		RecoveryCodes:      codes,
		PendingReplacement: pending,
	}, nil
}

func insertEnrollmentTx(ctx context.Context, tx pgx.Tx, e domain.Enrollment) (domain.Enrollment, error) {
	return scanEnrollment(tx.QueryRow(ctx, `INSERT INTO enrollments
		(enrollment_id, purpose, subject, expected_generation, pending_encrypted_seed, proof_binding,
			created_at, created_at_subus_ns, expires_at, expires_at_subus_ns, state)
		VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
		RETURNING `+enrollmentSelectColumns,
		string(e.ID), string(e.Purpose), string(e.Subject), e.ExpectedGeneration,
		e.PendingEncryptedSeed, e.ProofBinding,
		toPGTime(e.CreatedAt), subMicrosecondNS(e.CreatedAt),
		toPGTime(e.ExpiresAt), subMicrosecondNS(e.ExpiresAt), string(e.State)))
}

func clearEnrollmentTx(ctx context.Context, tx pgx.Tx, id domain.EnrollmentID, state domain.EnrollmentState) (domain.Enrollment, error) {
	updated, err := scanEnrollment(tx.QueryRow(ctx, `UPDATE enrollments
		SET state = $2, pending_encrypted_seed = NULL
		WHERE enrollment_id = $1 AND state = 'pending'
		RETURNING `+enrollmentSelectColumns,
		string(id), string(state)))
	if errors.Is(err, ErrEnrollmentNotFound) {
		return domain.Enrollment{}, ErrStaleEnrollment
	}
	return updated, err
}

func insertRecoverySetTx(ctx context.Context, tx pgx.Tx, codes []domain.RecoveryCode) error {
	for _, c := range codes {
		if _, err := tx.Exec(ctx, `INSERT INTO recovery_codes
			(admin_id, generation, set_id, slot, salt, digest, used_at)
			VALUES ($1, $2, $3, $4, $5, $6, $7)`,
			string(c.AdminID), c.Generation, string(c.SetID), int16(c.Slot), c.Salt, c.Digest, c.UsedAt); err != nil {
			return err
		}
	}
	return nil
}

func verifyActiveAdminSessionTx(
	ctx context.Context,
	tx pgx.Tx,
	sessionID domain.SessionID,
	adminID domain.AdministratorID,
	expectedIssuedAt *time.Time,
	now *time.Time,
	invalidErr error,
) error {
	var (
		role         string
		ownerStr     *string
		issuedAt     time.Time
		lastActionAt *time.Time
		revokedAt    *time.Time
	)
	err := tx.QueryRow(ctx, `SELECT role, admin_id::text, issued_at, last_action_at, revoked_at
		FROM sessions WHERE session_id = $1 FOR UPDATE`, string(sessionID)).Scan(&role, &ownerStr, &issuedAt, &lastActionAt, &revokedAt)
	if errors.Is(err, pgx.ErrNoRows) {
		return invalidErr
	}
	if err != nil {
		return err
	}
	if role != string(domain.RoleAdministrator) || ownerStr == nil || domain.AdministratorID(*ownerStr) != adminID || lastActionAt == nil {
		return invalidErr
	}
	if revokedAt != nil {
		if errors.Is(invalidErr, ErrReplacementProofInvalid) {
			return ErrReplacementProofInvalid
		}
		return domain.ErrSessionRevoked
	}
	if expectedIssuedAt != nil && !issuedAt.Equal(toPGTime(*expectedIssuedAt)) {
		return invalidErr
	}
	if now != nil {
		if now.IsZero() || now.Before(*lastActionAt) {
			return invalidErr
		}
		if !now.Before(lastActionAt.Add(domain.AdministratorIdleTimeout)) {
			if errors.Is(invalidErr, ErrReplacementProofInvalid) {
				return ErrReplacementProofInvalid
			}
			return domain.ErrSessionExpired
		}
	}
	return nil
}

func loadReplacementProofTx(ctx context.Context, tx pgx.Tx, proofDigest []byte, forUpdate bool) (ReplacementAuthorization, error) {
	sql := `SELECT proof_digest, admin_id::text, session_id::text, generation, issued_at, expires_at, used_at
		FROM replacement_authorizations WHERE proof_digest = $1`
	if forUpdate {
		sql += " FOR UPDATE"
	}
	var auth ReplacementAuthorization
	var adminStr, sessionStr string
	err := tx.QueryRow(ctx, sql, proofDigest).Scan(
		&auth.ProofDigest, &adminStr, &sessionStr, &auth.Generation, &auth.IssuedAt, &auth.ExpiresAt, &auth.UsedAt,
	)
	if errors.Is(err, pgx.ErrNoRows) {
		return ReplacementAuthorization{}, ErrReplacementProofNotFound
	}
	if err != nil {
		return ReplacementAuthorization{}, err
	}
	auth.AdminID = domain.AdministratorID(adminStr)
	auth.SessionID = domain.SessionID(sessionStr)
	return auth, nil
}

func isCheckViolation(err error) bool {
	var pgErr *pgconn.PgError
	return errors.As(err, &pgErr) && pgErr.Code == "23514"
}

func isForeignKeyViolation(err error) bool {
	var pgErr *pgconn.PgError
	return errors.As(err, &pgErr) && pgErr.Code == "23503"
}
