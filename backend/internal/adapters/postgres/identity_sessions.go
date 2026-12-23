package postgres

import (
	"bytes"
	"context"
	"crypto/sha256"
	"errors"
	"strings"
	"time"
	"unicode"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"

	"github.com/Franco-Benites/BH-Lisenhold/backend/internal/identity/domain"
)

var (
	// ErrInvalidSessionConfig indicates a missing pool or invalid repository configuration.
	ErrInvalidSessionConfig = errors.New("invalid session repository configuration")
	// ErrInvalidTokenDigest indicates a missing or improperly sized session token digest.
	ErrInvalidTokenDigest = errors.New("invalid session token digest")
	// ErrInvalidClientHandle indicates a missing or improperly sized client handle digest.
	ErrInvalidClientHandle = errors.New("invalid client handle digest")
	// ErrInvalidDeviceLabel indicates an empty or whitespace-only device display label.
	ErrInvalidDeviceLabel = errors.New("invalid device display label")
	// ErrSessionNotFound indicates that no session matches the supplied token digest.
	ErrSessionNotFound = errors.New("session not found")
	// ErrSessionAlreadyExists indicates a duplicate session identifier or token digest.
	ErrSessionAlreadyExists = errors.New("session already exists")
	// ErrSessionScopeMismatch indicates a session whose role does not match the operation.
	ErrSessionScopeMismatch = errors.New("session scope mismatch")
	// ErrDeviceLinkNotFound indicates that no device link matches the account, stay, and ID.
	ErrDeviceLinkNotFound = errors.New("device link not found")
	// ErrDeviceScopeMismatch indicates a conflicting device link for the target stay.
	ErrDeviceScopeMismatch = errors.New("device link scope mismatch")
	// ErrUnitAccountNotFound indicates that the requested unit account does not exist.
	ErrUnitAccountNotFound = errors.New("unit account not found")
	// ErrUnitVacant indicates that a unit account has no open stay.
	ErrUnitVacant = errors.New("unit has no active stay")
)

// SessionTokenDigest derives the domain-separated SHA-256 digest stored in
// sessions.token_digest. Raw session tokens must never be persisted.
func SessionTokenDigest(rawToken []byte) ([]byte, error) {
	if len(rawToken) == 0 {
		return nil, ErrInvalidTokenDigest
	}
	return domainScopedDigest("bh-lisenhold:session-token:v1", rawToken), nil
}

// ClientHandleDigest derives the domain-separated SHA-256 digest stored in
// device_links.client_handle_digest. Raw client handles must never be persisted.
func ClientHandleDigest(rawHandle []byte) ([]byte, error) {
	if len(rawHandle) == 0 {
		return nil, ErrInvalidClientHandle
	}
	return domainScopedDigest("bh-lisenhold:client-handle:v1", rawHandle), nil
}

func domainScopedDigest(purpose string, raw []byte) []byte {
	h := sha256.New()
	writeKeyPart(h, purpose)
	writeKeyPart(h, string(raw))
	return h.Sum(nil)
}

func isValidDigest(digest []byte) bool {
	return len(digest) == sha256.Size
}

func hasVisibleText(s string) bool {
	return strings.IndexFunc(s, func(r rune) bool { return !unicode.IsSpace(r) }) >= 0
}

// CreateAdminSessionRequest creates an owner session bound to a token digest and
// CSRF binding. When ExpectedGeneration > 0, the repository rechecks the active
// factor generation under the owner lock before inserting.
type CreateAdminSessionRequest struct {
	SessionID          domain.SessionID
	TokenDigest        []byte
	CSRFBinding        []byte
	AdminID            domain.AdministratorID
	ExpectedGeneration int64
	IssuedAt           time.Time
}

// String redacts sensitive session binding material.
func (CreateAdminSessionRequest) String() string { return "CreateAdminSessionRequest{redacted}" }

// GoString redacts sensitive session binding material.
func (CreateAdminSessionRequest) GoString() string { return "CreateAdminSessionRequest{redacted}" }

// UnitSignInRequest atomically creates or reuses an active device link for the
// current stay and inserts a unit session bound to the account, stay, credential
// version, and device link.
type UnitSignInRequest struct {
	SessionID                 domain.SessionID
	TokenDigest               []byte
	CSRFBinding               []byte
	AccountID                 domain.AccountID
	ExpectedCredentialVersion int
	ExpectedStayID            domain.StayID
	DeviceLinkID              domain.DeviceLinkID
	ClientHandleDigest        []byte
	DeviceLabel               string
	IssuedAt                  time.Time
}

// String redacts sensitive session and client handle digests.
func (UnitSignInRequest) String() string { return "UnitSignInRequest{redacted}" }

// GoString redacts sensitive session and client handle digests.
func (UnitSignInRequest) GoString() string { return "UnitSignInRequest{redacted}" }

// UnitSignInResult reports the persisted unit session and linked device state.
type UnitSignInResult struct {
	Session      domain.Session
	DeviceLink   domain.DeviceLink
	DisplayLabel string
	ReusedLink   bool
	Scope        domain.UnitScope
	Username     string
	OccupantName string
}

// String redacts session digest and CSRF binding values.
func (UnitSignInResult) String() string { return "UnitSignInResult{redacted}" }

// GoString redacts session digest and CSRF binding values.
func (UnitSignInResult) GoString() string { return "UnitSignInResult{redacted}" }

