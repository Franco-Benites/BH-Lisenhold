package domain

import (
	"bytes"
	"errors"
	"time"
)

const (
	// AdministratorIdleTimeout is the exclusive inactivity deadline for owner sessions (FR-016).
	AdministratorIdleTimeout = 60 * time.Minute
	// AttemptWindow bounds sign-in attempts and owner second-factor challenges.
	AttemptWindow = 5 * time.Minute
)

// Role identifies the authentication scope of a sign-in attempt or session.
type Role string

const (
	RoleAdministrator Role = "admin"
	RoleUnit          Role = "unit"
)

// WidgetAction returns the expected Turnstile action for the role (002_04_access.sql).
func (r Role) WidgetAction() (string, bool) {
	switch r {
	case RoleAdministrator:
		return "admin_sign_in", true
	case RoleUnit:
		return "unit_sign_in", true
	default:
		return "", false
	}
}

// AttemptState tracks the lifecycle of a short-lived sign-in attempt.
type AttemptState string

const (
	AttemptPending     AttemptState = "pending"
	AttemptVerified    AttemptState = "verified"
	AttemptChallenge   AttemptState = "challenge"
	AttemptSuccess     AttemptState = "success"
	AttemptDenied      AttemptState = "denied"
	AttemptUnavailable AttemptState = "unavailable"
	AttemptExpired     AttemptState = "expired"
)

var (
	ErrInvalidAttempt     = errors.New("invalid sign-in attempt")
	ErrAttemptExpired     = errors.New("sign-in attempt has expired")
	ErrAttemptTransition  = errors.New("invalid sign-in attempt transition")
	ErrInvalidSession     = errors.New("invalid session")
	ErrSessionRevoked     = errors.New("session revoked")
	ErrSessionExpired     = errors.New("administrator session expired")
	ErrDeviceIneligible   = errors.New("device link is not eligible")
	ErrCredentialMismatch = errors.New("session credential is not current")
	ErrStayMismatch       = errors.New("session stay is not active")
)

// SignInAttempt models a pre-authentication attempt or owner factor challenge.
// It intentionally excludes plaintext passwords, factor codes and raw widget tokens,
// and never grants privileges in any state.
type SignInAttempt struct {
	ID                       AttemptID
	PreAuthenticationBinding []byte
	Role                     Role
	Subject                  string
	Generation               int64
	ExpectedWidgetAction     string
	TokenDigest              []byte
	ReservedUntil            *time.Time
	VerifiedAt               *time.Time
	State                    AttemptState
	CreatedAt                time.Time
	ExpiresAt                time.Time
}

// Session models an authenticated owner or unit session matching 002_04_access.sql.
// Only administrator sessions carry LastActionAt and an idle deadline; unit sessions
// have no server-side age or inactivity limit (FR-015, FR-016).
type Session struct {
	ID                SessionID
	TokenDigest       []byte
	CSRFBinding       []byte
	Role              Role
	AdminID           AdministratorID
	AccountID         AccountID
	StayID            StayID
	CredentialVersion int
	DeviceLinkID      DeviceLinkID
	IssuedAt          time.Time
	LastActionAt      *time.Time
	RevokedAt         *time.Time
	RevocationReason  string
}

// IsTerminal reports whether an attempt state forbids further transitions.
func (s AttemptState) IsTerminal() bool {
	switch s {
	case AttemptSuccess, AttemptDenied, AttemptUnavailable, AttemptExpired:
		return true
	default:
		return false
	}
}

// HasPrivileges always returns false: neither pending attempts nor second-factor
// challenges confer access; only a validated Session authorizes private requests.
func (SignInAttempt) HasPrivileges() bool {
	return false
}

// Clone returns a deep copy of the sign-in attempt.
func (a SignInAttempt) Clone() SignInAttempt {
	a.PreAuthenticationBinding = bytes.Clone(a.PreAuthenticationBinding)
	a.TokenDigest = bytes.Clone(a.TokenDigest)
	a.ReservedUntil = cloneTimePtr(a.ReservedUntil)
	a.VerifiedAt = cloneTimePtr(a.VerifiedAt)
	return a
}

// NewSignInAttempt creates a pending sign-in attempt bound to its role and context.
func NewSignInAttempt(id AttemptID, preAuthBinding []byte, role Role, createdAt, expiresAt time.Time) (SignInAttempt, error) {
	action, ok := role.WidgetAction()
	if !ok || id == "" || len(preAuthBinding) == 0 || createdAt.IsZero() || expiresAt.IsZero() {
		return SignInAttempt{}, ErrInvalidAttempt
	}
	if !expiresAt.After(createdAt) || expiresAt.After(createdAt.Add(AttemptWindow)) {
		return SignInAttempt{}, ErrInvalidAttempt
	}
	attempt := SignInAttempt{
		ID:                       id,
		PreAuthenticationBinding: bytes.Clone(preAuthBinding),
		Role:                     role,
		ExpectedWidgetAction:     action,
		State:                    AttemptPending,
		CreatedAt:                createdAt,
		ExpiresAt:                expiresAt,
	}
	return attempt, nil
}

