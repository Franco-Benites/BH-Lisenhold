package domain

import (
	"bytes"
	"errors"
	"math"
	"strings"
	"time"
)

var (
	// ErrInvalidAdministrator indicates malformed owner account state.
	ErrInvalidAdministrator = errors.New("invalid administrator account")
	// ErrSingletonViolation indicates zero or multiple owners, or a disabled singleton key.
	ErrSingletonViolation = errors.New("installation requires exactly one administrator")
	// ErrInvalidUnitAccount indicates malformed unit account identity or version state.
	ErrInvalidUnitAccount = errors.New("invalid unit account")
	// ErrImmutableUnitAccount indicates an attempt to alter unit identity or violate version progression.
	ErrImmutableUnitAccount = errors.New("unit account identity is immutable")
	// ErrInvalidCredential indicates a malformed or mismatched current unit credential.
	ErrInvalidCredential = errors.New("invalid unit credential")
	// ErrCredentialExists indicates a first assignment attempted on an already assigned unit account.
	ErrCredentialExists = errors.New("unit account already has a credential")
	// ErrCredentialAbsent indicates a positive version or replacement attempted without a current credential.
	ErrCredentialAbsent = errors.New("unit account has no assigned credential")
	// ErrIncompleteReplace indicates an invalid credential replacement transition.
	ErrIncompleteReplace = errors.New("incomplete unit credential replacement")
	// ErrInvalidRetiredSet indicates an inconsistent, duplicated or incomplete retired verifier set.
	ErrInvalidRetiredSet = errors.New("invalid retired unit verifier set")
)

// AdministratorAccount models the installation's single owner account.
// Only a non-recoverable PasswordVerifier is retained; there is intentionally
// no encrypted password field, ordinary registration or password reset path.
type AdministratorAccount struct {
	ID               AdministratorID
	SingletonKey     bool
	Email            string
	PasswordVerifier string
	ActiveGeneration int64
	ActivatedAt      time.Time
}

// UnitCredential stores the active credential for a rental unit account.
// Only the current assignment holds an opaque encrypted envelope so the
// administrator can retrieve it under FR-011.
type UnitCredential struct {
	AccountID         AccountID
	Version           int
	PasswordVerifier  string
	EncryptedPassword []byte
	AssignedAt        time.Time
}

// RetiredUnitVerifier retains a past unit verifier indefinitely for reuse
// checks only. It intentionally omits any recoverable password representation.
type RetiredUnitVerifier struct {
	AccountID        AccountID
	Version          int
	PasswordVerifier string
}

// Clone returns a copy of the credential with an independent ciphertext slice.
func (c UnitCredential) Clone() UnitCredential {
	c.EncryptedPassword = bytes.Clone(c.EncryptedPassword)
	return c
}

// Validate checks structural and temporal invariants for an administrator account.
func (a AdministratorAccount) Validate(now time.Time) error {
	if now.IsZero() {
		return ErrInvalidAdministrator
	}
	if !a.SingletonKey {
		return ErrSingletonViolation
	}
	if a.ID == "" || !hasNonWhitespace(a.Email) || !hasNonWhitespace(a.PasswordVerifier) {
		return ErrInvalidAdministrator
	}
	if a.ActiveGeneration <= 0 || a.ActivatedAt.IsZero() || a.ActivatedAt.After(now) {
		return ErrInvalidAdministrator
	}
	return nil
}

// ValidateAdministratorSingleton enforces that an installation has exactly one
// valid administrator account with an active singleton key. Cross-transaction
// uniqueness is additionally enforced by the database constraint from T015.
func ValidateAdministratorSingleton(accounts []AdministratorAccount, now time.Time) (AdministratorAccount, error) {
	if len(accounts) != 1 {
		return AdministratorAccount{}, ErrSingletonViolation
	}
	if err := accounts[0].Validate(now); err != nil {
		return AdministratorAccount{}, err
	}
	return accounts[0], nil
}

// ValidateInitialUnitAccount checks that a newly provisioned unit account starts
// at version zero (no credential) or version one (matching first credential).
func ValidateInitialUnitAccount(account UnitAccount, current *UnitCredential, now time.Time) error {
	if account.CredentialVersion > 1 {
		return ErrInvalidUnitAccount
	}
	return ValidateUnitAccountState(account, current, nil, now)
}

// ValidateUnitAccountState checks version agreement between a unit account, its
// optional current credential, and its complete retired verifier set.
// Global unit_id and username uniqueness require storage enforcement (T016).
func ValidateUnitAccountState(account UnitAccount, current *UnitCredential, retired []RetiredUnitVerifier, now time.Time) error {
	if now.IsZero() || !validUnitAccountIdentity(account) {
		return ErrInvalidUnitAccount
	}
	if account.CredentialVersion == 0 {
		if current != nil {
			return ErrInvalidCredential
		}
		if len(retired) != 0 {
			return ErrInvalidRetiredSet
		}
		return nil
	}
	if current == nil {
		return ErrCredentialAbsent
	}
	if err := current.validateFor(account, now); err != nil {
		return err
	}
	return validateRetiredVerifiers(account, *current, retired)
}