// ActiveSessionState contains a validated session snapshot without exposing raw tokens.
type ActiveSessionState struct {
	Session       domain.Session
	Scope         domain.UnitScope
	Username      string
	OccupantName  string
	DeviceLabel   string
	LinkedAt      time.Time
	IdleExpiresAt *time.Time
	ServerTime    time.Time
}

// String redacts session digest and CSRF binding values.
func (ActiveSessionState) String() string { return "ActiveSessionState{redacted}" }

// GoString redacts session digest and CSRF binding values.
func (ActiveSessionState) GoString() string { return "ActiveSessionState{redacted}" }

// SignedInDevice represents one active device link with at least one valid unit session.
type SignedInDevice struct {
	DeviceLinkID domain.DeviceLinkID
	AccountID    domain.AccountID
	StayID       domain.StayID
	Label        string
	LinkedAt     time.Time
	SessionCount int
}

// RevokeDeviceSessionsRequest revokes all active unit sessions for one device
// link within the account's current open stay without unlinking the device.
type RevokeDeviceSessionsRequest struct {
	AccountID      domain.AccountID
	ExpectedStayID domain.StayID
	DeviceLinkID   domain.DeviceLinkID
	Reason         string
	At             time.Time
}

// RevokeUnitSessionsRequest revokes all active unit sessions for the account's
// current open stay without changing credentials, stay, or device links.
type RevokeUnitSessionsRequest struct {
	AccountID      domain.AccountID
	ExpectedStayID domain.StayID
	Reason         string
	At             time.Time
}

// RevokeScopeResult reports how many sessions were revoked and at what instant.
type RevokeScopeResult struct {
	RevokedCount int64
	RevokedAt    time.Time
}

// SessionRepository persists scoped administrator and unit sessions and device
// links in PostgreSQL 17. Mutating operations follow the approved lock ordering:
//   - Owner sessions: owner singleton advisory lock -> administrators -> sessions.
//   - Unit sign-in and remote sign-out: unit_accounts -> stays -> device_links -> sessions.
//
// Only SHA-256 digests of random session tokens and client handles are stored.
type SessionRepository struct {
	pool  *pgxpool.Pool
	clock func() time.Time
}

// NewSessionRepository returns a session repository backed by the server wall clock.
func NewSessionRepository(pool *pgxpool.Pool) (*SessionRepository, error) {
	return NewSessionRepositoryWithClock(pool, time.Now)
}

// NewSessionRepositoryWithClock returns a session repository using the supplied clock.
func NewSessionRepositoryWithClock(pool *pgxpool.Pool, clock func() time.Time) (*SessionRepository, error) {
	if pool == nil || clock == nil {
		return nil, ErrInvalidSessionConfig
	}
	return &SessionRepository{pool: pool, clock: clock}, nil
}

func (r *SessionRepository) currentTime() time.Time {
	return toPGTime(r.clock())
}

// CreateAdministratorSession creates an active owner session in its own transaction.
func (r *SessionRepository) CreateAdministratorSession(ctx context.Context, req CreateAdminSessionRequest) (domain.Session, error) {
	var created domain.Session
	err := withinTx(ctx, r.pool, pgx.ReadWrite, func(tx pgx.Tx) error {
		var err error
		created, err = r.CreateAdministratorSessionTx(ctx, tx, req)
		return err
	})
	if err != nil {
		return domain.Session{}, err
	}
	return created, nil
}

// CreateAdministratorSessionTx creates an active owner session inside the caller's
// transaction (for example FactorRepository.ConsumeTOTPStepWithTx or
// ConsumeRecoveryCodeWithTx). It never commits or rolls back tx.
func (r *SessionRepository) CreateAdministratorSessionTx(ctx context.Context, tx pgx.Tx, req CreateAdminSessionRequest) (domain.Session, error) {
	if tx == nil {
		return domain.Session{}, ErrInvalidSessionConfig
	}
	if !uuidFormat.MatchString(string(req.SessionID)) || !uuidFormat.MatchString(string(req.AdminID)) {
		return domain.Session{}, domain.ErrInvalidSession
	}
	if !isValidDigest(req.TokenDigest) {
		return domain.Session{}, ErrInvalidTokenDigest
	}
	if len(req.CSRFBinding) == 0 || req.ExpectedGeneration < 0 {
		return domain.Session{}, domain.ErrInvalidSession
	}

	if err := lockOwnerSingleton(ctx, tx); err != nil {
		return domain.Session{}, err
	}
	admin, err := loadOwnerRow(ctx, tx, true)
	if err != nil {
		return domain.Session{}, err
	}
	if admin.ID != req.AdminID {
		return domain.Session{}, ErrOwnerNotFound
	}
	if req.ExpectedGeneration > 0 && admin.ActiveGeneration != req.ExpectedGeneration {
		return domain.Session{}, domain.ErrStaleGeneration
	}

	issuedAt := r.currentTime()
	if !req.IssuedAt.IsZero() {
		issuedAt = toPGTime(req.IssuedAt)
	}
	session, err := domain.NewAdministratorSession(req.SessionID, req.TokenDigest, req.CSRFBinding, req.AdminID, issuedAt)
	if err != nil {
		return domain.Session{}, err
	}
	_, err = tx.Exec(ctx, `INSERT INTO sessions
		(session_id, token_digest, csrf_binding, role, admin_id, issued_at, last_action_at)
		VALUES ($1, $2, $3, 'admin', $4, $5, $6)`,
		string(session.ID), session.TokenDigest, session.CSRFBinding,
		string(session.AdminID), session.IssuedAt, *session.LastActionAt,
	)
	if isUniqueViolation(err) {
		return domain.Session{}, ErrSessionAlreadyExists
	}
	if err != nil {
		return domain.Session{}, err
	}
	return session.Clone(), nil
}