// Validate checks structural invariants matching sign_in_attempts in 002_04_access.sql.
func (a SignInAttempt) Validate() error {
	wantAction, ok := a.Role.WidgetAction()
	if !ok || a.ID == "" || len(a.PreAuthenticationBinding) == 0 || a.ExpectedWidgetAction != wantAction {
		return ErrInvalidAttempt
	}
	if a.CreatedAt.IsZero() || a.ExpiresAt.IsZero() || !a.ExpiresAt.After(a.CreatedAt) {
		return ErrInvalidAttempt
	}
	if (len(a.TokenDigest) == 0) != (a.ReservedUntil == nil) {
		return ErrInvalidAttempt
	}
	if a.ReservedUntil != nil && a.ReservedUntil.IsZero() {
		return ErrInvalidAttempt
	}
	if a.VerifiedAt != nil && (a.VerifiedAt.IsZero() || a.VerifiedAt.Before(a.CreatedAt)) {
		return ErrInvalidAttempt
	}
	if a.Generation < 0 || (a.Role == RoleUnit && a.Generation != 0) {
		return ErrInvalidAttempt
	}
	switch a.State {
	case AttemptPending:
		if a.VerifiedAt != nil {
			return ErrInvalidAttempt
		}
		return nil
	case AttemptVerified:
		if a.VerifiedAt == nil {
			return ErrInvalidAttempt
		}
		return nil
	case AttemptSuccess, AttemptDenied, AttemptUnavailable, AttemptExpired:
		return nil
	case AttemptChallenge:
		if a.Role != RoleAdministrator || a.Subject == "" || a.Generation <= 0 || a.VerifiedAt == nil {
			return ErrInvalidAttempt
		}
		if a.ExpiresAt.After(a.VerifiedAt.Add(AttemptWindow)) {
			return ErrInvalidAttempt
		}
		return nil
	default:
		return ErrInvalidAttempt
	}
}

// ReserveToken records the admitted widget token digest and its replay deadline once.
func (a SignInAttempt) ReserveToken(digest []byte, until time.Time) (SignInAttempt, error) {
	if err := a.Validate(); err != nil {
		return SignInAttempt{}, err
	}
	if a.State != AttemptPending || len(a.TokenDigest) != 0 {
		return SignInAttempt{}, ErrAttemptTransition
	}
	if len(digest) == 0 || until.IsZero() || !until.After(a.CreatedAt) {
		return SignInAttempt{}, ErrInvalidAttempt
	}
	next := a.Clone()
	next.TokenDigest = bytes.Clone(digest)
	reservedUntil := until
	next.ReservedUntil = &reservedUntil
	return next, nil
}

// Verify advances an admitted pending attempt to verified before expiry (FR-017).
func (a SignInAttempt) Verify(now time.Time) (SignInAttempt, error) {
	if err := a.Validate(); err != nil {
		return SignInAttempt{}, err
	}
	if a.State != AttemptPending || len(a.TokenDigest) == 0 {
		return SignInAttempt{}, ErrAttemptTransition
	}
	if now.IsZero() || now.Before(a.CreatedAt) {
		return SignInAttempt{}, ErrInvalidAttempt
	}
	if !now.Before(a.ExpiresAt) {
		return SignInAttempt{}, ErrAttemptExpired
	}
	next := a.Clone()
	verifiedAt := now
	next.VerifiedAt = &verifiedAt
	next.State = AttemptVerified
	return next, nil
}

// StartChallenge transitions a verified administrator attempt to a five-minute
// second-factor challenge without restarting the widget token reservation window.
func (a SignInAttempt) StartChallenge(adminID AdministratorID, generation int64, expiresAt, now time.Time) (SignInAttempt, error) {
	if err := a.Validate(); err != nil {
		return SignInAttempt{}, err
	}
	if a.State != AttemptVerified || a.Role != RoleAdministrator {
		return SignInAttempt{}, ErrAttemptTransition
	}
	if adminID == "" || generation <= 0 || now.IsZero() || now.Before(a.CreatedAt) || now.Before(*a.VerifiedAt) {
		return SignInAttempt{}, ErrInvalidAttempt
	}
	if !now.Before(a.ExpiresAt) {
		return SignInAttempt{}, ErrAttemptExpired
	}
	anchoredDeadline := a.VerifiedAt.Add(AttemptWindow)
	if expiresAt.IsZero() || !expiresAt.After(now) || expiresAt.After(anchoredDeadline) {
		return SignInAttempt{}, ErrInvalidAttempt
	}
	next := a.Clone()
	next.State = AttemptChallenge
	next.Subject = string(adminID)
	next.Generation = generation
	next.ExpiresAt = expiresAt
	return next, nil
}

