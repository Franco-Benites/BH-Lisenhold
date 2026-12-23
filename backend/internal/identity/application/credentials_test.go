package application

import (
	"context"
	"errors"
	"github.com/Franco-Benites/BH-Lisenhold/backend/internal/identity/domain"
	"reflect"
	"testing"
	"time"
)

type handoverStoreFake struct {
	state   CredentialSnapshot
	commits int
}

func (f *handoverStoreFake) LoadCredentials(context.Context, domain.UnitID) (CredentialSnapshot, error) {
	return f.state, nil
}
func (f *handoverStoreFake) CommitCredentials(context.Context, CredentialChange) error {
	f.commits++
	return nil
}

type handoverPasswordsFake struct{}

func (handoverPasswordsFake) Verify(_ context.Context, p []byte, v PasswordVerifier) (bool, error) {
	return string(p) == string(v), nil
}
func (handoverPasswordsFake) Hash(_ context.Context, p []byte) (PasswordVerifier, error) {
	return append([]byte(nil), p...), nil
}

type handoverHashFailure struct{}

func (handoverHashFailure) Verify(context.Context, []byte, PasswordVerifier) (bool, error) {
	return false, nil
}
func (handoverHashFailure) Hash(context.Context, []byte) (PasswordVerifier, error) {
	return nil, errors.New("synthetic hash failure")
}

type handoverCipherFake struct{}

func (handoverCipherFake) Encrypt(_ context.Context, _ domain.AccountID, _ int, p []byte) (EncryptedUnitPassword, error) {
	return append([]byte("sealed:"), p...), nil
}
func (handoverCipherFake) Decrypt(context.Context, domain.AccountID, int, EncryptedUnitPassword) ([]byte, error) {
	return nil, nil
}
func TestCredentialReuseNeverCommits(t *testing.T) {
	f := &handoverStoreFake{state: CredentialSnapshot{Account: domain.UnitAccount{ID: "a", UnitID: "u", Username: "U", CredentialVersion: 2}, Current: []byte("B"), Retired: []PasswordVerifier{[]byte("A")}}}
	s := CredentialService{Store: f, Passwords: handoverPasswordsFake{}, Cipher: handoverCipherFake{}, Clock: func() time.Time { return time.Date(2026, 12, 16, 12, 0, 0, 0, time.UTC) }, Random: CryptoRandom}
	err := s.Change(context.Background(), CredentialCommand{Actor: domain.AdministratorPrincipal{AdministratorID: "admin", SessionID: "session"}, UnitID: "u", ExpectedVersion: 2, NewPassword: []byte("A")})
	if !errors.Is(err, ErrPasswordReused) || f.commits != 0 {
		t.Fatalf("got %v commits=%d", err, f.commits)
	}
}

func TestCredentialReuseAndFirstAssignmentStayScopedToOneUnit(t *testing.T) {
	now := func() time.Time { return time.Date(2026, 12, 16, 12, 0, 0, 0, time.UTC) }
	actor := domain.AdministratorPrincipal{AdministratorID: "admin", SessionID: "session"}
	for _, tc := range []struct {
		name        string
		unit        domain.UnitID
		version     int
		current     PasswordVerifier
		retired     []PasswordVerifier
		password    string
		wantErr     error
		wantCommits int
	}{
		{name: "same unit current password is unchanged", unit: "unit-101", version: 2, current: []byte("B"), retired: []PasswordVerifier{[]byte("A")}, password: "B", wantErr: ErrPasswordUnchanged},
		{name: "same unit retired password is rejected", unit: "unit-101", version: 2, current: []byte("B"), retired: []PasswordVerifier{[]byte("A")}, password: "A", wantErr: ErrPasswordReused},
		{name: "other unit may use that retired password", unit: "unit-102", version: 1, current: []byte("D"), password: "A", wantCommits: 1},
	} {
		t.Run(tc.name, func(t *testing.T) {
			store := &handoverStoreFake{state: CredentialSnapshot{
				Account: domain.UnitAccount{ID: domain.AccountID("account-" + string(tc.unit)), UnitID: tc.unit, Username: "PROP001-DEP" + string(tc.unit[len(tc.unit)-3:]), CredentialVersion: tc.version},
				Current: tc.current, Retired: tc.retired,
			}}
			service := CredentialService{Store: store, Passwords: handoverPasswordsFake{}, Cipher: handoverCipherFake{}, Clock: now, Random: CryptoRandom}
			err := service.Change(context.Background(), CredentialCommand{Actor: actor, UnitID: tc.unit, ExpectedVersion: tc.version, NewPassword: []byte(tc.password)})
			if !errors.Is(err, tc.wantErr) || store.commits != tc.wantCommits {
				t.Fatalf("error=%v commits=%d, want error=%v commits=%d", err, store.commits, tc.wantErr, tc.wantCommits)
			}
			if store.state.Account.UnitID != tc.unit || store.state.Account.CredentialVersion != tc.version {
				t.Fatalf("failed/successful command changed registered identity: %+v", store.state.Account)
			}
		})
	}
}