// SignInUnit atomically creates or reuses an eligible device link for the
// current stay and inserts a unit session in its own transaction.
func (r *SessionRepository) SignInUnit(ctx context.Context, req UnitSignInRequest) (UnitSignInResult, error) {
	var result UnitSignInResult
	err := withinTx(ctx, r.pool, pgx.ReadWrite, func(tx pgx.Tx) error {
		var err error
		result, err = r.SignInUnitTx(ctx, tx, req)
		return err
	})
	if err != nil {
		return UnitSignInResult{}, err
	}
	return result, nil
}

// SignInUnitTx atomically revalidates the unit account, credential version, and
// open stay under row locks, creates or reuses an active device link for the
// client handle digest within that stay, and inserts a unit session inside tx.
// It never commits or rolls back tx, allowing composition with T039 event writes.
func (r *SessionRepository) SignInUnitTx(ctx context.Context, tx pgx.Tx, req UnitSignInRequest) (UnitSignInResult, error) {
	if tx == nil {
		return UnitSignInResult{}, ErrInvalidSessionConfig
	}
	if !uuidFormat.MatchString(string(req.SessionID)) ||
		!uuidFormat.MatchString(string(req.AccountID)) ||
		!uuidFormat.MatchString(string(req.DeviceLinkID)) {
		return UnitSignInResult{}, domain.ErrInvalidSession
	}
	if req.ExpectedStayID != "" && !uuidFormat.MatchString(string(req.ExpectedStayID)) {
		return UnitSignInResult{}, domain.ErrStayMismatch
	}
	if !isValidDigest(req.TokenDigest) {
		return UnitSignInResult{}, ErrInvalidTokenDigest
	}
	if !isValidDigest(req.ClientHandleDigest) {
		return UnitSignInResult{}, ErrInvalidClientHandle
	}
	if len(req.CSRFBinding) == 0 || req.ExpectedCredentialVersion <= 0 {
		return UnitSignInResult{}, domain.ErrInvalidSession
	}
	label := strings.TrimSpace(req.DeviceLabel)
	if !hasVisibleText(label) {
		return UnitSignInResult{}, ErrInvalidDeviceLabel
	}

	account, err := lockUnitAccountTx(ctx, tx, req.AccountID)
	if err != nil {
		return UnitSignInResult{}, err
	}
	// Check credential version BEFORE vacancy so stale/old passwords never report ErrUnitVacant (FR-012).
	if account.CredentialVersion != req.ExpectedCredentialVersion {
		return UnitSignInResult{}, domain.ErrCredentialMismatch
	}

	stay, err := lockOpenStayTx(ctx, tx, req.AccountID)
	if err != nil {
		return UnitSignInResult{}, err
	}
	if req.ExpectedStayID != "" && stay.ID != req.ExpectedStayID {
		return UnitSignInResult{}, domain.ErrStayMismatch
	}

	issuedAt := r.currentTime()
	if !req.IssuedAt.IsZero() {
		issuedAt = toPGTime(req.IssuedAt)
	}
	if issuedAt.Before(stay.StartedAt) {
		return UnitSignInResult{}, domain.ErrStayMismatch
	}

	link, storedLabel, reused, err := findOrCreateDeviceLinkTx(ctx, tx, account.ID, stay.ID, req.DeviceLinkID, req.ClientHandleDigest, label, issuedAt)
	if err != nil {
		return UnitSignInResult{}, err
	}
	if err := domain.DeviceEligible(link, account, stay, issuedAt); err != nil {
		return UnitSignInResult{}, err
	}

	scope := domain.UnitScope{
		UnitID:    account.UnitID,
		AccountID: account.ID,
		StayID:    stay.ID,
	}
	session, err := domain.NewUnitSession(req.SessionID, req.TokenDigest, req.CSRFBinding, scope, link.ID, account.CredentialVersion, issuedAt)
	if err != nil {
		return UnitSignInResult{}, err
	}
	_, err = tx.Exec(ctx, `INSERT INTO sessions
		(session_id, token_digest, csrf_binding, role, account_id, stay_id, credential_version, device_link_id, issued_at)
		VALUES ($1, $2, $3, 'unit', $4, $5, $6, $7, $8)`,
		string(session.ID), session.TokenDigest, session.CSRFBinding,
		string(session.AccountID), string(session.StayID), session.CredentialVersion,
		string(session.DeviceLinkID), session.IssuedAt,
	)
	if isUniqueViolation(err) {
		return UnitSignInResult{}, ErrSessionAlreadyExists
	}
	if err != nil {
		return UnitSignInResult{}, err
	}

	return UnitSignInResult{
		Session:      session.Clone(),
		DeviceLink:   link,
		DisplayLabel: storedLabel,
		ReusedLink:   reused,
		Scope:        scope,
		Username:     account.Username,
		OccupantName: stay.OccupantName,
	}, nil
}