// CompleteSuccess marks an attempt as terminal success: unit attempts advance
// from verified without a second factor; owner attempts require challenge completion.
func (a SignInAttempt) CompleteSuccess(now time.Time) (SignInAttempt, error) {
	if err := a.Validate(); err != nil {
		return SignInAttempt{}, err
	}
	required := AttemptVerified
	if a.Role == RoleAdministrator {
		required = AttemptChallenge
	}
	if a.State != required {
		return SignInAttempt{}, ErrAttemptTransition
	}
	if now.IsZero() || now.Before(a.CreatedAt) || (a.VerifiedAt != nil && now.Before(*a.VerifiedAt)) {
		return SignInAttempt{}, ErrInvalidAttempt
	}
	if !now.Before(a.ExpiresAt) {
		return SignInAttempt{}, ErrAttemptExpired
	}
	next := a.Clone()
	next.State = AttemptSuccess
	return next, nil
}

// Terminate transitions a non-terminal attempt to denied, unavailable or expired
// while preserving any existing widget reservation window intact.
func (a SignInAttempt) Terminate(target AttemptState, now time.Time) (SignInAttempt, error) {
	if err := a.Validate(); err != nil {
		return SignInAttempt{}, err
	}
	if a.State.IsTerminal() {
		return SignInAttempt{}, ErrAttemptTransition
	}
	if now.IsZero() {
		return SignInAttempt{}, ErrInvalidAttempt
	}
	switch target {
	case AttemptDenied, AttemptUnavailable:
		if now.Before(a.CreatedAt) {
			return SignInAttempt{}, ErrInvalidAttempt
		}
	case AttemptExpired:
		if now.Before(a.ExpiresAt) {
			return SignInAttempt{}, ErrAttemptTransition
		}
	default:
		return SignInAttempt{}, ErrAttemptTransition
	}
	next := a.Clone()
	next.State = target
	return next, nil
}

// Clone returns a deep copy of the session.
func (s Session) Clone() Session {
	s.TokenDigest = bytes.Clone(s.TokenDigest)
	s.CSRFBinding = bytes.Clone(s.CSRFBinding)
	s.LastActionAt = cloneTimePtr(s.LastActionAt)
	s.RevokedAt = cloneTimePtr(s.RevokedAt)
	return s
}

// NewAdministratorSession creates an active owner session whose initial 60-minute
// idle deadline starts at issuedAt.
func NewAdministratorSession(id SessionID, tokenDigest, csrfBinding []byte, adminID AdministratorID, issuedAt time.Time) (Session, error) {
	lastAction := issuedAt
	s := Session{
		ID:           id,
		TokenDigest:  bytes.Clone(tokenDigest),
		CSRFBinding:  bytes.Clone(csrfBinding),
		Role:         RoleAdministrator,
		AdminID:      adminID,
		IssuedAt:     issuedAt,
		LastActionAt: &lastAction,
	}
	if err := s.Validate(); err != nil {
		return Session{}, err
	}
	return s, nil
}

// NewUnitSession creates an active unit session bound to the account, open stay,
// current credential version and device link, with no server-side idle deadline.
func NewUnitSession(id SessionID, tokenDigest, csrfBinding []byte, scope UnitScope, deviceLinkID DeviceLinkID, credentialVersion int, issuedAt time.Time) (Session, error) {
	s := Session{
		ID:                id,
		TokenDigest:       bytes.Clone(tokenDigest),
		CSRFBinding:       bytes.Clone(csrfBinding),
		Role:              RoleUnit,
		AccountID:         scope.AccountID,
		StayID:            scope.StayID,
		CredentialVersion: credentialVersion,
		DeviceLinkID:      deviceLinkID,
		IssuedAt:          issuedAt,
	}
	if err := s.Validate(); err != nil {
		return Session{}, err
	}
	return s, nil
}

// Validate checks role-exclusive fields and revocation consistency matching 002_04_access.sql.
func (s Session) Validate() error {
	if s.ID == "" || len(s.TokenDigest) == 0 || len(s.CSRFBinding) == 0 || s.IssuedAt.IsZero() {
		return ErrInvalidSession
	}
	if (s.RevokedAt == nil) != (s.RevocationReason == "") {
		return ErrInvalidSession
	}
	if s.RevokedAt != nil {
		if s.RevokedAt.IsZero() || s.RevokedAt.Before(s.IssuedAt) || !hasNonWhitespace(s.RevocationReason) {
			return ErrInvalidSession
		}
	}
	switch s.Role {
	case RoleAdministrator:
		if s.AdminID == "" || s.LastActionAt == nil || s.LastActionAt.IsZero() || s.LastActionAt.Before(s.IssuedAt) {
			return ErrInvalidSession
		}
		if s.AccountID != "" || s.StayID != "" || s.DeviceLinkID != "" || s.CredentialVersion != 0 {
			return ErrInvalidSession
		}
		if s.RevokedAt != nil && s.RevokedAt.Before(*s.LastActionAt) {
			return ErrInvalidSession
		}
		return nil
	case RoleUnit:
		if s.AdminID != "" || s.LastActionAt != nil {
			return ErrInvalidSession
		}
		if s.AccountID == "" || s.StayID == "" || s.DeviceLinkID == "" || s.CredentialVersion <= 0 {
			return ErrInvalidSession
		}
		return nil
	default:
		return ErrInvalidSession
	}
}

