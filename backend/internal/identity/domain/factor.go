package domain

import (
	"bytes"
	"errors"
	"math"
	"time"
)

const (
	// TOTPStepSeconds defines the RFC 6238 30-second window for owner TOTP verification.
	TOTPStepSeconds int64 = 30
	// EnrollmentWindow bounds pending initial and replacement enrollment lifetimes (T015).
	EnrollmentWindow = 5 * time.Minute
	// RecoveryCodeCount is the exact number of distinct single-use codes per active set.
	RecoveryCodeCount = 10
)

type (
	// EnrollmentID identifies one initial or replacement factor enrollment.
	EnrollmentID string
	// RecoverySetID identifies one issuance of ten recovery codes.
	RecoverySetID string
	// EnrollmentPurpose distinguishes initial setup from authenticated replacement.
	EnrollmentPurpose string
	// EnrollmentState tracks the lifecycle of an enrollment record.
	EnrollmentState string
)

const (
	EnrollmentInitial     EnrollmentPurpose = "initial"
	EnrollmentReplacement EnrollmentPurpose = "replacement"

	EnrollmentPending   EnrollmentState = "pending"
	EnrollmentConsumed  EnrollmentState = "consumed"
	EnrollmentExpired   EnrollmentState = "expired"
	EnrollmentCancelled EnrollmentState = "cancelled"
)

var (
	ErrInvalidEnrollment    = errors.New("invalid enrollment")
	ErrEnrollmentExpired    = errors.New("enrollment has expired")
	ErrPendingExists        = errors.New("pending replacement enrollment already exists")
	ErrInvalidAuthenticator = errors.New("invalid authenticator")
	ErrStaleGeneration      = errors.New("stale factor generation")
	ErrInvalidTOTPStep      = errors.New("TOTP time step rejected")
	ErrInvalidRecoverySet   = errors.New("invalid recovery code set")
	ErrRecoveryCodeUsed     = errors.New("recovery code already used")
	ErrRecoveryCodeNotFound = errors.New("recovery code not found")
)

// Enrollment stores a short-lived pending authenticator setup or replacement.
// A pending seed is never eligible for sign-in and must be cleared once the
// enrollment leaves the pending state.
type Enrollment struct {
	ID                   EnrollmentID
	Purpose              EnrollmentPurpose
	Subject              AdministratorID
	ExpectedGeneration   int64
	PendingEncryptedSeed []byte
	ProofBinding         []byte
	CreatedAt            time.Time
	ExpiresAt            time.Time
	State                EnrollmentState
}

// Authenticator represents the owner's single active TOTP factor generation.
type Authenticator struct {
	AdminID          AdministratorID
	Generation       int64
	EncryptedSeed    []byte
	LastAcceptedStep int64
	ActivatedAt      time.Time
}

// RecoveryCode represents one salted, hashed backup code slot (1–10).
// Printable plaintext codes are never persisted in this domain type.
type RecoveryCode struct {
	AdminID    AdministratorID
	Generation int64
	SetID      RecoverySetID
	Slot       int
	Salt       []byte
	Digest     []byte
	UsedAt     *time.Time
}

// OwnerFactorState captures the activated owner's account, single active
// authenticator, complete ten-slot recovery set, and optional pending replacement.
type OwnerFactorState struct {
	Admin              AdministratorAccount
	Active             *Authenticator
	RecoveryCodes      []RecoveryCode
	PendingReplacement *Enrollment
}

// Clone returns a deep copy of the enrollment so callers cannot alias byte slices.
func (e Enrollment) Clone() Enrollment {
	e.PendingEncryptedSeed = bytes.Clone(e.PendingEncryptedSeed)
	e.ProofBinding = bytes.Clone(e.ProofBinding)
	return e
}

// Clone returns a deep copy of the authenticator.
func (a Authenticator) Clone() Authenticator {
	a.EncryptedSeed = bytes.Clone(a.EncryptedSeed)
	return a
}

// Clone returns a deep copy of the recovery code.
func (c RecoveryCode) Clone() RecoveryCode {
	c.Salt = bytes.Clone(c.Salt)
	c.Digest = bytes.Clone(c.Digest)
	c.UsedAt = cloneTimePtr(c.UsedAt)
	return c
}