func TestInvalidStayDatesNeverCommitOrChangeCredentials(t *testing.T) {
	now := time.Date(2026, 12, 16, 12, 0, 0, 0, time.UTC)
	actor := domain.AdministratorPrincipal{AdministratorID: "admin", SessionID: "session"}
	account101 := domain.UnitAccount{ID: "account-101", UnitID: "unit-101", Username: "PROP001-DEP101", CredentialVersion: 1}
	account102 := domain.UnitAccount{ID: "account-102", UnitID: "unit-102", Username: "PROP001-DEP102", CredentialVersion: 2}
	closedAt := now.Add(-time.Hour)
	for _, tc := range []struct {
		name     string
		snapshot CredentialSnapshot
		command  CredentialCommand
	}{
		{
			name: "departure before current stay leaves account 101 unchanged",
			snapshot: CredentialSnapshot{
				Account: account101, Current: []byte("A"),
				Stays: []domain.Stay{{ID: "stay-101", AccountID: account101.ID, StartVersion: 1, OccupantName: "Alex", MoveInDate: "2026-12-01", StartedAt: now.Add(-24 * time.Hour)}},
			},
			command: CredentialCommand{Actor: actor, UnitID: account101.UnitID, ExpectedVersion: 1, NewPassword: []byte("B"), StayID: "stay-101", ConfirmEnd: true, MoveOutDate: "2026-11-30"},
		},
		{
			name: "arrival before last departure leaves account 102 unchanged",
			snapshot: CredentialSnapshot{
				Account: account102, Current: []byte("B"), Retired: []PasswordVerifier{[]byte("A")},
				Stays: []domain.Stay{{ID: "stay-102-old", AccountID: account102.ID, StartVersion: 1, OccupantName: "Alex", MoveInDate: "2026-12-01", MoveOutDate: "2026-12-12", StartedAt: now.AddDate(0, 0, -15), ClosedAt: &closedAt}},
			},
			command: CredentialCommand{Actor: actor, UnitID: account102.UnitID, ExpectedVersion: 2, NewPassword: []byte("C"), OccupantName: "Sam", MoveInDate: "2026-12-11"},
		},
	} {
		t.Run(tc.name, func(t *testing.T) {
			store := &handoverStoreFake{state: tc.snapshot}
			before := store.state
			service := CredentialService{Store: store, Passwords: handoverPasswordsFake{}, Cipher: handoverCipherFake{}, Clock: func() time.Time { return now }, Random: CryptoRandom}
			err := service.Change(context.Background(), tc.command)
			if !errors.Is(err, domain.ErrInvalidStayDate) || store.commits != 0 {
				t.Fatalf("error=%v commits=%d, want invalid stay date and zero commits", err, store.commits)
			}
			if !reflect.DeepEqual(store.state, before) {
				t.Fatalf("invalid stay date changed credential snapshot: before=%+v after=%+v", before, store.state)
			}
		})
	}
}

func TestFailedFirstAssignmentPreservesRegisteredUnit(t *testing.T) {
	unit := domain.UnitID("unit-101")
	store := &handoverStoreFake{state: CredentialSnapshot{Account: domain.UnitAccount{ID: "account-101", UnitID: unit, Username: "PROP001-DEP101"}}}
	service := CredentialService{
		Store: store, Passwords: handoverHashFailure{}, Cipher: handoverCipherFake{},
		Clock: func() time.Time { return time.Date(2026, 12, 16, 12, 0, 0, 0, time.UTC) }, Random: CryptoRandom,
	}
	err := service.Change(context.Background(), CredentialCommand{
		Actor:  domain.AdministratorPrincipal{AdministratorID: "admin", SessionID: "session"},
		UnitID: unit, ExpectedVersion: 0, NewPassword: []byte("first synthetic password"),
	})
	if !errors.Is(err, ErrIdentityUnavailable) || store.commits != 0 {
		t.Fatalf("failed first assignment: error=%v commits=%d", err, store.commits)
	}
	if store.state.Account.ID != "account-101" || store.state.Account.Username != "PROP001-DEP101" || store.state.Account.CredentialVersion != 0 {
		t.Fatalf("failed first assignment changed registered account: %+v", store.state.Account)
	}
}