// IdleExpiresAt returns the exclusive 60-minute inactivity deadline for an
// administrator session. Unit sessions have no server-side idle deadline.
func (s Session) IdleExpiresAt() (time.Time, error) {
	if err := s.Validate(); err != nil {
		return time.Time{}, err
	}
	if s.Role != RoleAdministrator {
		return time.Time{}, ErrInvalidSession
	}
	return s.LastActionAt.Add(AdministratorIdleTimeout), nil
}

// CheckAdministratorAccess enforces revocation and the exclusive 60-minute idle
// deadline without extending activity (suitable for reads and background refreshes).
func (s Session) CheckAdministratorAccess(now time.Time) error {
	if err := s.Validate(); err != nil {
		return err
	}
	if s.Role != RoleAdministrator {
		return ErrInvalidSession
	}
	if s.RevokedAt != nil {
		return ErrSessionRevoked
	}
	if now.IsZero() || now.Before(*s.LastActionAt) {
		return ErrInvalidSession
	}
	if !now.Before(s.LastActionAt.Add(AdministratorIdleTimeout)) {
		return ErrSessionExpired
	}
	return nil
}

// RecordAdministratorAction verifies the existing idle deadline before advancing
// LastActionAt for a deliberate owner action. Rejected calls never mutate or extend s.
func (s Session) RecordAdministratorAction(now time.Time) (Session, error) {
	if err := s.CheckAdministratorAccess(now); err != nil {
		return Session{}, err
	}
	next := s.Clone()
	lastAction := now
	next.LastActionAt = &lastAction
	return next, nil
}

// DeviceEligible reports whether a device link is currently active for the given
// account and open stay. Eligibility alone never grants unit access without a session.
func DeviceEligible(link DeviceLink, account UnitAccount, stay Stay, now time.Time) error {
	if now.IsZero() || !validUnitAccountIdentity(account) || link.ID == "" {
		return ErrDeviceIneligible
	}
	if stay.ClosedAt != nil || !stay.validFor(account, now) {
		return ErrDeviceIneligible
	}
	if link.AccountID != account.ID || link.StayID != stay.ID || link.UnlinkedAt != nil || !link.validFor(stay, now) {
		return ErrDeviceIneligible
	}
	return nil
}

// CheckUnitAccess enforces an unrevoked unit session bound to the account's current
// credential, open stay and linked device, with no server-side age or inactivity limit.
func (s Session) CheckUnitAccess(account UnitAccount, stay Stay, link DeviceLink, now time.Time) error {
	if err := s.Validate(); err != nil {
		return err
	}
	if s.Role != RoleUnit {
		return ErrInvalidSession
	}
	if s.RevokedAt != nil {
		return ErrSessionRevoked
	}
	if now.IsZero() || now.Before(s.IssuedAt) || !validUnitAccountIdentity(account) || s.AccountID != account.ID {
		return ErrInvalidSession
	}
	if stay.ID != s.StayID || stay.AccountID != s.AccountID || stay.ClosedAt != nil {
		return ErrStayMismatch
	}
	if s.CredentialVersion != account.CredentialVersion {
		return ErrCredentialMismatch
	}
	if !stay.validFor(account, now) {
		return ErrStayMismatch
	}
	if link.ID != s.DeviceLinkID || DeviceEligible(link, account, stay, now) != nil {
		return ErrDeviceIneligible
	}
	return nil
}

// Revoke marks an active session as revoked without altering binding fields.
func (s Session) Revoke(reason string, at time.Time) (Session, error) {
	if err := s.Validate(); err != nil {
		return Session{}, err
	}
	if s.RevokedAt != nil {
		return Session{}, ErrSessionRevoked
	}
	if !hasNonWhitespace(reason) || at.IsZero() || at.Before(s.IssuedAt) {
		return Session{}, ErrInvalidSession
	}
	if s.Role == RoleAdministrator && at.Before(*s.LastActionAt) {
		return Session{}, ErrInvalidSession
	}
	next := s.Clone()
	revokedAt := at
	next.RevokedAt = &revokedAt
	next.RevocationReason = reason
	return next, nil
}
