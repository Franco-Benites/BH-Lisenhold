// Package application owns the boundaries required by identity use cases.
package application

import (
	"context"
	"time"

	"github.com/Franco-Benites/BH-Lisenhold/backend/internal/identity/domain"
)

type Clock func() time.Time

// RandomBytes fills the entire destination from a cryptographic source or fails.
type RandomBytes func(dst []byte) error

// UnitSnapshot contains references from one consistent read, without secrets.
type UnitSnapshot struct {
	Account domain.UnitAccount
	Stays   []domain.Stay
	Links   []domain.DeviceLink
}

// A missing account is a lookup failure, never an empty vacant snapshot.
type UnitReader interface {
	LoadUnit(ctx context.Context, id domain.UnitID) (UnitSnapshot, error)
}

// UnitStore is bound to the caller's transaction. Provisioning joins the
// registry insert and cannot commit or roll back independently.
type UnitStore interface {
	UnitReader
	InsertUnitAccount(ctx context.Context, account domain.UnitAccount) error
}

// The adapter supplies scoped repositories only for the callback's lifetime.
// A callback error aborts the transaction. Only the runner owns the commit.
type TransactionRunner interface {
	WithinTx(ctx context.Context, run func(UnitStore) error) error
}

type SnapshotReader interface {
	WithinSnapshot(ctx context.Context, read func(UnitReader) error) error
}

// A verifier is an encoded, salted hash. Only current unit passwords have
// a separate recoverable representation bound to their account and version.
type PasswordVerifier []byte
type EncryptedUnitPassword []byte

type PasswordCredentials interface {
	Hash(ctx context.Context, password []byte) (PasswordVerifier, error)
	Verify(ctx context.Context, password []byte, verifier PasswordVerifier) (bool, error)
}

type UnitPasswordCipher interface {
	Encrypt(ctx context.Context, account domain.AccountID, version int, password []byte) (EncryptedUnitPassword, error)
	Decrypt(ctx context.Context, account domain.AccountID, version int, ciphertext EncryptedUnitPassword) ([]byte, error)
}

// The server selects the form, which determines the expected widget action.
type SignInForm uint8

const (
	AdministratorSignIn SignInForm = iota + 1
	UnitSignIn
)

// Rejection returns false with no error. Provider failures return an error.
// Internal retries reuse the attempt ID. The submitted token is transient.
type SignInVerifier interface {
	Verify(ctx context.Context, attempt domain.AttemptID, form SignInForm, token string) (bool, error)
}

// Return the matched step so the caller can consume it atomically.
type AuthenticatorVerifier interface {
	MatchStep(ctx context.Context, seed []byte, code string, now time.Time) (step int64, matched bool, err error)
}