// ValidateTransitionTo enforces immutable unit identity and monotonic
// single-step credential version increments (matching T016 triggers).
func (a UnitAccount) ValidateTransitionTo(next UnitAccount) error {
	if next.ID != a.ID || next.UnitID != a.UnitID || next.Username != a.Username {
		return ErrImmutableUnitAccount
	}
	if next.CredentialVersion < a.CredentialVersion || next.CredentialVersion-a.CredentialVersion > 1 {
		return ErrImmutableUnitAccount
	}
	return nil
}

// AssignFirstCredential transitions an unassigned unit account (version zero)
// to version one without mutating the receiver or aliasing caller buffers.
func (a UnitAccount) AssignFirstCredential(cred UnitCredential, now time.Time) (UnitAccount, UnitCredential, error) {
	if now.IsZero() || !validUnitAccountIdentity(a) {
		return UnitAccount{}, UnitCredential{}, ErrInvalidUnitAccount
	}
	if a.CredentialVersion != 0 {
		return UnitAccount{}, UnitCredential{}, ErrCredentialExists
	}
	next := a
	next.CredentialVersion = 1
	if err := cred.validateFor(next, now); err != nil {
		return UnitAccount{}, UnitCredential{}, err
	}
	return next, cred.Clone(), nil
}

// ReplaceCredential validates a single-step unit credential replacement and
// produces the retired outgoing verifier (without ciphertext) while leaving
// the receiver untouched on rejection. Cryptographic reuse checks against the
// full password history remain with later application and security tasks.
func (a UnitAccount) ReplaceCredential(current, next UnitCredential, now time.Time) (UnitAccount, UnitCredential, RetiredUnitVerifier, error) {
	if now.IsZero() || !validUnitAccountIdentity(a) {
		return UnitAccount{}, UnitCredential{}, RetiredUnitVerifier{}, ErrInvalidUnitAccount
	}
	if a.CredentialVersion == 0 {
		return UnitAccount{}, UnitCredential{}, RetiredUnitVerifier{}, ErrCredentialAbsent
	}
	if err := current.validateFor(a, now); err != nil {
		return UnitAccount{}, UnitCredential{}, RetiredUnitVerifier{}, err
	}
	if next.AccountID != a.ID {
		return UnitAccount{}, UnitCredential{}, RetiredUnitVerifier{}, ErrInvalidCredential
	}
	if a.CredentialVersion == math.MaxInt || next.Version != a.CredentialVersion+1 {
		return UnitAccount{}, UnitCredential{}, RetiredUnitVerifier{}, ErrIncompleteReplace
	}
	updated := a
	updated.CredentialVersion = next.Version
	if err := next.validateFor(updated, now); err != nil {
		return UnitAccount{}, UnitCredential{}, RetiredUnitVerifier{}, err
	}
	if next.PasswordVerifier == current.PasswordVerifier ||
		bytes.Equal(next.EncryptedPassword, current.EncryptedPassword) ||
		!next.AssignedAt.After(current.AssignedAt) {
		return UnitAccount{}, UnitCredential{}, RetiredUnitVerifier{}, ErrIncompleteReplace
	}
	retired := RetiredUnitVerifier{
		AccountID:        a.ID,
		Version:          current.Version,
		PasswordVerifier: current.PasswordVerifier,
	}
	return updated, next.Clone(), retired, nil
}

func (c UnitCredential) validateFor(account UnitAccount, now time.Time) error {
	if c.AccountID != account.ID || c.Version <= 0 || c.Version != account.CredentialVersion {
		return ErrInvalidCredential
	}
	if !hasNonWhitespace(c.PasswordVerifier) || len(c.EncryptedPassword) == 0 {
		return ErrInvalidCredential
	}
	if c.AssignedAt.IsZero() || c.AssignedAt.After(now) {
		return ErrInvalidCredential
	}
	return nil
}

func validateRetiredVerifiers(account UnitAccount, current UnitCredential, retired []RetiredUnitVerifier) error {
	if len(retired) != account.CredentialVersion-1 {
		return ErrInvalidRetiredSet
	}
	seen := make(map[int]struct{}, len(retired))
	for _, r := range retired {
		if r.AccountID != account.ID || r.Version <= 0 || r.Version >= account.CredentialVersion {
			return ErrInvalidRetiredSet
		}
		if !hasNonWhitespace(r.PasswordVerifier) || r.PasswordVerifier == current.PasswordVerifier {
			return ErrInvalidRetiredSet
		}
		if _, dup := seen[r.Version]; dup {
			return ErrInvalidRetiredSet
		}
		seen[r.Version] = struct{}{}
	}
	return nil
}

func validUnitAccountIdentity(account UnitAccount) bool {
	return account.ID != "" &&
		account.UnitID != "" &&
		hasNonWhitespace(account.Username) &&
		account.CredentialVersion >= 0
}

// hasNonWhitespace uses Go's Unicode whitespace classification via TrimSpace,
// matching the pg_catalog.pg_c_utf8 non-whitespace constraint in T016.
func hasNonWhitespace(s string) bool {
	return strings.TrimSpace(s) != ""
}
