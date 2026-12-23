//go:build integration

package postgres

import (
	"context"
	"errors"
	"github.com/Franco-Benites/BH-Lisenhold/backend/internal/identity/application"
	"github.com/Franco-Benites/BH-Lisenhold/backend/internal/identity/domain"
	"testing"
	"time"
)

type handoverHash struct{}

type unavailableHandoverHash struct{ handoverHash }

func (unavailableHandoverHash) Verify(context.Context, []byte, application.PasswordVerifier) (bool, error) {
	return false, application.ErrIdentityUnavailable
}

func (handoverHash) Verify(_ context.Context, p []byte, v application.PasswordVerifier) (bool, error) {
	return string(v) == "hash:"+string(p) || (string(p) == "A" && string(v) == "verifier-101-v1"), nil
}
func (handoverHash) Hash(_ context.Context, p []byte) (application.PasswordVerifier, error) {
	return []byte("hash:" + string(p)), nil
}

type handoverCipher struct{}

func (handoverCipher) Encrypt(_ context.Context, _ domain.AccountID, _ int, p []byte) (application.EncryptedUnitPassword, error) {
	return []byte("sealed:" + string(p)), nil
}
func (handoverCipher) Decrypt(context.Context, domain.AccountID, int, application.EncryptedUnitPassword) ([]byte, error) {
	return nil, nil
}
func TestHandoverClosesAndRejectsReuse(t *testing.T) {
	start := time.Date(2026, 12, 16, 9, 0, 0, 0, time.UTC)
	ctx, db, repo, clock := sessionFixture(t, start)
	seedSessionUnitsAndOwner(t, ctx, db, start)
	admin, err := repo.CreateAdministratorSession(ctx, CreateAdminSessionRequest{SessionID: domain.SessionID(syntheticUUID(t)), TokenDigest: mustTokenDigest(t, "handover-admin"), CSRFBinding: syntheticDigest("handover-csrf"), AdminID: testOwnerID, ExpectedGeneration: 1})
	mustNoErr(t, err)
	for _, unit := range []struct {
		account domain.AccountID
		label   string
	}{{sessionTestAccount101, "a"}, {sessionTestAccount101, "b"}, {sessionTestAccount102, "c"}} {
		_, err = repo.SignInUnit(ctx, UnitSignInRequest{SessionID: domain.SessionID(syntheticUUID(t)), TokenDigest: mustTokenDigest(t, "session-"+unit.label), CSRFBinding: syntheticDigest("csrf-" + unit.label), AccountID: unit.account, ExpectedCredentialVersion: 1, DeviceLinkID: domain.DeviceLinkID(syntheticUUID(t)), ClientHandleDigest: mustHandleDigest(t, "handle-"+unit.label), DeviceLabel: unit.label, IssuedAt: start})
		mustNoErr(t, err)
	}
	clock.Advance(time.Second)
	svc := application.CredentialService{Store: CredentialStore{Pool: db.Pool, Clock: clock.Now}, Passwords: handoverHash{}, Cipher: handoverCipher{}, Clock: clock.Now, Random: application.CryptoRandom}
	cmd := application.CredentialCommand{Actor: domain.AdministratorPrincipal{AdministratorID: testOwnerID, SessionID: admin.ID}, UnitID: sessionTestUnit101, ExpectedVersion: 1, NewPassword: []byte("B"), StayID: sessionTestStay101A, ConfirmEnd: true, MoveOutDate: "2026-12-12"}
	if err := svc.Change(ctx, cmd); err != nil {
		t.Fatal(err)
	}
	for _, item := range []struct {
		label   string
		revoked bool
	}{{"a", true}, {"b", true}, {"c", false}} {
		_, err = repo.ResolveSessionByTokenDigest(ctx, mustTokenDigest(t, "session-"+item.label))
		if item.revoked && !errors.Is(err, domain.ErrSessionRevoked) {
			t.Fatalf("session %s: %v", item.label, err)
		}
		if !item.revoked && err != nil {
			t.Fatalf("peer session: %v", err)
		}
	}
	var unlinked int
	if err = db.Pool.QueryRow(ctx, `SELECT count(*) FROM device_links WHERE account_id=$1 AND unlinked_at IS NOT NULL`, sessionTestAccount101).Scan(&unlinked); err != nil || unlinked != 2 {
		t.Fatalf("unlinked=%d error=%v", unlinked, err)
	}
	var version int
	var active int
	var retired int
	err = db.Pool.QueryRow(ctx, `SELECT credential_version,(SELECT count(*) FROM stays WHERE account_id=$1 AND closed_at IS NULL),(SELECT count(*) FROM retired_unit_verifiers WHERE account_id=$1) FROM unit_accounts WHERE account_id=$1`, sessionTestAccount101).Scan(&version, &active, &retired)
	if err != nil || version != 2 || active != 0 || retired != 1 {
		t.Fatalf("version=%d active=%d retired=%d err=%v", version, active, retired, err)
	}
	cmd.ExpectedVersion = 2
	cmd.StayID = ""
	cmd.ConfirmEnd = false
	cmd.MoveOutDate = ""
	cmd.NewPassword = []byte("B")
	if err = svc.Change(ctx, cmd); !errors.Is(err, application.ErrPasswordUnchanged) {
		t.Fatalf("unchanged: %v", err)
	}
	cmd.NewPassword = []byte("A")
	if err = svc.Change(ctx, cmd); !errors.Is(err, application.ErrPasswordReused) {
		t.Fatalf("retired reuse: %v", err)
	}
	cmd.NewPassword = []byte("C")
	cmd.OccupantName = "Sam"
	cmd.MoveInDate = "2026-12-12"
	clock.Advance(time.Second)
	if err = svc.Change(ctx, cmd); err != nil {
		t.Fatal(err)
	}
	var name string
	err = db.Pool.QueryRow(ctx, `SELECT occupant_name FROM stays WHERE account_id=$1 AND closed_at IS NULL`, sessionTestAccount101).Scan(&name)
	if err != nil || name != "Sam" {
		t.Fatalf("name=%q err=%v", name, err)
	}
}