// ResolveSessionByTokenDigest validates a session from a single atomic read
// snapshot without extending administrator activity (FR-015, FR-016).
func (r *SessionRepository) ResolveSessionByTokenDigest(ctx context.Context, tokenDigest []byte) (ActiveSessionState, error) {
	return r.resolveSession(ctx, r.pool, tokenDigest)
}

func (r *SessionRepository) resolveSession(ctx context.Context, reader queryRower, tokenDigest []byte) (ActiveSessionState, error) {
	if !isValidDigest(tokenDigest) {
		return ActiveSessionState{}, ErrInvalidTokenDigest
	}
	var (
		sessionIDStr  string
		storedDigest  []byte
		csrfBinding   []byte
		roleStr       string
		adminIDStr    *string
		accountIDStr  *string
		stayIDStr     *string
		credVersion   *int
		deviceIDStr   *string
		issuedAt      time.Time
		lastActionAt  *time.Time
		revokedAt     *time.Time
		revokedReason *string

		unitIDStr     *string
		username      *string
		currentVer    *int
		stayAcctStr   *string
		startVer      *int
		occupantName  *string
		moveInDate    *string
		moveOutDate   *string
		stayStartedAt *time.Time
		stayClosedAt  *time.Time
		linkAcctStr   *string
		linkStayStr   *string
		linkLabel     *string
		linkLinkedAt  *time.Time
		linkUnlinked  *time.Time
	)

	err := reader.QueryRow(ctx, `SELECT
		s.session_id::text, s.token_digest, s.csrf_binding, s.role,
		s.admin_id::text, s.account_id::text, s.stay_id::text,
		s.credential_version, s.device_link_id::text,
		s.issued_at, s.last_action_at, s.revoked_at, s.revocation_reason,
		a.unit_id::text, a.username, a.credential_version,
		st.account_id::text, st.start_version, st.occupant_name,
		st.move_in_date::text, st.move_out_date::text, st.started_at, st.closed_at,
		dl.account_id::text, dl.stay_id::text, dl.display_label, dl.linked_at, dl.unlinked_at
	FROM sessions s
	LEFT JOIN unit_accounts a ON s.role = 'unit' AND a.account_id = s.account_id
	LEFT JOIN stays st ON s.role = 'unit' AND st.stay_id = s.stay_id
	LEFT JOIN device_links dl ON s.role = 'unit' AND dl.device_link_id = s.device_link_id
	WHERE s.token_digest = $1`, tokenDigest).Scan(
		&sessionIDStr, &storedDigest, &csrfBinding, &roleStr,
		&adminIDStr, &accountIDStr, &stayIDStr,
		&credVersion, &deviceIDStr,
		&issuedAt, &lastActionAt, &revokedAt, &revokedReason,
		&unitIDStr, &username, &currentVer,
		&stayAcctStr, &startVer, &occupantName,
		&moveInDate, &moveOutDate, &stayStartedAt, &stayClosedAt,
		&linkAcctStr, &linkStayStr, &linkLabel, &linkLinkedAt, &linkUnlinked,
	)
	if errors.Is(err, pgx.ErrNoRows) {
		return ActiveSessionState{}, ErrSessionNotFound
	}
	if err != nil {
		return ActiveSessionState{}, err
	}

	now := r.currentTime()
	session := buildDomainSession(sessionIDStr, storedDigest, csrfBinding, roleStr, adminIDStr, accountIDStr, stayIDStr, credVersion, deviceIDStr, issuedAt, lastActionAt, revokedAt, revokedReason)
	if !bytes.Equal(session.TokenDigest, tokenDigest) {
		return ActiveSessionState{}, ErrSessionNotFound
	}

	switch session.Role {
	case domain.RoleAdministrator:
		if err := session.CheckAdministratorAccess(now); err != nil {
			return ActiveSessionState{}, err
		}
		deadline, err := session.IdleExpiresAt()
		if err != nil {
			return ActiveSessionState{}, err
		}
		return ActiveSessionState{
			Session:       session.Clone(),
			IdleExpiresAt: &deadline,
			ServerTime:    now,
		}, nil

	case domain.RoleUnit:
		if session.RevokedAt != nil {
			return ActiveSessionState{}, domain.ErrSessionRevoked
		}
		if unitIDStr == nil || username == nil || currentVer == nil ||
			stayAcctStr == nil || startVer == nil || occupantName == nil || moveInDate == nil || stayStartedAt == nil ||
			linkAcctStr == nil || linkStayStr == nil || linkLabel == nil || linkLinkedAt == nil {
			return ActiveSessionState{}, domain.ErrInvalidSession
		}
		account := domain.UnitAccount{
			ID:                session.AccountID,
			UnitID:            domain.UnitID(*unitIDStr),
			Username:          *username,
			CredentialVersion: *currentVer,
		}
		var outDate string
		if moveOutDate != nil {
			outDate = *moveOutDate
		}
		stay := domain.Stay{
			ID:           session.StayID,
			AccountID:    domain.AccountID(*stayAcctStr),
			StartVersion: *startVer,
			OccupantName: *occupantName,
			MoveInDate:   *moveInDate,
			MoveOutDate:  outDate,
			StartedAt:    stayStartedAt.UTC(),
			ClosedAt:     utcTimePtr(stayClosedAt),
		}
		link := domain.DeviceLink{
			ID:         session.DeviceLinkID,
			AccountID:  domain.AccountID(*linkAcctStr),
			StayID:     domain.StayID(*linkStayStr),
			LinkedAt:   linkLinkedAt.UTC(),
			UnlinkedAt: utcTimePtr(linkUnlinked),
		}
		if err := session.CheckUnitAccess(account, stay, link, now); err != nil {
			return ActiveSessionState{}, err
		}
		return ActiveSessionState{
			Session: session.Clone(),
			Scope: domain.UnitScope{
				UnitID:    account.UnitID,
				AccountID: account.ID,
				StayID:    stay.ID,
			},
			Username:     account.Username,
			OccupantName: stay.OccupantName,
			DeviceLabel:  *linkLabel,
			LinkedAt:     link.LinkedAt,
			ServerTime:   now,
		}, nil

	default:
		return ActiveSessionState{}, domain.ErrInvalidSession
	}
}