// Clone returns a deep copy of the owner factor aggregate state.
func (s OwnerFactorState) Clone() OwnerFactorState {
	out := OwnerFactorState{Admin: s.Admin}
	if s.Active != nil {
		active := s.Active.Clone()
		out.Active = &active
	}
	if s.RecoveryCodes != nil {
		out.RecoveryCodes = make([]RecoveryCode, len(s.RecoveryCodes))
		for i, c := range s.RecoveryCodes {
			out.RecoveryCodes[i] = c.Clone()
		}
	}
	if s.PendingReplacement != nil {
		pending := s.PendingReplacement.Clone()
		out.PendingReplacement = &pending
	}
	return out
}

// RemainingRecoveryCodes counts unused codes in the active recovery set.
func (s OwnerFactorState) RemainingRecoveryCodes() int {
	remaining := 0
	for _, c := range s.RecoveryCodes {
		if c.UsedAt == nil {
			remaining++
		}
	}
	return remaining
}

// Validate checks structural enrollment constraints matching 002_01_owner.sql.
func (e Enrollment) Validate() error {
	if e.ID == "" || e.Subject == "" || len(e.ProofBinding) == 0 {
		return ErrInvalidEnrollment
	}
	switch e.Purpose {
	case EnrollmentInitial:
		if e.ExpectedGeneration != 0 {
			return ErrInvalidEnrollment
		}
	case EnrollmentReplacement:
		if e.ExpectedGeneration <= 0 {
			return ErrInvalidEnrollment
		}
	default:
		return ErrInvalidEnrollment
	}
	if e.CreatedAt.IsZero() || e.ExpiresAt.IsZero() {
		return ErrInvalidEnrollment
	}
	if !e.ExpiresAt.After(e.CreatedAt) || e.ExpiresAt.After(e.CreatedAt.Add(EnrollmentWindow)) {
		return ErrInvalidEnrollment
	}
	switch e.State {
	case EnrollmentPending:
		if len(e.PendingEncryptedSeed) == 0 {
			return ErrInvalidEnrollment
		}
	case EnrollmentConsumed, EnrollmentExpired, EnrollmentCancelled:
		if len(e.PendingEncryptedSeed) != 0 {
			return ErrInvalidEnrollment
		}
	default:
		return ErrInvalidEnrollment
	}
	return nil
}

// Validate checks structural and temporal invariants for the active authenticator.
func (a Authenticator) Validate(now time.Time) error {
	if now.IsZero() || a.AdminID == "" || a.Generation <= 0 || len(a.EncryptedSeed) == 0 {
		return ErrInvalidAuthenticator
	}
	if a.LastAcceptedStep < 0 || a.ActivatedAt.IsZero() || a.ActivatedAt.After(now) {
		return ErrInvalidAuthenticator
	}
	return nil
}

// TOTPStep converts a non-negative Unix instant to its 30-second step index.
func TOTPStep(now time.Time) (int64, error) {
	if now.IsZero() || now.Unix() < 0 {
		return 0, ErrInvalidTOTPStep
	}
	return now.Unix() / TOTPStepSeconds, nil
}

// CheckTOTPStep enforces that matchedStep is the current or immediately
// preceding 30-second step and strictly newer than lastAcceptedStep.
func CheckTOTPStep(now time.Time, matchedStep, lastAcceptedStep int64) error {
	if lastAcceptedStep < 0 {
		return ErrInvalidTOTPStep
	}
	if err := validateTOTPStepWindow(now, matchedStep); err != nil {
		return err
	}
	if matchedStep <= lastAcceptedStep {
		return ErrInvalidTOTPStep
	}
	return nil
}

func validateTOTPStepWindow(now time.Time, matchedStep int64) error {
	current, err := TOTPStep(now)
	if err != nil {
		return err
	}
	if matchedStep < 0 || matchedStep > current || matchedStep < current-1 {
		return ErrInvalidTOTPStep
	}
	return nil
}