func TestConcurrentClosureOnlyOneCommits(t *testing.T) {
	start := time.Date(2026, 12, 16, 9, 0, 0, 0, time.UTC)
	ctx, db, repo, clock := sessionFixture(t, start)
	seedSessionUnitsAndOwner(t, ctx, db, start)
	admin, err := repo.CreateAdministratorSession(ctx, CreateAdminSessionRequest{SessionID: domain.SessionID(syntheticUUID(t)), TokenDigest: mustTokenDigest(t, "race-owner"), CSRFBinding: syntheticDigest("race-csrf"), AdminID: testOwnerID, ExpectedGeneration: 1})
	mustNoErr(t, err)
	clock.Advance(time.Second)
	svc := application.CredentialService{Store: CredentialStore{Pool: db.Pool, Clock: clock.Now}, Passwords: handoverHash{}, Cipher: handoverCipher{}, Clock: clock.Now, Random: application.CryptoRandom}
	cmd := application.CredentialCommand{Actor: domain.AdministratorPrincipal{AdministratorID: testOwnerID, SessionID: admin.ID}, UnitID: sessionTestUnit101, ExpectedVersion: 1, NewPassword: []byte("B"), StayID: sessionTestStay101A, ConfirmEnd: true}
	results := make(chan error, 2)
	for i := 0; i < 2; i++ {
		go func() { results <- svc.Change(ctx, cmd) }()
	}
	a, b := <-results, <-results
	if !((a == nil && errors.Is(b, application.ErrStaleCredential)) || (b == nil && errors.Is(a, application.ErrStaleCredential))) {
		t.Fatalf("results: %v %v", a, b)
	}
	var version, closed int
	err = db.Pool.QueryRow(ctx, `SELECT credential_version,(SELECT count(*) FROM stays WHERE account_id=$1 AND closed_at IS NOT NULL) FROM unit_accounts WHERE account_id=$1`, sessionTestAccount101).Scan(&version, &closed)
	if err != nil || version != 2 || closed != 1 {
		t.Fatalf("version=%d closed=%d err=%v", version, closed, err)
	}
}