// RecordAdministratorAction verifies the administrator session under lock using
// the post-lock server clock before extending last_action_at. Expired or revoked
// sessions are never reactivated or extended (FR-016).
func (r *SessionRepository) RecordAdministratorAction(ctx context.Context, tokenDigest []byte) (ActiveSessionState, error) {
	if !isValidDigest(tokenDigest) {
		return ActiveSessionState{}, ErrInvalidTokenDigest
	}

	var state ActiveSessionState
	err := withinTx(ctx, r.pool, pgx.ReadWrite, func(tx pgx.Tx) error {
		session, err := lockSessionByDigestTx(ctx, tx, tokenDigest)
		if err != nil {
			return err
		}
		if session.Role != domain.RoleAdministrator {
			return ErrSessionScopeMismatch
		}
		// Sample server time only after acquiring the session row lock so lock
		// waits crossing the 60-minute boundary reject access cleanly.
		now := r.currentTime()
		next, err := session.RecordAdministratorAction(now)
		if err != nil {
			return err
		}
		tag, err := tx.Exec(ctx, `UPDATE sessions
			SET last_action_at = $2
			WHERE session_id = $1 AND role = 'admin' AND revoked_at IS NULL`,
			string(next.ID), *next.LastActionAt,
		)
		if err != nil {
			return err
		}
		if tag.RowsAffected() != 1 {
			return domain.ErrSessionRevoked
		}
		deadline, err := next.IdleExpiresAt()
		if err != nil {
			return err
		}
		state = ActiveSessionState{
			Session:       next.Clone(),
			IdleExpiresAt: &deadline,
			ServerTime:    now,
		}
		return nil
	})
	if err != nil {
		return ActiveSessionState{}, err
	}
	return state, nil
}

// SignOutSession revokes only the session matching tokenDigest, preserving
// credentials, stays, device links, and all other sessions (FR-014, FR-015).
func (r *SessionRepository) SignOutSession(ctx context.Context, tokenDigest []byte, reason string) (domain.Session, error) {
	if !isValidDigest(tokenDigest) {
		return domain.Session{}, ErrInvalidTokenDigest
	}
	cleanReason := strings.TrimSpace(reason)
	if !hasVisibleText(cleanReason) {
		return domain.Session{}, domain.ErrInvalidSession
	}

	var revoked domain.Session
	err := withinTx(ctx, r.pool, pgx.ReadWrite, func(tx pgx.Tx) error {
		session, err := lockSessionByDigestTx(ctx, tx, tokenDigest)
		if err != nil {
			return err
		}
		// Recheck the current role, idle deadline, stay and link inside the
		// transaction before changing this session.
		if _, err := r.resolveSession(ctx, tx, tokenDigest); err != nil {
			return err
		}
		now := r.currentTime()
		next, err := session.Revoke(cleanReason, now)
		if err != nil {
			return err
		}
		tag, err := tx.Exec(ctx, `UPDATE sessions
			SET revoked_at = $2, revocation_reason = $3
			WHERE session_id = $1 AND revoked_at IS NULL`,
			string(next.ID), *next.RevokedAt, next.RevocationReason,
		)
		if err != nil {
			return err
		}
		if tag.RowsAffected() != 1 {
			return domain.ErrSessionRevoked
		}
		revoked = next.Clone()
		return nil
	})
	if err != nil {
		return domain.Session{}, err
	}
	return revoked, nil
}

// RevokeDeviceSessions revokes all active unit sessions for one device link on
// the account's current open stay in its own transaction.
func (r *SessionRepository) RevokeDeviceSessions(ctx context.Context, req RevokeDeviceSessionsRequest) (RevokeScopeResult, error) {
	var res RevokeScopeResult
	err := withinTx(ctx, r.pool, pgx.ReadWrite, func(tx pgx.Tx) error {
		var err error
		res, err = r.RevokeDeviceSessionsTx(ctx, tx, req)
		return err
	})
	if err != nil {
		return RevokeScopeResult{}, err
	}
	return res, nil
}

