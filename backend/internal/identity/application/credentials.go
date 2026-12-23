package application

import (
	"context"
	"errors"
	"time"

	"github.com/Franco-Benites/BH-Lisenhold/backend/internal/identity/domain"
)

var (
	ErrUnitNotFound      = errors.New("unit not found")
	ErrStaleCredential   = errors.New("stale credential")
	ErrStaleStay         = errors.New("stale stay")
	ErrClosureRequired   = errors.New("closure required")
	ErrPasswordRequired  = errors.New("password required")
	ErrPasswordUnchanged = errors.New("password unchanged")
	ErrPasswordReused    = errors.New("password reused")
)

type CredentialSnapshot struct {
	Account domain.UnitAccount
	Stays   []domain.Stay
	Current PasswordVerifier
	Retired []PasswordVerifier
}
type CredentialCommand struct {
	Actor           domain.AdministratorPrincipal
	UnitID          domain.UnitID
	ExpectedVersion int
	NewPassword     []byte
	StayID          domain.StayID
	ConfirmEnd      bool
	OccupantName    string
	MoveInDate      string
	MoveOutDate     string
}
type CredentialChange struct {
	Command            CredentialCommand
	AccountID          domain.AccountID
	NewVerifier        PasswordVerifier
	Ciphertext         EncryptedUnitPassword
	NewStayID          domain.StayID
	OccupantName, Date string
	At                 time.Time
}
type CredentialStore interface {
	LoadCredentials(context.Context, domain.UnitID) (CredentialSnapshot, error)
	CommitCredentials(context.Context, CredentialChange) error
}
type CredentialService struct {
	Store     CredentialStore
	Passwords PasswordCredentials
	Cipher    UnitPasswordCipher
	Clock     Clock
	Random    RandomBytes
}

// Change performs password work before the store locks and revalidates the actor,
// account version and stay. A store commit must atomically apply all effects.
func (s CredentialService) Change(ctx context.Context, c CredentialCommand) error {
	if s.Store == nil || s.Passwords == nil || s.Cipher == nil || s.Clock == nil || s.Random == nil {
		return ErrIdentityUnavailable
	}
	if c.Actor.AdministratorID == "" || c.Actor.SessionID == "" {
		return ErrSessionRequired
	}
	if len(c.NewPassword) == 0 {
		return ErrPasswordRequired
	}
	snap, err := s.Store.LoadCredentials(ctx, c.UnitID)
	if err != nil {
		return err
	}
	if snap.Account.UnitID != c.UnitID || snap.Account.ID == "" {
		return ErrIdentityUnavailable
	}
	if snap.Account.CredentialVersion != c.ExpectedVersion {
		return ErrStaleCredential
	}
	if len(snap.Retired) != c.ExpectedVersion-1 && c.ExpectedVersion != 0 {
		return ErrIdentityUnavailable
	}
	if (c.ExpectedVersion == 0 && (len(snap.Current) != 0 || len(snap.Retired) != 0)) || (c.ExpectedVersion > 0 && len(snap.Current) == 0) {
		return ErrIdentityUnavailable
	}
	now := s.Clock().UTC()
	today := now.In(time.FixedZone("Lima", -5*60*60)).Format(time.DateOnly)
	var active *domain.Stay
	last := ""
	for i := range snap.Stays {
		stay := &snap.Stays[i]
		if stay.ClosedAt == nil {
			if active != nil {
				return ErrIdentityUnavailable
			}
			active = stay
		} else if stay.MoveOutDate > last {
			last = stay.MoveOutDate
		}
	}
	var name, date string
	if active != nil {
		if c.StayID == "" {
			return ErrClosureRequired
		}
		if active.ID != c.StayID {
			return ErrStaleStay
		}
		if c.OccupantName != "" || c.MoveInDate != "" {
			return ErrClosureRequired
		}
		date, err = domain.DepartureProposal(c.ConfirmEnd, c.MoveOutDate, active.MoveInDate, today)
	} else {
		if c.StayID != "" {
			return ErrStaleStay
		}
		if c.ConfirmEnd || c.MoveOutDate != "" {
			return ErrClosureRequired
		}
		name, date, err = domain.ArrivalProposal(c.OccupantName, c.MoveInDate, last, today)
	}
	if err != nil {
		return err
	}
	if len(snap.Current) > 0 {
		match, e := s.Passwords.Verify(ctx, c.NewPassword, snap.Current)
		if e != nil {
			return ErrIdentityUnavailable
		}
		if match {
			return ErrPasswordUnchanged
		}
	}
	for _, v := range snap.Retired {
		if len(v) == 0 {
			return ErrIdentityUnavailable
		}
		match, e := s.Passwords.Verify(ctx, c.NewPassword, v)
		if e != nil {
			return ErrIdentityUnavailable
		}
		if match {
			return ErrPasswordReused
		}
	}
	verifier, err := s.Passwords.Hash(ctx, c.NewPassword)
	if err != nil {
		return ErrIdentityUnavailable
	}
	defer clear(verifier)
	ciphertext, err := s.Cipher.Encrypt(ctx, snap.Account.ID, c.ExpectedVersion+1, c.NewPassword)
	if err != nil {
		return ErrIdentityUnavailable
	}
	defer clear(ciphertext)
	var id domain.StayID
	if name != "" {
		raw, e := setupUUID(s.Random)
		if e != nil {
			return ErrIdentityUnavailable
		}
		id = domain.StayID(raw)
	}
	c.NewPassword = nil
	return s.Store.CommitCredentials(ctx, CredentialChange{Command: c, AccountID: snap.Account.ID, NewVerifier: verifier, Ciphertext: ciphertext, NewStayID: id, OccupantName: name, Date: date, At: now})
}