func TestRejectedHandoverPreservesPersistedState(t *testing.T) {
	start := time.Date(2026, 12, 16, 9, 0, 0, 0, time.UTC)
	ctx, db, repo, clock := sessionFixture(t, start)
	seedSessionUnitsAndOwner(t, ctx, db, start)
	admin, err := repo.CreateAdministratorSession(ctx, CreateAdminSessionRequest{SessionID: domain.SessionID(syntheticUUID(t)), TokenDigest: mustTokenDigest(t, "rejected-owner"), CSRFBinding: syntheticDigest("rejected-csrf"), AdminID: testOwnerID, ExpectedGeneration: 1})
	mustNoErr(t, err)
	_, err = repo.SignInUnit(ctx, UnitSignInRequest{SessionID: domain.SessionID(syntheticUUID(t)), TokenDigest: mustTokenDigest(t, "rejected-session"), CSRFBinding: syntheticDigest("rejected-unit-csrf"), AccountID: sessionTestAccount101, ExpectedCredentialVersion: 1, DeviceLinkID: domain.DeviceLinkID(syntheticUUID(t)), ClientHandleDigest: mustHandleDigest(t, "rejected-handle"), DeviceLabel: "device", IssuedAt: start})
	mustNoErr(t, err)
	clock.Advance(time.Second)
	service := application.CredentialService{Store: CredentialStore{Pool: db.Pool, Clock: clock.Now}, Passwords: handoverHash{}, Cipher: handoverCipher{}, Clock: clock.Now, Random: application.CryptoRandom}
	command := application.CredentialCommand{Actor: domain.AdministratorPrincipal{AdministratorID: testOwnerID, SessionID: admin.ID}, UnitID: sessionTestUnit101, ExpectedVersion: 1, NewPassword: []byte("B"), StayID: sessionTestStay101A, ConfirmEnd: true}
	for _, tc := range []struct {
		name   string
		change func(*application.CredentialService, *application.CredentialCommand)
		want   error
	}{
		{"stale version", func(_ *application.CredentialService, c *application.CredentialCommand) { c.ExpectedVersion = 0 }, application.ErrStaleCredential},
		{"missing stay selection", func(_ *application.CredentialService, c *application.CredentialCommand) { c.StayID = "" }, application.ErrClosureRequired},
		{"stale stay", func(_ *application.CredentialService, c *application.CredentialCommand) { c.StayID = domain.StayID(syntheticUUID(t)) }, application.ErrStaleStay},
		{"missing explicit confirmation", func(_ *application.CredentialService, c *application.CredentialCommand) { c.ConfirmEnd = false }, domain.ErrClosureConfirmation},
		{"successor fields cannot be combined with closure", func(_ *application.CredentialService, c *application.CredentialCommand) { c.OccupantName = "Sam" }, application.ErrClosureRequired},
		{"departure before arrival", func(_ *application.CredentialService, c *application.CredentialCommand) { c.MoveOutDate = "2026-11-30" }, domain.ErrInvalidStayDate},
		{"unavailable password work", func(s *application.CredentialService, _ *application.CredentialCommand) {
			s.Passwords = unavailableHandoverHash{}
		}, application.ErrIdentityUnavailable},
	} {
		t.Run(tc.name, func(t *testing.T) {
			s, c := service, command
			tc.change(&s, &c)
			if err := s.Change(ctx, c); !errors.Is(err, tc.want) {
				t.Fatalf("got %v, want %v", err, tc.want)
			}
			var version, active, retired, unlinked int
			err := db.Pool.QueryRow(ctx, `SELECT credential_version,(SELECT count(*) FROM stays WHERE account_id=$1 AND closed_at IS NULL),(SELECT count(*) FROM retired_unit_verifiers WHERE account_id=$1),(SELECT count(*) FROM device_links WHERE account_id=$1 AND unlinked_at IS NOT NULL) FROM unit_accounts WHERE account_id=$1`, sessionTestAccount101).Scan(&version, &active, &retired, &unlinked)
			if err != nil || version != 1 || active != 1 || retired != 0 || unlinked != 0 {
				t.Fatalf("version=%d active=%d retired=%d unlinked=%d err=%v", version, active, retired, unlinked, err)
			}
			if _, err := repo.ResolveSessionByTokenDigest(ctx, mustTokenDigest(t, "rejected-session")); err != nil {
				t.Fatalf("session changed: %v", err)
			}
		})
	}
}

func TestConcurrentMoveInsOnlyOneCommits(t *testing.T) {
	start := time.Date(2026, 12, 16, 9, 0, 0, 0, time.UTC)
	ctx, db, repo, clock := sessionFixture(t, start)
	seedSessionUnitsAndOwner(t, ctx, db, start)
	admin, err := repo.CreateAdministratorSession(ctx, CreateAdminSessionRequest{SessionID: domain.SessionID(syntheticUUID(t)), TokenDigest: mustTokenDigest(t, "move-in-owner"), CSRFBinding: syntheticDigest("move-in-csrf"), AdminID: testOwnerID, ExpectedGeneration: 1})
	mustNoErr(t, err)
	clock.Advance(time.Second)
	service := application.CredentialService{Store: CredentialStore{Pool: db.Pool, Clock: clock.Now}, Passwords: handoverHash{}, Cipher: handoverCipher{}, Clock: clock.Now, Random: application.CryptoRandom}
	command := application.CredentialCommand{Actor: domain.AdministratorPrincipal{AdministratorID: testOwnerID, SessionID: admin.ID}, UnitID: sessionTestUnit101, ExpectedVersion: 1, NewPassword: []byte("B"), StayID: sessionTestStay101A, ConfirmEnd: true}
	mustNoErr(t, service.Change(ctx, command))
	clock.Advance(time.Second)
	command.ExpectedVersion, command.StayID, command.ConfirmEnd = 2, "", false
	command.NewPassword, command.OccupantName = []byte("C"), "Sam"
	results := make(chan error, 2)
	for i := 0; i < 2; i++ {
		go func() { results <- service.Change(ctx, command) }()
	}
	a, b := <-results, <-results
	if !((a == nil && errors.Is(b, application.ErrStaleCredential)) || (b == nil && errors.Is(a, application.ErrStaleCredential))) {
		t.Fatalf("results: %v %v", a, b)
	}
	var version, active, retired int
	err = db.Pool.QueryRow(ctx, `SELECT credential_version,(SELECT count(*) FROM stays WHERE account_id=$1 AND closed_at IS NULL),(SELECT count(*) FROM retired_unit_verifiers WHERE account_id=$1) FROM unit_accounts WHERE account_id=$1`, sessionTestAccount101).Scan(&version, &active, &retired)
	if err != nil || version != 3 || active != 1 || retired != 2 {
		t.Fatalf("version=%d active=%d retired=%d err=%v", version, active, retired, err)
	}
}