// RevokeDeviceSessionsTx revokes all active sessions for one eligible device link
// within the caller's transaction while preserving credentials, stay, and links.
func (r *SessionRepository) RevokeDeviceSessionsTx(ctx context.Context, tx pgx.Tx, req RevokeDeviceSessionsRequest) (RevokeScopeResult, error) {
	if tx == nil {
		return RevokeScopeResult{}, ErrInvalidSessionConfig
	}
	if !uuidFormat.MatchString(string(req.AccountID)) ||
		!uuidFormat.MatchString(string(req.ExpectedStayID)) ||
		!uuidFormat.MatchString(string(req.DeviceLinkID)) {
		return RevokeScopeResult{}, domain.ErrInvalidSession
	}
	reason := strings.TrimSpace(req.Reason)
	if !hasVisibleText(reason) {
		return RevokeScopeResult{}, domain.ErrInvalidSession
	}

	if _, err := lockUnitAccountTx(ctx, tx, req.AccountID); err != nil {
		return RevokeScopeResult{}, err
	}
	stay, err := lockOpenStayTx(ctx, tx, req.AccountID)
	if err != nil {
		return RevokeScopeResult{}, err
	}
	if stay.ID != req.ExpectedStayID {
		return RevokeScopeResult{}, domain.ErrStayMismatch
	}

	var unlinkedAt *time.Time
	err = tx.QueryRow(ctx, `SELECT unlinked_at
		FROM device_links
		WHERE account_id = $1 AND stay_id = $2 AND device_link_id = $3
		FOR UPDATE`,
		string(req.AccountID), string(stay.ID), string(req.DeviceLinkID),
	).Scan(&unlinkedAt)
	if errors.Is(err, pgx.ErrNoRows) {
		return RevokeScopeResult{}, ErrDeviceLinkNotFound
	}
	if err != nil {
		return RevokeScopeResult{}, err
	}
	if unlinkedAt != nil {
		return RevokeScopeResult{}, domain.ErrDeviceIneligible
	}

	revokedAt := r.currentTime()
	if !req.At.IsZero() {
		revokedAt = toPGTime(req.At)
	}
	return revokeMatchingUnitSessionsTx(ctx, tx, req.AccountID, stay.ID, &req.DeviceLinkID, reason, revokedAt)
}

// RevokeUnitSessions revokes all active unit sessions for the account's current
// open stay in its own transaction.
func (r *SessionRepository) RevokeUnitSessions(ctx context.Context, req RevokeUnitSessionsRequest) (RevokeScopeResult, error) {
	var res RevokeScopeResult
	err := withinTx(ctx, r.pool, pgx.ReadWrite, func(tx pgx.Tx) error {
		var err error
		res, err = r.RevokeUnitSessionsTx(ctx, tx, req)
		return err
	})
	if err != nil {
		return RevokeScopeResult{}, err
	}
	return res, nil
}

// RevokeUnitSessionsTx revokes all active sessions for the account's current open
// stay within the caller's transaction while preserving credentials, stay, and links.
func (r *SessionRepository) RevokeUnitSessionsTx(ctx context.Context, tx pgx.Tx, req RevokeUnitSessionsRequest) (RevokeScopeResult, error) {
	if tx == nil {
		return RevokeScopeResult{}, ErrInvalidSessionConfig
	}
	if !uuidFormat.MatchString(string(req.AccountID)) || !uuidFormat.MatchString(string(req.ExpectedStayID)) {
		return RevokeScopeResult{}, domain.ErrInvalidSession
	}
	reason := strings.TrimSpace(req.Reason)
	if !hasVisibleText(reason) {
		return RevokeScopeResult{}, domain.ErrInvalidSession
	}

	if _, err := lockUnitAccountTx(ctx, tx, req.AccountID); err != nil {
		return RevokeScopeResult{}, err
	}
	stay, err := lockOpenStayTx(ctx, tx, req.AccountID)
	if err != nil {
		return RevokeScopeResult{}, err
	}
	if stay.ID != req.ExpectedStayID {
		return RevokeScopeResult{}, domain.ErrStayMismatch
	}

	revokedAt := r.currentTime()
	if !req.At.IsZero() {
		revokedAt = toPGTime(req.At)
	}
	return revokeMatchingUnitSessionsTx(ctx, tx, req.AccountID, stay.ID, nil, reason, revokedAt)
}