// ValidateRecoverySet checks that codes form a complete 1..10 recovery set
// belonging to the given owner and generation.
func ValidateRecoverySet(adminID AdministratorID, generation int64, codes []RecoveryCode) error {
	if adminID == "" || generation <= 0 || len(codes) != RecoveryCodeCount {
		return ErrInvalidRecoverySet
	}
	setID := codes[0].SetID
	if setID == "" {
		return ErrInvalidRecoverySet
	}
	var seen [RecoveryCodeCount + 1]bool
	for _, c := range codes {
		if c.AdminID != adminID || c.Generation != generation || c.SetID != setID {
			return ErrInvalidRecoverySet
		}
		if c.Slot < 1 || c.Slot > RecoveryCodeCount || seen[c.Slot] {
			return ErrInvalidRecoverySet
		}
		if len(c.Salt) == 0 || len(c.Digest) == 0 {
			return ErrInvalidRecoverySet
		}
		if c.UsedAt != nil && c.UsedAt.IsZero() {
			return ErrInvalidRecoverySet
		}
		seen[c.Slot] = true
	}
	return nil
}

func validateNewRecoverySet(adminID AdministratorID, generation int64, codes []RecoveryCode) error {
	if err := ValidateRecoverySet(adminID, generation, codes); err != nil {
		return err
	}
	digests := make(map[string]struct{}, RecoveryCodeCount)
	for _, c := range codes {
		if c.UsedAt != nil {
			return ErrInvalidRecoverySet
		}
		key := string(c.Digest)
		if _, dup := digests[key]; dup {
			return ErrInvalidRecoverySet
		}
		digests[key] = struct{}{}
	}
	return nil
}

// ValidateOwnerFactorState verifies agreement between the singleton owner,
// active authenticator, ten-slot recovery set, and optional pending replacement.
func ValidateOwnerFactorState(state OwnerFactorState, now time.Time) error {
	if err := state.Admin.Validate(now); err != nil {
		return err
	}
	if state.Active == nil {
		return ErrInvalidAuthenticator
	}
	if err := state.Active.Validate(now); err != nil {
		return err
	}
	if state.Active.AdminID != state.Admin.ID || state.Active.Generation != state.Admin.ActiveGeneration {
		return ErrStaleGeneration
	}
	if err := ValidateRecoverySet(state.Admin.ID, state.Admin.ActiveGeneration, state.RecoveryCodes); err != nil {
		return err
	}
	for _, c := range state.RecoveryCodes {
		if c.UsedAt != nil && (c.UsedAt.Before(state.Active.ActivatedAt) || c.UsedAt.After(now)) {
			return ErrInvalidRecoverySet
		}
	}
	if state.PendingReplacement != nil {
		p := state.PendingReplacement
		if err := p.Validate(); err != nil {
			return err
		}
		if p.Purpose != EnrollmentReplacement || p.State != EnrollmentPending {
			return ErrInvalidEnrollment
		}
		if p.Subject != state.Admin.ID || p.ExpectedGeneration != state.Admin.ActiveGeneration {
			return ErrStaleGeneration
		}
	}
	return nil
}

// ActivateInitialOwner activates the singleton administrator, generation-one
// authenticator, and initial ten-code recovery set from a valid pending initial
// enrollment. The enrollment proof step is recorded as already accepted.
func ActivateInitialOwner(
	enrollment Enrollment,
	email string,
	passwordVerifier string,
	activationStep int64,
	newCodes []RecoveryCode,
	now time.Time,
) (OwnerFactorState, Enrollment, error) {
	if err := enrollment.Validate(); err != nil {
		return OwnerFactorState{}, Enrollment{}, err
	}
	if enrollment.Purpose != EnrollmentInitial || enrollment.State != EnrollmentPending {
		return OwnerFactorState{}, Enrollment{}, ErrInvalidEnrollment
	}
	if now.IsZero() || now.Before(enrollment.CreatedAt) {
		return OwnerFactorState{}, Enrollment{}, ErrInvalidEnrollment
	}
	if !now.Before(enrollment.ExpiresAt) {
		return OwnerFactorState{}, Enrollment{}, ErrEnrollmentExpired
	}
	if err := validateTOTPStepWindow(now, activationStep); err != nil {
		return OwnerFactorState{}, Enrollment{}, err
	}
	if err := validateNewRecoverySet(enrollment.Subject, 1, newCodes); err != nil {
		return OwnerFactorState{}, Enrollment{}, err
	}
	admin := AdministratorAccount{
		ID:               enrollment.Subject,
		SingletonKey:     true,
		Email:            email,
		PasswordVerifier: passwordVerifier,
		ActiveGeneration: 1,
		ActivatedAt:      now,
	}
	if err := admin.Validate(now); err != nil {
		return OwnerFactorState{}, Enrollment{}, err
	}
	active := &Authenticator{
		AdminID:          enrollment.Subject,
		Generation:       1,
		EncryptedSeed:    bytes.Clone(enrollment.PendingEncryptedSeed),
		LastAcceptedStep: activationStep,
		ActivatedAt:      now,
	}
	consumed := enrollment.Clone()
	consumed.State = EnrollmentConsumed
	consumed.PendingEncryptedSeed = nil
	state := OwnerFactorState{
		Admin:         admin,
		Active:        active,
		RecoveryCodes: cloneRecoveryCodes(newCodes),
	}
	return state, consumed, nil
}