// ListSignedInDevices returns one entry per active device link with at least one
// unrevoked valid session on the account's current open stay, ordered
// deterministically by link creation instant then ID.
func (r *SessionRepository) ListSignedInDevices(ctx context.Context, accountID domain.AccountID, stayID domain.StayID) ([]SignedInDevice, error) {
	if !uuidFormat.MatchString(string(accountID)) || !uuidFormat.MatchString(string(stayID)) {
		return nil, domain.ErrInvalidSession
	}

	var devices []SignedInDevice
	err := withinSnapshotTx(ctx, r.pool, func(tx pgx.Tx) error {
		var (
			currentVer int
			openStayID *string
		)
		err := tx.QueryRow(ctx, `SELECT a.credential_version, s.stay_id::text
			FROM unit_accounts a
			LEFT JOIN stays s ON s.account_id = a.account_id AND s.closed_at IS NULL
			WHERE a.account_id = $1`, string(accountID)).Scan(&currentVer, &openStayID)
		if errors.Is(err, pgx.ErrNoRows) {
			return ErrUnitAccountNotFound
		}
		if err != nil {
			return err
		}
		if openStayID == nil || domain.StayID(*openStayID) != stayID {
			return domain.ErrStayMismatch
		}

		rows, err := tx.Query(ctx, `SELECT
			dl.device_link_id::text, dl.account_id::text, dl.stay_id::text,
			dl.display_label, dl.linked_at, count(s.session_id)::int
		FROM device_links dl
		JOIN sessions s
		  ON s.account_id = dl.account_id
		 AND s.stay_id = dl.stay_id
		 AND s.device_link_id = dl.device_link_id
		WHERE dl.account_id = $1
		  AND dl.stay_id = $2
		  AND dl.unlinked_at IS NULL
		  AND s.role = 'unit'
		  AND s.revoked_at IS NULL
		  AND s.credential_version = $3
		GROUP BY dl.device_link_id, dl.account_id, dl.stay_id, dl.display_label, dl.linked_at
		ORDER BY dl.linked_at ASC, dl.device_link_id ASC`,
			string(accountID), string(stayID), currentVer,
		)
		if err != nil {
			return err
		}
		defer rows.Close()

		devices = make([]SignedInDevice, 0)
		for rows.Next() {
			var d SignedInDevice
			var linkIDStr, acctStr, stStr string
			if err := rows.Scan(&linkIDStr, &acctStr, &stStr, &d.Label, &d.LinkedAt, &d.SessionCount); err != nil {
				return err
			}
			d.DeviceLinkID = domain.DeviceLinkID(linkIDStr)
			d.AccountID = domain.AccountID(acctStr)
			d.StayID = domain.StayID(stStr)
			d.LinkedAt = d.LinkedAt.UTC()
			devices = append(devices, d)
		}
		return rows.Err()
	})
	if err != nil {
		return nil, err
	}
	return devices, nil
}

func lockUnitAccountTx(ctx context.Context, tx pgx.Tx, accountID domain.AccountID) (domain.UnitAccount, error) {
	var (
		idStr, unitStr, username string
		credVersion              int
	)
	err := tx.QueryRow(ctx, `SELECT account_id::text, unit_id::text, username, credential_version
		FROM unit_accounts WHERE account_id = $1 FOR UPDATE`, string(accountID)).Scan(&idStr, &unitStr, &username, &credVersion)
	if errors.Is(err, pgx.ErrNoRows) {
		return domain.UnitAccount{}, ErrUnitAccountNotFound
	}
	if err != nil {
		return domain.UnitAccount{}, err
	}
	return domain.UnitAccount{
		ID:                domain.AccountID(idStr),
		UnitID:            domain.UnitID(unitStr),
		Username:          username,
		CredentialVersion: credVersion,
	}, nil
}

func lockOpenStayTx(ctx context.Context, tx pgx.Tx, accountID domain.AccountID) (domain.Stay, error) {
	var (
		stayIDStr, acctStr, occupant, moveIn string
		startVer                             int
		startedAt                            time.Time
	)
	err := tx.QueryRow(ctx, `SELECT stay_id::text, account_id::text, start_version, occupant_name, move_in_date::text, started_at
		FROM stays WHERE account_id = $1 AND closed_at IS NULL FOR UPDATE`, string(accountID)).Scan(
		&stayIDStr, &acctStr, &startVer, &occupant, &moveIn, &startedAt,
	)
	if errors.Is(err, pgx.ErrNoRows) {
		return domain.Stay{}, ErrUnitVacant
	}
	if err != nil {
		return domain.Stay{}, err
	}
	return domain.Stay{
		ID:           domain.StayID(stayIDStr),
		AccountID:    domain.AccountID(acctStr),
		StartVersion: startVer,
		OccupantName: occupant,
		MoveInDate:   moveIn,
		StartedAt:    startedAt.UTC(),
	}, nil
}

func findOrCreateDeviceLinkTx(
	ctx context.Context,
	tx pgx.Tx,
	accountID domain.AccountID,
	stayID domain.StayID,
	newLinkID domain.DeviceLinkID,
	handleDigest []byte,
	label string,
	linkedAt time.Time,
) (domain.DeviceLink, string, bool, error) {
	var (
		existingID    string
		existingLabel string
		existingAt    time.Time
	)
	err := tx.QueryRow(ctx, `SELECT device_link_id::text, display_label, linked_at
		FROM device_links
		WHERE account_id = $1 AND stay_id = $2 AND client_handle_digest = $3 AND unlinked_at IS NULL
		FOR UPDATE`,
		string(accountID), string(stayID), handleDigest,
	).Scan(&existingID, &existingLabel, &existingAt)
	if err == nil {
		return domain.DeviceLink{
			ID:        domain.DeviceLinkID(existingID),
			AccountID: accountID,
			StayID:    stayID,
			LinkedAt:  existingAt.UTC(),
		}, existingLabel, true, nil
	}
	if !errors.Is(err, pgx.ErrNoRows) {
		return domain.DeviceLink{}, "", false, err
	}

	_, err = tx.Exec(ctx, `INSERT INTO device_links
		(device_link_id, account_id, stay_id, client_handle_digest, display_label, linked_at)
		VALUES ($1, $2, $3, $4, $5, $6)`,
		string(newLinkID), string(accountID), string(stayID), handleDigest, label, linkedAt,
	)
	if isUniqueViolation(err) {
		return domain.DeviceLink{}, "", false, ErrDeviceScopeMismatch
	}
	if err != nil {
		return domain.DeviceLink{}, "", false, err
	}
	return domain.DeviceLink{
		ID:        newLinkID,
		AccountID: accountID,
		StayID:    stayID,
		LinkedAt:  linkedAt,
	}, label, false, nil
}

func lockSessionByDigestTx(ctx context.Context, tx pgx.Tx, tokenDigest []byte) (domain.Session, error) {
	var (
		sessionIDStr  string
		storedDigest  []byte
		csrfBinding   []byte
		roleStr       string
		adminIDStr    *string
		accountIDStr  *string
		stayIDStr     *string
		credVersion   *int
		deviceIDStr   *string
		issuedAt      time.Time
		lastActionAt  *time.Time
		revokedAt     *time.Time
		revokedReason *string
	)
	err := tx.QueryRow(ctx, `SELECT
		session_id::text, token_digest, csrf_binding, role,
		admin_id::text, account_id::text, stay_id::text,
		credential_version, device_link_id::text,
		issued_at, last_action_at, revoked_at, revocation_reason
	FROM sessions WHERE token_digest = $1 FOR UPDATE`, tokenDigest).Scan(
		&sessionIDStr, &storedDigest, &csrfBinding, &roleStr,
		&adminIDStr, &accountIDStr, &stayIDStr,
		&credVersion, &deviceIDStr,
		&issuedAt, &lastActionAt, &revokedAt, &revokedReason,
	)
	if errors.Is(err, pgx.ErrNoRows) {
		return domain.Session{}, ErrSessionNotFound
	}
	if err != nil {
		return domain.Session{}, err
	}
	session := buildDomainSession(sessionIDStr, storedDigest, csrfBinding, roleStr, adminIDStr, accountIDStr, stayIDStr, credVersion, deviceIDStr, issuedAt, lastActionAt, revokedAt, revokedReason)
	if !bytes.Equal(session.TokenDigest, tokenDigest) {
		return domain.Session{}, ErrSessionNotFound
	}
	return session, nil
}

func revokeMatchingUnitSessionsTx(
	ctx context.Context,
	tx pgx.Tx,
	accountID domain.AccountID,
	stayID domain.StayID,
	deviceLinkID *domain.DeviceLinkID,
	reason string,
	revokedAt time.Time,
) (RevokeScopeResult, error) {
	// Lock matching active rows first and reject if any row was issued after revokedAt.
	query := `SELECT session_id::text, issued_at FROM sessions
		WHERE account_id = $1 AND stay_id = $2 AND role = 'unit' AND revoked_at IS NULL`
	args := []any{string(accountID), string(stayID)}
	if deviceLinkID != nil {
		query += ` AND device_link_id = $3`
		args = append(args, string(*deviceLinkID))
	}
	query += ` ORDER BY session_id FOR UPDATE`

	rows, err := tx.Query(ctx, query, args...)
	if err != nil {
		return RevokeScopeResult{}, err
	}
	var ids []string
	for rows.Next() {
		var id string
		var issuedAt time.Time
		if err := rows.Scan(&id, &issuedAt); err != nil {
			rows.Close()
			return RevokeScopeResult{}, err
		}
		if revokedAt.Before(issuedAt) {
			rows.Close()
			return RevokeScopeResult{}, domain.ErrInvalidSession
		}
		ids = append(ids, id)
	}
	if err := rows.Err(); err != nil {
		rows.Close()
		return RevokeScopeResult{}, err
	}
	rows.Close()

	if len(ids) == 0 {
		return RevokeScopeResult{RevokedCount: 0, RevokedAt: revokedAt}, nil
	}
	tag, err := tx.Exec(ctx, `UPDATE sessions
		SET revoked_at = $2, revocation_reason = $3
		WHERE session_id = ANY($1::uuid[]) AND revoked_at IS NULL`,
		ids, revokedAt, reason,
	)
	if err != nil {
		return RevokeScopeResult{}, err
	}
	return RevokeScopeResult{RevokedCount: tag.RowsAffected(), RevokedAt: revokedAt}, nil
}

func buildDomainSession(
	sessionIDStr string,
	tokenDigest, csrfBinding []byte,
	roleStr string,
	adminIDStr, accountIDStr, stayIDStr *string,
	credVersion *int,
	deviceIDStr *string,
	issuedAt time.Time,
	lastActionAt, revokedAt *time.Time,
	revokedReason *string,
) domain.Session {
	s := domain.Session{
		ID:           domain.SessionID(sessionIDStr),
		TokenDigest:  bytes.Clone(tokenDigest),
		CSRFBinding:  bytes.Clone(csrfBinding),
		Role:         domain.Role(roleStr),
		IssuedAt:     issuedAt.UTC(),
		LastActionAt: utcTimePtr(lastActionAt),
		RevokedAt:    utcTimePtr(revokedAt),
	}
	if adminIDStr != nil {
		s.AdminID = domain.AdministratorID(*adminIDStr)
	}
	if accountIDStr != nil {
		s.AccountID = domain.AccountID(*accountIDStr)
	}
	if stayIDStr != nil {
		s.StayID = domain.StayID(*stayIDStr)
	}
	if credVersion != nil {
		s.CredentialVersion = *credVersion
	}
	if deviceIDStr != nil {
		s.DeviceLinkID = domain.DeviceLinkID(*deviceIDStr)
	}
	if revokedReason != nil {
		s.RevocationReason = *revokedReason
	}
	return s
}

func utcTimePtr(t *time.Time) *time.Time {
	if t == nil {
		return nil
	}
	u := t.UTC()
	return &u
}