// ConsumeTOTPStep validates and consumes a TOTP step against the active
// generation only. Pending replacement seeds cannot authorize sign-in.
func (s OwnerFactorState) ConsumeTOTPStep(expectedGeneration, matchedStep int64, now time.Time) (OwnerFactorState, error) {
	if err := ValidateOwnerFactorState(s, now); err != nil {
		return OwnerFactorState{}, err
	}
	if expectedGeneration != s.Admin.ActiveGeneration {
		return OwnerFactorState{}, ErrStaleGeneration
	}
	if err := CheckTOTPStep(now, matchedStep, s.Active.LastAcceptedStep); err != nil {
		return OwnerFactorState{}, err
	}
	next := s.Clone()
	next.Active.LastAcceptedStep = matchedStep
	return next, nil
}

// ConsumeRecoveryCode marks a single unused code from the active generation
// and set as used. Retired sets and already spent codes are rejected.
func (s OwnerFactorState) ConsumeRecoveryCode(expectedGeneration int64, setID RecoverySetID, slot int, now time.Time) (OwnerFactorState, error) {
	if err := ValidateOwnerFactorState(s, now); err != nil {
		return OwnerFactorState{}, err
	}
	if expectedGeneration != s.Admin.ActiveGeneration || setID == "" || setID != s.RecoveryCodes[0].SetID {
		return OwnerFactorState{}, ErrStaleGeneration
	}
	if slot < 1 || slot > RecoveryCodeCount {
		return OwnerFactorState{}, ErrRecoveryCodeNotFound
	}
	idx := -1
	for i := range s.RecoveryCodes {
		if s.RecoveryCodes[i].Slot == slot {
			idx = i
			break
		}
	}
	if idx < 0 {
		return OwnerFactorState{}, ErrRecoveryCodeNotFound
	}
	if s.RecoveryCodes[idx].UsedAt != nil {
		return OwnerFactorState{}, ErrRecoveryCodeUsed
	}
	next := s.Clone()
	usedAt := now
	next.RecoveryCodes[idx].UsedAt = &usedAt
	return next, nil
}

// BeginReplacementEnrollment attaches at most one pending replacement bound
// to the current active generation without altering active access or codes.
func BeginReplacementEnrollment(
	state OwnerFactorState,
	id EnrollmentID,
	pendingEncryptedSeed []byte,
	proofBinding []byte,
	expiresAt time.Time,
	now time.Time,
) (OwnerFactorState, Enrollment, error) {
	if err := ValidateOwnerFactorState(state, now); err != nil {
		return OwnerFactorState{}, Enrollment{}, err
	}
	if state.PendingReplacement != nil {
		return OwnerFactorState{}, Enrollment{}, ErrPendingExists
	}
	enrollment := Enrollment{
		ID:                   id,
		Purpose:              EnrollmentReplacement,
		Subject:              state.Admin.ID,
		ExpectedGeneration:   state.Admin.ActiveGeneration,
		PendingEncryptedSeed: bytes.Clone(pendingEncryptedSeed),
		ProofBinding:         bytes.Clone(proofBinding),
		CreatedAt:            now,
		ExpiresAt:            expiresAt,
		State:                EnrollmentPending,
	}
	if err := enrollment.Validate(); err != nil {
		return OwnerFactorState{}, Enrollment{}, err
	}
	next := state.Clone()
	pendingCopy := enrollment.Clone()
	next.PendingReplacement = &pendingCopy
	return next, enrollment, nil
}

// CancelReplacementEnrollment discards the pending seed while preserving the
// active authenticator and all recovery codes (including previously spent ones).
func CancelReplacementEnrollment(state OwnerFactorState, enrollmentID EnrollmentID) (OwnerFactorState, Enrollment, error) {
	if state.PendingReplacement == nil || state.PendingReplacement.ID != enrollmentID || state.PendingReplacement.State != EnrollmentPending {
		return OwnerFactorState{}, Enrollment{}, ErrInvalidEnrollment
	}
	cancelled := state.PendingReplacement.Clone()
	cancelled.State = EnrollmentCancelled
	cancelled.PendingEncryptedSeed = nil
	next := state.Clone()
	next.PendingReplacement = nil
	return next, cancelled, nil
}

// ExpireReplacementEnrollment transitions an expired pending replacement to
// the expired state and clears its pending seed without altering active state.
func ExpireReplacementEnrollment(state OwnerFactorState, enrollmentID EnrollmentID, now time.Time) (OwnerFactorState, Enrollment, error) {
	if state.PendingReplacement == nil || state.PendingReplacement.ID != enrollmentID || state.PendingReplacement.State != EnrollmentPending {
		return OwnerFactorState{}, Enrollment{}, ErrInvalidEnrollment
	}
	if now.IsZero() || now.Before(state.PendingReplacement.ExpiresAt) {
		return OwnerFactorState{}, Enrollment{}, ErrInvalidEnrollment
	}
	expired := state.PendingReplacement.Clone()
	expired.State = EnrollmentExpired
	expired.PendingEncryptedSeed = nil
	next := state.Clone()
	next.PendingReplacement = nil
	return next, expired, nil
}

// ConfirmReplacementEnrollment atomically advances the active generation,
// activates the pending seed with its enrollment proof step marked used,
// invalidates the prior recovery set, and installs ten distinct fresh codes.
func ConfirmReplacementEnrollment(
	state OwnerFactorState,
	enrollmentID EnrollmentID,
	activationStep int64,
	newCodes []RecoveryCode,
	now time.Time,
) (OwnerFactorState, Enrollment, error) {
	if err := ValidateOwnerFactorState(state, now); err != nil {
		return OwnerFactorState{}, Enrollment{}, err
	}
	p := state.PendingReplacement
	if p == nil || p.ID != enrollmentID || p.Purpose != EnrollmentReplacement || p.State != EnrollmentPending {
		return OwnerFactorState{}, Enrollment{}, ErrInvalidEnrollment
	}
	if now.Before(p.CreatedAt) {
		return OwnerFactorState{}, Enrollment{}, ErrInvalidEnrollment
	}
	if !now.Before(p.ExpiresAt) {
		return OwnerFactorState{}, Enrollment{}, ErrEnrollmentExpired
	}
	if err := validateTOTPStepWindow(now, activationStep); err != nil {
		return OwnerFactorState{}, Enrollment{}, err
	}
	if state.Admin.ActiveGeneration == math.MaxInt64 {
		return OwnerFactorState{}, Enrollment{}, ErrStaleGeneration
	}
	nextGen := state.Admin.ActiveGeneration + 1
	if err := validateNewRecoverySet(state.Admin.ID, nextGen, newCodes); err != nil {
		return OwnerFactorState{}, Enrollment{}, err
	}
	if newCodes[0].SetID == state.RecoveryCodes[0].SetID {
		return OwnerFactorState{}, Enrollment{}, ErrInvalidRecoverySet
	}

	next := state.Clone()
	next.Admin.ActiveGeneration = nextGen
	next.Active = &Authenticator{
		AdminID:          state.Admin.ID,
		Generation:       nextGen,
		EncryptedSeed:    bytes.Clone(p.PendingEncryptedSeed),
		LastAcceptedStep: activationStep,
		ActivatedAt:      now,
	}
	next.RecoveryCodes = cloneRecoveryCodes(newCodes)
	next.PendingReplacement = nil

	consumed := p.Clone()
	consumed.State = EnrollmentConsumed
	consumed.PendingEncryptedSeed = nil
	return next, consumed, nil
}

func cloneRecoveryCodes(codes []RecoveryCode) []RecoveryCode {
	out := make([]RecoveryCode, len(codes))
	for i, c := range codes {
		out[i] = c.Clone()
	}
	return out
}

func cloneTimePtr(t *time.Time) *time.Time {
	if t == nil {
		return nil
	}
	v := *t
	return &v
}
