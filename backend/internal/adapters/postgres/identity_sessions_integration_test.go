//go:build integration

package postgres

import (
	"bytes"
	"context"
	"errors"
	"fmt"
	"strings"
	"sync"
	"testing"
	"time"

	"github.com/jackc/pgx/v5"

	"github.com/Franco-Benites/BH-Lisenhold/backend/internal/identity/domain"
)

const (
	sessionTestUnit101    domain.UnitID    = "00000000-0000-4000-8000-000000000101"
	sessionTestUnit102    domain.UnitID    = "00000000-0000-4000-8000-000000000102"
	sessionTestAccount101 domain.AccountID = "00000000-0000-4000-8000-000000000001"
	sessionTestAccount102 domain.AccountID = "00000000-0000-4000-8000-000000000002"
	sessionTestStay101A   domain.StayID    = "00000000-0000-4000-8000-000000000201"
	sessionTestStay101B   domain.StayID    = "00000000-0000-4000-8000-000000000202"
	sessionTestStay102A   domain.StayID    = "00000000-0000-4000-8000-000000000203"
)

type controllableClock struct {
	mu  sync.Mutex
	now time.Time
}

func newControllableClock(start time.Time) *controllableClock {
	return &controllableClock{now: start.UTC()}
}

func (c *controllableClock) Now() time.Time {
	c.mu.Lock()
	defer c.mu.Unlock()
	return c.now
}

func (c *controllableClock) Set(t time.Time) {
	c.mu.Lock()
	defer c.mu.Unlock()
	c.now = t.UTC()
}

func (c *controllableClock) Advance(d time.Duration) {
	c.mu.Lock()
	defer c.mu.Unlock()
	c.now = c.now.Add(d)
}

func sessionFixture(t *testing.T, start time.Time) (context.Context, *IdentityTestDB, *SessionRepository, *controllableClock) {
	t.Helper()
	ctx, cancel := context.WithTimeout(context.Background(), 30*time.Second)
	t.Cleanup(cancel)
	db := openIdentityFixture(t, ctx)
	clk := newControllableClock(start)
	repo, err := NewSessionRepositoryWithClock(db.Pool, clk.Now)
	if err != nil {
		t.Fatal(err)
	}
	return ctx, db, repo, clk
}

func mustTokenDigest(t *testing.T, raw string) []byte {
	t.Helper()
	d, err := SessionTokenDigest([]byte(raw))
	if err != nil {
		t.Fatal(err)
	}
	return d
}

func mustHandleDigest(t *testing.T, raw string) []byte {
	t.Helper()
	d, err := ClientHandleDigest([]byte(raw))
	if err != nil {
		t.Fatal(err)
	}
	return d
}

func seedSessionUnitsAndOwner(t *testing.T, ctx context.Context, db *IdentityTestDB, start time.Time) {
	t.Helper()
	ownerRepo, err := NewFactorRepository(db.Pool)
	if err != nil {
		t.Fatal(err)
	}
	activateSyntheticOwner(t, ctx, ownerRepo, start)

	err = db.WithinTx(ctx, func(tx pgx.Tx) error {
		stmts := []struct {
			sql  string
			args []any
		}{
			{`INSERT INTO rental_units (id) VALUES ($1), ($2)`, []any{string(sessionTestUnit101), string(sessionTestUnit102)}},
			{`INSERT INTO unit_accounts (account_id, unit_id, username, credential_version, created_at)
				VALUES ($3, $1, 'PROP001-DEP101', 1, $5), ($4, $2, 'PROP001-DEP102', 1, $5)`,
				[]any{string(sessionTestUnit101), string(sessionTestUnit102), string(sessionTestAccount101), string(sessionTestAccount102), start}},
			{`INSERT INTO unit_credentials (account_id, version, password_verifier, encrypted_password, assigned_at)
				VALUES ($1, 1, 'verifier-101-v1', 'sealed-101-v1', $3), ($2, 1, 'verifier-102-v1', 'sealed-102-v1', $3)`,
				[]any{string(sessionTestAccount101), string(sessionTestAccount102), start}},
			{`INSERT INTO stays (stay_id, account_id, start_version, occupant_name, move_in_date, started_at)
				VALUES ($3, $1, 1, 'Alex', '2026-12-01', $5), ($4, $2, 1, 'Jordan', '2026-12-01', $5)`,
				[]any{string(sessionTestAccount101), string(sessionTestAccount102), string(sessionTestStay101A), string(sessionTestStay102A), start}},
		}
		for _, s := range stmts {
			if _, err := tx.Exec(ctx, s.sql, s.args...); err != nil {
				return err
			}
		}
		return nil
	})
	if err != nil {
		t.Fatal(err)
	}
}

func closeStayForTestTx(t *testing.T, ctx context.Context, tx pgx.Tx, accountID domain.AccountID, stayID domain.StayID, oldVersion, newVersion int, closedAt time.Time, moveOutDate string) {
	t.Helper()
	stmts := []struct {
		sql  string
		args []any
	}{
		{`INSERT INTO retired_unit_verifiers (account_id, version, password_verifier)
			SELECT account_id, version, password_verifier FROM unit_credentials WHERE account_id = $1 AND version = $2`,
			[]any{string(accountID), oldVersion}},
		{`UPDATE unit_credentials
			SET version = $3, password_verifier = $4, encrypted_password = $5, assigned_at = $6
			WHERE account_id = $1 AND version = $2`,
			[]any{string(accountID), oldVersion, newVersion, fmt.Sprintf("verifier-retired-%d", newVersion), []byte(fmt.Sprintf("sealed-retired-%d", newVersion)), closedAt}},
		{`UPDATE unit_accounts SET credential_version = $2 WHERE account_id = $1`,
			[]any{string(accountID), newVersion}},
		{`UPDATE device_links SET unlinked_at = $3 WHERE account_id = $1 AND stay_id = $2 AND unlinked_at IS NULL`,
			[]any{string(accountID), string(stayID), closedAt}},
		{`UPDATE sessions SET revoked_at = $3, revocation_reason = 'departure'
			WHERE account_id = $1 AND stay_id = $2 AND revoked_at IS NULL`,
			[]any{string(accountID), string(stayID), closedAt}},
		{`UPDATE stays SET move_out_date = $3::date, closed_at = $4 WHERE stay_id = $2 AND account_id = $1`,
			[]any{string(accountID), string(stayID), moveOutDate, closedAt}},
	}
	for _, s := range stmts {
		if _, err := tx.Exec(ctx, s.sql, s.args...); err != nil {
			t.Fatal(err)
		}
	}
}

func startSuccessorStayForTest(t *testing.T, ctx context.Context, db *IdentityTestDB, accountID domain.AccountID, newStayID domain.StayID, oldVersion, newVersion int, occupant string, startedAt time.Time, moveInDate string) {
	t.Helper()
	err := db.WithinTx(ctx, func(tx pgx.Tx) error {
		stmts := []struct {
			sql  string
			args []any
		}{
			{`INSERT INTO retired_unit_verifiers (account_id, version, password_verifier)
				SELECT account_id, version, password_verifier FROM unit_credentials WHERE account_id = $1 AND version = $2`,
				[]any{string(accountID), oldVersion}},
			{`UPDATE unit_credentials
				SET version = $3, password_verifier = $4, encrypted_password = $5, assigned_at = $6
				WHERE account_id = $1 AND version = $2`,
				[]any{string(accountID), oldVersion, newVersion, fmt.Sprintf("verifier-stay-%d", newVersion), []byte(fmt.Sprintf("sealed-stay-%d", newVersion)), startedAt}},
			{`UPDATE unit_accounts SET credential_version = $2 WHERE account_id = $1`,
				[]any{string(accountID), newVersion}},
			{`INSERT INTO stays (stay_id, account_id, start_version, occupant_name, move_in_date, started_at)
				VALUES ($2, $1, $3, $4, $5::date, $6)`,
				[]any{string(accountID), string(newStayID), newVersion, occupant, moveInDate, startedAt}},
		}
		for _, s := range stmts {
			if _, err := tx.Exec(ctx, s.sql, s.args...); err != nil {
				return err
			}
		}
		return nil
	})
	if err != nil {
		t.Fatal(err)
	}
}

// Scenarios 1, 2, 3: creation, digest-only persistence, retrieval, and rejection of missing/revoked tokens.
func TestSessionRepoCreateResolveAndDigestOnlyPersistence(t *testing.T) {
	start := time.Date(2026, 12, 16, 9, 0, 0, 0, time.UTC)
	ctx, db, repo, _ := sessionFixture(t, start)
	seedSessionUnitsAndOwner(t, ctx, db, start)

	rawAdminToken := "raw-admin-session-token-must-not-persist"
	rawUnitToken := "raw-unit-session-token-must-not-persist"
	rawHandle := "raw-client-handle-must-not-persist"
	adminDigest := mustTokenDigest(t, rawAdminToken)
	unitDigest := mustTokenDigest(t, rawUnitToken)
	handleDigest := mustHandleDigest(t, rawHandle)
	csrfAdmin := syntheticDigest("csrf-admin-1")
	csrfUnit := syntheticDigest("csrf-unit-1")

	adminID := domain.SessionID(syntheticUUID(t))
	adminSess, err := repo.CreateAdministratorSession(ctx, CreateAdminSessionRequest{
		SessionID:          adminID,
		TokenDigest:        adminDigest,
		CSRFBinding:        csrfAdmin,
		AdminID:            testOwnerID,
		ExpectedGeneration: 1,
		IssuedAt:           start,
	})
	if err != nil {
		t.Fatalf("CreateAdministratorSession failed: %v", err)
	}
	if adminSess.ID != adminID || adminSess.Role != domain.RoleAdministrator || adminSess.AdminID != testOwnerID {
		t.Fatalf("unexpected admin session: %+v", adminSess)
	}

	unitRes, err := repo.SignInUnit(ctx, UnitSignInRequest{
		SessionID:                 domain.SessionID(syntheticUUID(t)),
		TokenDigest:               unitDigest,
		CSRFBinding:               csrfUnit,
		AccountID:                 sessionTestAccount101,
		ExpectedCredentialVersion: 1,
		DeviceLinkID:              domain.DeviceLinkID(syntheticUUID(t)),
		ClientHandleDigest:        handleDigest,
		DeviceLabel:               "Synthetic phone 101",
		IssuedAt:                  start,
	})
	if err != nil {
		t.Fatalf("SignInUnit failed: %v", err)
	}
	if unitRes.ReusedLink || unitRes.Scope.UnitID != sessionTestUnit101 || unitRes.Scope.StayID != sessionTestStay101A {
		t.Fatalf("unexpected unit sign-in result: %+v", unitRes)
	}
	if unitRes.Username != "PROP001-DEP101" || unitRes.OccupantName != "Alex" {
		t.Fatalf("unexpected unit identity: user=%q occupant=%q", unitRes.Username, unitRes.OccupantName)
	}

	// Verify only digests exist in PostgreSQL.
	var storedAdminTok, storedUnitTok, storedHandle []byte
	mustNoErr(t, db.Pool.QueryRow(ctx, `SELECT token_digest FROM sessions WHERE session_id = $1`, string(adminID)).Scan(&storedAdminTok))
	mustNoErr(t, db.Pool.QueryRow(ctx, `SELECT token_digest FROM sessions WHERE session_id = $1`, string(unitRes.Session.ID)).Scan(&storedUnitTok))
	mustNoErr(t, db.Pool.QueryRow(ctx, `SELECT client_handle_digest FROM device_links WHERE device_link_id = $1`, string(unitRes.DeviceLink.ID)).Scan(&storedHandle))
	if !bytes.Equal(storedAdminTok, adminDigest) || bytes.Contains(storedAdminTok, []byte(rawAdminToken)) {
		t.Fatal("admin token was not stored strictly as its digest")
	}
	if !bytes.Equal(storedUnitTok, unitDigest) || bytes.Contains(storedUnitTok, []byte(rawUnitToken)) {
		t.Fatal("unit token was not stored strictly as its digest")
	}
	if !bytes.Equal(storedHandle, handleDigest) || bytes.Contains(storedHandle, []byte(rawHandle)) {
		t.Fatal("client handle was not stored strictly as its digest")
	}

	// Resolve valid sessions.
	gotAdmin, err := repo.ResolveSessionByTokenDigest(ctx, adminDigest)
	if err != nil {
		t.Fatalf("ResolveSessionByTokenDigest(admin) failed: %v", err)
	}
	wantDeadline := start.Add(domain.AdministratorIdleTimeout)
	if gotAdmin.IdleExpiresAt == nil || !gotAdmin.IdleExpiresAt.Equal(wantDeadline) {
		t.Fatalf("admin idle deadline = %v, want %v", gotAdmin.IdleExpiresAt, wantDeadline)
	}
	gotUnit, err := repo.ResolveSessionByTokenDigest(ctx, unitDigest)
	if err != nil {
		t.Fatalf("ResolveSessionByTokenDigest(unit) failed: %v", err)
	}
	if gotUnit.IdleExpiresAt != nil || gotUnit.Scope != unitRes.Scope {
		t.Fatalf("unexpected resolved unit session: %+v", gotUnit)
	}

	// Missing token digest rejected.
	if _, err := repo.ResolveSessionByTokenDigest(ctx, mustTokenDigest(t, "nonexistent")); !errors.Is(err, ErrSessionNotFound) {
		t.Fatalf("missing token err = %v, want ErrSessionNotFound", err)
	}

	// Raw plaintext token bytes rejected (not 32 bytes).
	if _, err := repo.ResolveSessionByTokenDigest(ctx, []byte(rawAdminToken)); !errors.Is(err, ErrInvalidTokenDigest) {
		t.Fatalf("raw token err = %v, want ErrInvalidTokenDigest", err)
	}

	// Revoked token rejected explicitly.
	if _, err := repo.SignOutSession(ctx, unitDigest, "logout"); err != nil {
		t.Fatalf("SignOutSession failed: %v", err)
	}
	if _, err := repo.ResolveSessionByTokenDigest(ctx, unitDigest); !errors.Is(err, domain.ErrSessionRevoked) {
		t.Fatalf("revoked unit token err = %v, want ErrSessionRevoked", err)
	}
	if _, err := repo.SignOutSession(ctx, unitDigest, "logout"); !errors.Is(err, domain.ErrSessionRevoked) {
		t.Fatalf("duplicate sign-out err = %v, want ErrSessionRevoked", err)
	}
}

func TestSessionRepoResolveUsesTimeAfterDatabaseWait(t *testing.T) {
	start := time.Date(2026, 12, 16, 9, 0, 0, 0, time.UTC)
	ctx, db, repo, clock := sessionFixture(t, start)
	seedSessionUnitsAndOwner(t, ctx, db, start)
	token := mustTokenDigest(t, "admin-resolve-wait")
	_, err := repo.CreateAdministratorSession(ctx, CreateAdminSessionRequest{
		SessionID: domain.SessionID(syntheticUUID(t)), TokenDigest: token,
		CSRFBinding: syntheticDigest("csrf-resolve-wait"), AdminID: testOwnerID, ExpectedGeneration: 1,
	})
	mustNoErr(t, err)

	lock, pid := beginWithPID(t, ctx, db)
	defer func() { _ = lock.Rollback(ctx) }()
	_, err = lock.Exec(ctx, "LOCK TABLE sessions IN ACCESS EXCLUSIVE MODE")
	mustNoErr(t, err)
	clock.Set(start.Add(domain.AdministratorIdleTimeout - time.Second))
	result := make(chan error, 1)
	done := make(chan struct{})
	go func() {
		defer close(done)
		_, err := repo.ResolveSessionByTokenDigest(ctx, token)
		result <- err
	}()
	defer func() {
		_ = lock.Rollback(ctx)
		<-done
	}()
	waitBlockedBy(t, ctx, db, pid, "relation", 1)
	clock.Advance(time.Second)
	mustNoErr(t, lock.Commit(ctx))
	if err := <-result; !errors.Is(err, domain.ErrSessionExpired) {
		t.Fatalf("resolution after idle deadline = %v, want ErrSessionExpired", err)
	}
}

// Scenarios 4, 5, 6, 7: two independent admin sessions, exact 60m boundary, deliberate action, no read extension, no revival.
func TestSessionRepoAdministratorIndependentIdleDeadlines(t *testing.T) {
	start := time.Date(2026, 12, 16, 9, 0, 0, 0, time.UTC)
	ctx, db, repo, clk := sessionFixture(t, start)
	seedSessionUnitsAndOwner(t, ctx, db, start)

	tokA := mustTokenDigest(t, "admin-session-a")
	tokB := mustTokenDigest(t, "admin-session-b")
	_, err := repo.CreateAdministratorSession(ctx, CreateAdminSessionRequest{
		SessionID: domain.SessionID(syntheticUUID(t)), TokenDigest: tokA,
		CSRFBinding: syntheticDigest("csrf-a"), AdminID: testOwnerID, ExpectedGeneration: 1,
	})
	mustNoErr(t, err)
	_, err = repo.CreateAdministratorSession(ctx, CreateAdminSessionRequest{
		SessionID: domain.SessionID(syntheticUUID(t)), TokenDigest: tokB,
		CSRFBinding: syntheticDigest("csrf-b"), AdminID: testOwnerID, ExpectedGeneration: 1,
	})
	mustNoErr(t, err)

	// 09:40 deliberate action on session A only.
	clk.Set(start.Add(40 * time.Minute))
	updatedA, err := repo.RecordAdministratorAction(ctx, tokA)
	if err != nil {
		t.Fatalf("RecordAdministratorAction(A) at 09:40 failed: %v", err)
	}
	wantA := start.Add(100 * time.Minute) // 10:40:00
	wantB := start.Add(60 * time.Minute)  // 10:00:00
	if !updatedA.IdleExpiresAt.Equal(wantA) {
		t.Fatalf("A deadline = %v, want %v", updatedA.IdleExpiresAt, wantA)
	}

	// Read on B at 09:59:59.999999 passes and does NOT extend B.
	clk.Set(wantB.Add(-time.Microsecond))
	gotB, err := repo.ResolveSessionByTokenDigest(ctx, tokB)
	if err != nil || !gotB.IdleExpiresAt.Equal(wantB) {
		t.Fatalf("B before deadline: state=%+v err=%v", gotB, err)
	}

	// At exact 10:00:00 B is expired; A remains active!
	clk.Set(wantB)
	if _, err := repo.ResolveSessionByTokenDigest(ctx, tokB); !errors.Is(err, domain.ErrSessionExpired) {
		t.Fatalf("B at exact deadline err = %v, want ErrSessionExpired", err)
	}
	if _, err := repo.RecordAdministratorAction(ctx, tokB); !errors.Is(err, domain.ErrSessionExpired) {
		t.Fatalf("reviving expired B err = %v, want ErrSessionExpired", err)
	}
	if _, err := repo.ResolveSessionByTokenDigest(ctx, tokA); err != nil {
		t.Fatalf("A should still be active at 10:00:00, got %v", err)
	}

	// Read on A at 10:39:59.999999 passes without extending A.
	clk.Set(wantA.Add(-time.Microsecond))
	gotA, err := repo.ResolveSessionByTokenDigest(ctx, tokA)
	if err != nil || !gotA.IdleExpiresAt.Equal(wantA) {
		t.Fatalf("A just before deadline: state=%+v err=%v", gotA, err)
	}

	// Exact 10:40:00 rejects A; 10:40:00.000001 also rejects A; DB keeps original last_action_at.
	clk.Set(wantA)
	if _, err := repo.ResolveSessionByTokenDigest(ctx, tokA); !errors.Is(err, domain.ErrSessionExpired) {
		t.Fatalf("A at exact 10:40:00 err = %v, want ErrSessionExpired", err)
	}
	clk.Set(wantA.Add(time.Microsecond))
	if _, err := repo.RecordAdministratorAction(ctx, tokA); !errors.Is(err, domain.ErrSessionExpired) {
		t.Fatalf("A after deadline err = %v, want ErrSessionExpired", err)
	}
	var lastA, lastB time.Time
	mustNoErr(t, db.Pool.QueryRow(ctx, `SELECT last_action_at FROM sessions WHERE token_digest = $1`, tokA).Scan(&lastA))
	mustNoErr(t, db.Pool.QueryRow(ctx, `SELECT last_action_at FROM sessions WHERE token_digest = $1`, tokB).Scan(&lastB))
	if !lastA.Equal(start.Add(40*time.Minute)) || !lastB.Equal(start) {
		t.Fatalf("persisted last_action_at mutated unexpectedly: A=%v B=%v", lastA, lastB)
	}
}

// Scenario 8: unit session remains valid after 120 and 401 days without activity.
func TestSessionRepoUnitPersistsAfter120And401Days(t *testing.T) {
	start := time.Date(2026, 12, 16, 9, 0, 0, 0, time.UTC)
	ctx, db, repo, clk := sessionFixture(t, start)
	seedSessionUnitsAndOwner(t, ctx, db, start)

	unitTok := mustTokenDigest(t, "unit-101-long-lived")
	_, err := repo.SignInUnit(ctx, UnitSignInRequest{
		SessionID: domain.SessionID(syntheticUUID(t)), TokenDigest: unitTok,
		CSRFBinding: syntheticDigest("csrf-unit-ll"), AccountID: sessionTestAccount101,
		ExpectedCredentialVersion: 1, DeviceLinkID: domain.DeviceLinkID(syntheticUUID(t)),
		ClientHandleDigest: mustHandleDigest(t, "handle-ll"), DeviceLabel: "Laptop",
	})
	mustNoErr(t, err)

	clk.Set(start.Add(120 * 24 * time.Hour))
	if _, err := repo.ResolveSessionByTokenDigest(ctx, unitTok); err != nil {
		t.Fatalf("unit session rejected after 120 days: %v", err)
	}
	clk.Set(start.Add(401 * 24 * time.Hour))
	if _, err := repo.ResolveSessionByTokenDigest(ctx, unitTok); err != nil {
		t.Fatalf("unit session rejected after 401 days: %v", err)
	}
	// RecordAdministratorAction must reject unit sessions cleanly.
	if _, err := repo.RecordAdministratorAction(ctx, unitTok); !errors.Is(err, ErrSessionScopeMismatch) {
		t.Fatalf("RecordAdministratorAction(unit) err = %v, want ErrSessionScopeMismatch", err)
	}
}

// Scenarios 9, 10, 11, 13: stale credential version, closed stay, unlinked device, successive stays on unit 101.
func TestSessionRepoRejectsStaleCredentialClosedStayUnlinkedDeviceAndPriorStay(t *testing.T) {
	start := time.Date(2026, 12, 16, 9, 0, 0, 0, time.UTC)
	ctx, db, repo, clk := sessionFixture(t, start)
	seedSessionUnitsAndOwner(t, ctx, db, start)

	tokA := mustTokenDigest(t, "unit-101-stay-a")
	handleA := mustHandleDigest(t, "handle-stay-a")
	resA, err := repo.SignInUnit(ctx, UnitSignInRequest{
		SessionID: domain.SessionID(syntheticUUID(t)), TokenDigest: tokA,
		CSRFBinding: syntheticDigest("csrf-stay-a"), AccountID: sessionTestAccount101,
		ExpectedCredentialVersion: 1, DeviceLinkID: domain.DeviceLinkID(syntheticUUID(t)),
		ClientHandleDigest: handleA, DeviceLabel: "Phone A",
	})
	mustNoErr(t, err)

	// Subcase: unlinked device alone (if DB row is unlinked while session isn't checked through revocation)
	// Test via a separate fixture where we simulate the exact stale state on read.
	t.Run("stale credential version", func(t *testing.T) {
		c2, db2, r2, clk2 := sessionFixture(t, start)
		seedSessionUnitsAndOwner(t, c2, db2, start)
		tok := mustTokenDigest(t, "tok-cred-stale")
		_, err := r2.SignInUnit(c2, UnitSignInRequest{
			SessionID: domain.SessionID(syntheticUUID(t)), TokenDigest: tok,
			CSRFBinding: syntheticDigest("csrf-cs"), AccountID: sessionTestAccount101,
			ExpectedCredentialVersion: 1, DeviceLinkID: domain.DeviceLinkID(syntheticUUID(t)),
			ClientHandleDigest: mustHandleDigest(t, "handle-cs"), DeviceLabel: "Phone",
		})
		mustNoErr(t, err)
		// Attempt to sign in with stale credential version 1 after vacancy rotation to version 2.
		clk2.Set(start.Add(time.Hour))
		mustNoErr(t, db2.WithinTx(c2, func(tx pgx.Tx) error {
			closeStayForTestTx(t, c2, tx, sessionTestAccount101, sessionTestStay101A, 1, 2, clk2.Now(), "2026-12-16")
			return nil
		}))
		// Stale password version MUST return ErrCredentialMismatch, never ErrUnitVacant.
		if _, err := r2.SignInUnit(c2, UnitSignInRequest{
			SessionID: domain.SessionID(syntheticUUID(t)), TokenDigest: mustTokenDigest(t, "tok-old-pw"),
			CSRFBinding: syntheticDigest("csrf-old-pw"), AccountID: sessionTestAccount101,
			ExpectedCredentialVersion: 1, DeviceLinkID: domain.DeviceLinkID(syntheticUUID(t)),
			ClientHandleDigest: mustHandleDigest(t, "handle-old-pw"), DeviceLabel: "Phone",
		}); !errors.Is(err, domain.ErrCredentialMismatch) {
			t.Fatalf("stale credential sign-in err = %v, want ErrCredentialMismatch", err)
		}
		// Matching current credential version during vacancy MUST return ErrUnitVacant.
		if _, err := r2.SignInUnit(c2, UnitSignInRequest{
			SessionID: domain.SessionID(syntheticUUID(t)), TokenDigest: mustTokenDigest(t, "tok-vacant-pw"),
			CSRFBinding: syntheticDigest("csrf-vacant-pw"), AccountID: sessionTestAccount101,
			ExpectedCredentialVersion: 2, DeviceLinkID: domain.DeviceLinkID(syntheticUUID(t)),
			ClientHandleDigest: mustHandleDigest(t, "handle-vacant-pw"), DeviceLabel: "Phone",
		}); !errors.Is(err, ErrUnitVacant) {
			t.Fatalf("vacant unit sign-in err = %v, want ErrUnitVacant", err)
		}
		// Old session rejected after closure.
		if _, err := r2.ResolveSessionByTokenDigest(c2, tok); !errors.Is(err, domain.ErrSessionRevoked) {
			t.Fatalf("closed stay session err = %v, want ErrSessionRevoked", err)
		}
	})

	// Test domain check via ResolveSessionByTokenDigest when a session row has stale
	// credential_version, closed stay, or unlinked device (with triggers temporarily disabled
	// strictly inside the test fixture to verify repository read-side defense-in-depth).
	t.Run("read-side rejects unrevoked stale credential, closed stay, and unlinked device", func(t *testing.T) {
		for _, tc := range []struct {
			name    string
			corrupt string
			wantErr error
		}{
			{
				name: "unrevoked session with closed stay",
				corrupt: `
					ALTER TABLE stays DISABLE TRIGGER ALL;
					UPDATE stays SET move_out_date = '2026-12-16', closed_at = '2026-12-16 14:30:00+00' WHERE stay_id = '` + string(sessionTestStay101A) + `';
					ALTER TABLE stays ENABLE TRIGGER ALL;`,
				wantErr: domain.ErrStayMismatch,
			},
			{
				name: "unrevoked session with mismatched credential version",
				corrupt: `
					ALTER TABLE unit_accounts DISABLE TRIGGER ALL;
					ALTER TABLE unit_credentials DISABLE TRIGGER ALL;
					ALTER TABLE stays DISABLE TRIGGER ALL;
					UPDATE unit_accounts SET credential_version = 2 WHERE account_id = '` + string(sessionTestAccount101) + `';
					UPDATE unit_credentials SET version = 2 WHERE account_id = '` + string(sessionTestAccount101) + `';
					ALTER TABLE unit_accounts ENABLE TRIGGER ALL;
					ALTER TABLE unit_credentials ENABLE TRIGGER ALL;
					ALTER TABLE stays ENABLE TRIGGER ALL;`,
				wantErr: domain.ErrCredentialMismatch,
			},
			{
				name: "unrevoked session with unlinked device",
				corrupt: `
					ALTER TABLE device_links DISABLE TRIGGER ALL;
					UPDATE device_links SET unlinked_at = '2026-12-16 14:30:00+00' WHERE account_id = '` + string(sessionTestAccount101) + `';
					ALTER TABLE device_links ENABLE TRIGGER ALL;`,
				wantErr: domain.ErrDeviceIneligible,
			},
		} {
			t.Run(tc.name, func(t *testing.T) {
				c2, db2, r2, clk2 := sessionFixture(t, start)
				seedSessionUnitsAndOwner(t, c2, db2, start)
				tok := mustTokenDigest(t, "tok-def-"+tc.name)
				_, err := r2.SignInUnit(c2, UnitSignInRequest{
					SessionID: domain.SessionID(syntheticUUID(t)), TokenDigest: tok,
					CSRFBinding: syntheticDigest("csrf-def-" + tc.name), AccountID: sessionTestAccount101,
					ExpectedCredentialVersion: 1, DeviceLinkID: domain.DeviceLinkID(syntheticUUID(t)),
					ClientHandleDigest: mustHandleDigest(t, "handle-def-"+tc.name), DeviceLabel: "Phone",
				})
				mustNoErr(t, err)
				clk2.Set(start.Add(time.Hour))
				_, err = db2.Pool.Exec(c2, tc.corrupt)
				mustNoErr(t, err)
				if _, err := r2.ResolveSessionByTokenDigest(c2, tok); !errors.Is(err, tc.wantErr) {
					t.Fatalf("ResolveSessionByTokenDigest err = %v, want %v", err, tc.wantErr)
				}
			})
		}
	})

	// Close stay A and start stay B on unit 101: old session never revives and handle gets a NEW link ID.
	clk.Set(start.Add(2 * time.Hour))
	mustNoErr(t, db.WithinTx(ctx, func(tx pgx.Tx) error {
		closeStayForTestTx(t, ctx, tx, sessionTestAccount101, sessionTestStay101A, 1, 2, clk.Now(), "2026-12-16")
		return nil
	}))
	clk.Set(start.Add(3 * time.Hour))
	startSuccessorStayForTest(t, ctx, db, sessionTestAccount101, sessionTestStay101B, 2, 3, "Sam", clk.Now(), "2026-12-16")

	if _, err := repo.ResolveSessionByTokenDigest(ctx, tokA); !errors.Is(err, domain.ErrSessionRevoked) {
		t.Fatalf("stay A session revived after stay B started: err=%v", err)
	}
	resB, err := repo.SignInUnit(ctx, UnitSignInRequest{
		SessionID: domain.SessionID(syntheticUUID(t)), TokenDigest: mustTokenDigest(t, "unit-101-stay-b"),
		CSRFBinding: syntheticDigest("csrf-stay-b"), AccountID: sessionTestAccount101,
		ExpectedCredentialVersion: 3, DeviceLinkID: domain.DeviceLinkID(syntheticUUID(t)),
		ClientHandleDigest: handleA, DeviceLabel: "Phone A (new stay)",
	})
	mustNoErr(t, err)
	if resB.ReusedLink || resB.DeviceLink.ID == resA.DeviceLink.ID || resB.Scope.StayID != sessionTestStay101B {
		t.Fatalf("successor stay reused prior link or stay: A=%+v B=%+v", resA, resB)
	}
	if resB.OccupantName != "Sam" {
		t.Fatalf("unexpected successor occupant: %q", resB.OccupantName)
	}
}

// Scenarios 12, 14, 15, 16: isolation 101 vs 102, link creation & reuse, two devices same IP, multiple sessions per link.
func TestSessionRepoDeviceLinkingReuseAndIsolation(t *testing.T) {
	start := time.Date(2026, 12, 16, 9, 0, 0, 0, time.UTC)
	ctx, db, repo, clk := sessionFixture(t, start)
	seedSessionUnitsAndOwner(t, ctx, db, start)

	handlePhone := mustHandleDigest(t, "phone-101")
	handleLaptop := mustHandleDigest(t, "laptop-101")
	handle102 := mustHandleDigest(t, "phone-102")

	phoneTok1 := mustTokenDigest(t, "phone-101-s1")
	phoneTok2 := mustTokenDigest(t, "phone-101-s2")
	laptopTok := mustTokenDigest(t, "laptop-101-s1")
	unit102Tok := mustTokenDigest(t, "phone-102-s1")

	// Phone 101 first session creates link.
	p1, err := repo.SignInUnit(ctx, UnitSignInRequest{
		SessionID: domain.SessionID(syntheticUUID(t)), TokenDigest: phoneTok1,
		CSRFBinding: syntheticDigest("csrf-p1"), AccountID: sessionTestAccount101,
		ExpectedCredentialVersion: 1, DeviceLinkID: domain.DeviceLinkID(syntheticUUID(t)),
		ClientHandleDigest: handlePhone, DeviceLabel: "Phone",
	})
	mustNoErr(t, err)
	if p1.ReusedLink {
		t.Fatal("first link should not report reused")
	}

	// Phone 101 second session reuses the same link (two sessions on one link).
	clk.Advance(time.Minute)
	p2, err := repo.SignInUnit(ctx, UnitSignInRequest{
		SessionID: domain.SessionID(syntheticUUID(t)), TokenDigest: phoneTok2,
		CSRFBinding: syntheticDigest("csrf-p2"), AccountID: sessionTestAccount101,
		ExpectedCredentialVersion: 1, DeviceLinkID: domain.DeviceLinkID(syntheticUUID(t)),
		ClientHandleDigest: handlePhone, DeviceLabel: "Phone",
	})
	mustNoErr(t, err)
	if !p2.ReusedLink || p2.DeviceLink.ID != p1.DeviceLink.ID {
		t.Fatalf("second session did not reuse eligible link: p1=%s p2=%s reused=%v", p1.DeviceLink.ID, p2.DeviceLink.ID, p2.ReusedLink)
	}

	// Laptop 101 (distinct handle, no IP tracking) creates a second distinct link.
	l1, err := repo.SignInUnit(ctx, UnitSignInRequest{
		SessionID: domain.SessionID(syntheticUUID(t)), TokenDigest: laptopTok,
		CSRFBinding: syntheticDigest("csrf-l1"), AccountID: sessionTestAccount101,
		ExpectedCredentialVersion: 1, DeviceLinkID: domain.DeviceLinkID(syntheticUUID(t)),
		ClientHandleDigest: handleLaptop, DeviceLabel: "Laptop",
	})
	mustNoErr(t, err)
	if l1.ReusedLink || l1.DeviceLink.ID == p1.DeviceLink.ID {
		t.Fatal("distinct client handle must create independent device link")
	}

	// Unit 102 is completely isolated even with identical label.
	u102, err := repo.SignInUnit(ctx, UnitSignInRequest{
		SessionID: domain.SessionID(syntheticUUID(t)), TokenDigest: unit102Tok,
		CSRFBinding: syntheticDigest("csrf-102"), AccountID: sessionTestAccount102,
		ExpectedCredentialVersion: 1, DeviceLinkID: domain.DeviceLinkID(syntheticUUID(t)),
		ClientHandleDigest: handle102, DeviceLabel: "Phone",
	})
	mustNoErr(t, err)

	// ListSignedInDevices groups multiple sessions per link into one entry with SessionCount.
	devs101, err := repo.ListSignedInDevices(ctx, sessionTestAccount101, sessionTestStay101A)
	mustNoErr(t, err)
	if len(devs101) != 2 {
		t.Fatalf("got %d devices for 101, want 2: %+v", len(devs101), devs101)
	}
	if devs101[0].DeviceLinkID != p1.DeviceLink.ID || devs101[0].SessionCount != 2 {
		t.Fatalf("expected phone link with 2 sessions, got %+v", devs101[0])
	}
	if devs101[1].DeviceLinkID != l1.DeviceLink.ID || devs101[1].SessionCount != 1 {
		t.Fatalf("expected laptop link with 1 session, got %+v", devs101[1])
	}

	// Cross-unit device revocation rejected without mutating 102.
	if _, err := repo.RevokeDeviceSessions(ctx, RevokeDeviceSessionsRequest{
		AccountID: sessionTestAccount101, ExpectedStayID: sessionTestStay101A,
		DeviceLinkID: u102.DeviceLink.ID, Reason: "admin_device_sign_out",
	}); !errors.Is(err, ErrDeviceLinkNotFound) {
		t.Fatalf("cross-unit revoke err = %v, want ErrDeviceLinkNotFound", err)
	}
	if _, err := repo.ResolveSessionByTokenDigest(ctx, unit102Tok); err != nil {
		t.Fatalf("unit 102 affected by rejected cross-unit revoke: %v", err)
	}
}

// Scenarios 17, 18, 19, 20: current sign-out, remote device & unit sign-out, preservation, valid-only device list.
func TestSessionRepoScopedSignOutAndPreservation(t *testing.T) {
	start := time.Date(2026, 12, 16, 9, 0, 0, 0, time.UTC)
	ctx, db, repo, clk := sessionFixture(t, start)
	seedSessionUnitsAndOwner(t, ctx, db, start)

	adminTok := mustTokenDigest(t, "admin-keep")
	_, err := repo.CreateAdministratorSession(ctx, CreateAdminSessionRequest{
		SessionID: domain.SessionID(syntheticUUID(t)), TokenDigest: adminTok,
		CSRFBinding: syntheticDigest("csrf-admin"), AdminID: testOwnerID, ExpectedGeneration: 1,
	})
	mustNoErr(t, err)

	phoneTok1 := mustTokenDigest(t, "p-1")
	phoneTok2 := mustTokenDigest(t, "p-2")
	laptopTok := mustTokenDigest(t, "l-1")
	tok102 := mustTokenDigest(t, "u102-1")
	handlePhone := mustHandleDigest(t, "h-phone")

	p1, err := repo.SignInUnit(ctx, UnitSignInRequest{
		SessionID: domain.SessionID(syntheticUUID(t)), TokenDigest: phoneTok1,
		CSRFBinding: syntheticDigest("cp1"), AccountID: sessionTestAccount101,
		ExpectedCredentialVersion: 1, DeviceLinkID: domain.DeviceLinkID(syntheticUUID(t)),
		ClientHandleDigest: handlePhone, DeviceLabel: "Phone",
	})
	mustNoErr(t, err)
	_, err = repo.SignInUnit(ctx, UnitSignInRequest{
		SessionID: domain.SessionID(syntheticUUID(t)), TokenDigest: phoneTok2,
		CSRFBinding: syntheticDigest("cp2"), AccountID: sessionTestAccount101,
		ExpectedCredentialVersion: 1, DeviceLinkID: domain.DeviceLinkID(syntheticUUID(t)),
		ClientHandleDigest: handlePhone, DeviceLabel: "Phone",
	})
	mustNoErr(t, err)
	l1, err := repo.SignInUnit(ctx, UnitSignInRequest{
		SessionID: domain.SessionID(syntheticUUID(t)), TokenDigest: laptopTok,
		CSRFBinding: syntheticDigest("cl1"), AccountID: sessionTestAccount101,
		ExpectedCredentialVersion: 1, DeviceLinkID: domain.DeviceLinkID(syntheticUUID(t)),
		ClientHandleDigest: mustHandleDigest(t, "h-laptop"), DeviceLabel: "Laptop",
	})
	mustNoErr(t, err)
	_, err = repo.SignInUnit(ctx, UnitSignInRequest{
		SessionID: domain.SessionID(syntheticUUID(t)), TokenDigest: tok102,
		CSRFBinding: syntheticDigest("c102"), AccountID: sessionTestAccount102,
		ExpectedCredentialVersion: 1, DeviceLinkID: domain.DeviceLinkID(syntheticUUID(t)),
		ClientHandleDigest: mustHandleDigest(t, "h-102"), DeviceLabel: "Phone 102",
	})
	mustNoErr(t, err)

	// 1. Sign out ONLY phoneTok1; phoneTok2, laptop, admin, 102 survive.
	clk.Advance(time.Minute)
	if _, err := repo.SignOutSession(ctx, phoneTok1, "logout"); err != nil {
		t.Fatalf("SignOutSession failed: %v", err)
	}
	if _, err := repo.ResolveSessionByTokenDigest(ctx, phoneTok1); !errors.Is(err, domain.ErrSessionRevoked) {
		t.Fatalf("phoneTok1 should be revoked, got %v", err)
	}
	if _, err := repo.ResolveSessionByTokenDigest(ctx, phoneTok2); err != nil {
		t.Fatalf("phoneTok2 should stay active, got %v", err)
	}

	// 2. Remote sign-out of phone device revokes phoneTok2 only, preserves link & laptop & admin & 102.
	clk.Advance(time.Minute)
	resDev, err := repo.RevokeDeviceSessions(ctx, RevokeDeviceSessionsRequest{
		AccountID: sessionTestAccount101, ExpectedStayID: sessionTestStay101A,
		DeviceLinkID: p1.DeviceLink.ID, Reason: "admin_device_sign_out",
	})
	if err != nil || resDev.RevokedCount != 1 {
		t.Fatalf("RevokeDeviceSessions = (%+v, %v), want count=1", resDev, err)
	}
	devs, err := repo.ListSignedInDevices(ctx, sessionTestAccount101, sessionTestStay101A)
	mustNoErr(t, err)
	if len(devs) != 1 || devs[0].DeviceLinkID != l1.DeviceLink.ID {
		t.Fatalf("expected only laptop signed in, got %+v", devs)
	}

	// Device link must NOT be unlinked by sign-out; signing back in reuses it!
	var unlinkedCount int
	mustNoErr(t, db.Pool.QueryRow(ctx, `SELECT count(*) FROM device_links WHERE device_link_id = $1 AND unlinked_at IS NULL`, string(p1.DeviceLink.ID)).Scan(&unlinkedCount))
	if unlinkedCount != 1 {
		t.Fatalf("device sign-out unlinked device %s", p1.DeviceLink.ID)
	}
	p3, err := repo.SignInUnit(ctx, UnitSignInRequest{
		SessionID: domain.SessionID(syntheticUUID(t)), TokenDigest: mustTokenDigest(t, "p-3"),
		CSRFBinding: syntheticDigest("cp3"), AccountID: sessionTestAccount101,
		ExpectedCredentialVersion: 1, DeviceLinkID: domain.DeviceLinkID(syntheticUUID(t)),
		ClientHandleDigest: handlePhone, DeviceLabel: "Phone",
	})
	mustNoErr(t, err)
	if !p3.ReusedLink || p3.DeviceLink.ID != p1.DeviceLink.ID {
		t.Fatalf("sign-in after remote device sign-out did not reuse link: %+v", p3)
	}

	// 3. Remote sign-out of ALL devices on unit 101 revokes p3 and l1, keeps stay, credential, links, admin, 102.
	clk.Advance(time.Minute)
	resAll, err := repo.RevokeUnitSessions(ctx, RevokeUnitSessionsRequest{
		AccountID: sessionTestAccount101, ExpectedStayID: sessionTestStay101A,
		Reason: "admin_unit_sign_out",
	})
	if err != nil || resAll.RevokedCount != 2 {
		t.Fatalf("RevokeUnitSessions = (%+v, %v), want count=2", resAll, err)
	}
	devs, err = repo.ListSignedInDevices(ctx, sessionTestAccount101, sessionTestStay101A)
	mustNoErr(t, err)
	if len(devs) != 0 {
		t.Fatalf("expected 0 signed-in devices for 101, got %+v", devs)
	}
	var stayOpen bool
	var credVer, activeLinks int
	mustNoErr(t, db.Pool.QueryRow(ctx, `
		SELECT s.closed_at IS NULL, a.credential_version,
			(SELECT count(*) FROM device_links dl WHERE dl.account_id = a.account_id AND dl.stay_id = s.stay_id AND dl.unlinked_at IS NULL)
		FROM unit_accounts a JOIN stays s ON s.account_id = a.account_id
		WHERE a.account_id = $1 AND s.stay_id = $2`,
		string(sessionTestAccount101), string(sessionTestStay101A),
	).Scan(&stayOpen, &credVer, &activeLinks))
	if !stayOpen || credVer != 1 || activeLinks != 2 {
		t.Fatalf("preservation failed: stayOpen=%v credVer=%d activeLinks=%d", stayOpen, credVer, activeLinks)
	}
	if _, err := repo.ResolveSessionByTokenDigest(ctx, adminTok); err != nil {
		t.Fatalf("admin session affected by unit sign-out: %v", err)
	}
	if _, err := repo.ResolveSessionByTokenDigest(ctx, tok102); err != nil {
		t.Fatalf("unit 102 affected by unit 101 sign-out: %v", err)
	}
}

// Scenario 21: real rollback when session insert fails after creating a new device link.
func TestSessionRepoRollbackOnSessionFailureAfterDeviceLink(t *testing.T) {
	start := time.Date(2026, 12, 16, 9, 0, 0, 0, time.UTC)
	ctx, db, repo, _ := sessionFixture(t, start)
	seedSessionUnitsAndOwner(t, ctx, db, start)

	existingTok := mustTokenDigest(t, "existing-token")
	_, err := repo.SignInUnit(ctx, UnitSignInRequest{
		SessionID: domain.SessionID(syntheticUUID(t)), TokenDigest: existingTok,
		CSRFBinding: syntheticDigest("csrf-existing"), AccountID: sessionTestAccount101,
		ExpectedCredentialVersion: 1, DeviceLinkID: domain.DeviceLinkID(syntheticUUID(t)),
		ClientHandleDigest: mustHandleDigest(t, "existing-handle"), DeviceLabel: "Existing",
	})
	mustNoErr(t, err)

	// New handle creates a new device_link, then duplicate token_digest fails session insert -> full rollback!
	newLinkID := domain.DeviceLinkID(syntheticUUID(t))
	_, err = repo.SignInUnit(ctx, UnitSignInRequest{
		SessionID: domain.SessionID(syntheticUUID(t)), TokenDigest: existingTok,
		CSRFBinding: syntheticDigest("csrf-dup"), AccountID: sessionTestAccount101,
		ExpectedCredentialVersion: 1, DeviceLinkID: newLinkID,
		ClientHandleDigest: mustHandleDigest(t, "new-handle-must-rollback"), DeviceLabel: "Should rollback",
	})
	if !errors.Is(err, ErrSessionAlreadyExists) {
		t.Fatalf("expected ErrSessionAlreadyExists, got %v", err)
	}

	var links, sessions int
	mustNoErr(t, db.Pool.QueryRow(ctx, `SELECT count(*) FROM device_links WHERE device_link_id = $1`, string(newLinkID)).Scan(&links))
	mustNoErr(t, db.Pool.QueryRow(ctx, `SELECT count(*) FROM sessions WHERE account_id = $1`, string(sessionTestAccount101)).Scan(&sessions))
	if links != 0 || sessions != 1 {
		t.Fatalf("rollback failed: orphanLinks=%d sessions=%d", links, sessions)
	}
}

// waitTransitivelyBlockedBy waits until at least want distinct backend PIDs
// are transitively blocked by blockerPID in PostgreSQL's lock graph. This
// handles multi-waiter row-lock queues where later waiters queue behind an
// earlier waiter's tuple lock rather than directly on the blocker's xid.
func waitTransitivelyBlockedBy(t *testing.T, ctx context.Context, db *IdentityTestDB, blockerPID int32, want int) {
	t.Helper()
	const query = `WITH RECURSIVE tree(pid) AS (
		SELECT $1::int
		UNION
		SELECT l.pid
		FROM pg_locks l
		CROSS JOIN tree
		WHERE NOT l.granted
		  AND tree.pid = ANY(pg_blocking_pids(l.pid))
	)
	SELECT count(DISTINCT pid) - 1 FROM tree`
	for deadline := time.Now().Add(5 * time.Second); time.Now().Before(deadline); time.Sleep(10 * time.Millisecond) {
		var count int
		mustNoErr(t, db.Pool.QueryRow(ctx, query, blockerPID).Scan(&count))
		if count >= want {
			return
		}
	}
	t.Fatalf("timed out waiting for %d waiter(s) transitively blocked by pid %d", want, blockerPID)
}

// Scenario 22: concurrent sign-ins from the same client produce 1 active link and 2 sessions.
func TestSessionRepoConcurrentSameClientSignInNoDuplicateLink(t *testing.T) {
	start := time.Date(2026, 12, 16, 9, 0, 0, 0, time.UTC)
	ctx, db, repoA, _ := sessionFixture(t, start)
	seedSessionUnitsAndOwner(t, ctx, db, start)

	peerPool := openPeerPool(t, ctx, db)
	repoB, err := NewSessionRepositoryWithClock(peerPool, func() time.Time { return start })
	mustNoErr(t, err)

	handle := mustHandleDigest(t, "same-client-race")
	tx, blockerPID := beginWithPID(t, ctx, db)
	_, err = tx.Exec(ctx, `SELECT 1 FROM unit_accounts WHERE account_id = $1 FOR UPDATE`, string(sessionTestAccount101))
	mustNoErr(t, err)

	var wg sync.WaitGroup
	resCh := make(chan UnitSignInResult, 2)
	errCh := make(chan error, 2)
	// Ensure goroutines finish before t.Cleanup tears down the isolated schema.
	defer wg.Wait()
	for i, r := range []*SessionRepository{repoA, repoB} {
		wg.Add(1)
		go func(idx int, rep *SessionRepository) {
			defer wg.Done()
			res, e := rep.SignInUnit(ctx, UnitSignInRequest{
				SessionID: domain.SessionID(syntheticUUID(t)), TokenDigest: mustTokenDigest(t, fmt.Sprintf("race-tok-%d", idx)),
				CSRFBinding: syntheticDigest(fmt.Sprintf("race-csrf-%d", idx)), AccountID: sessionTestAccount101,
				ExpectedCredentialVersion: 1, DeviceLinkID: domain.DeviceLinkID(syntheticUUID(t)),
				ClientHandleDigest: handle, DeviceLabel: "Phone",
			})
			resCh <- res
			errCh <- e
		}(i, r)
	}

	waitTransitivelyBlockedBy(t, ctx, db, blockerPID, 2)
	mustNoErr(t, tx.Commit(ctx))
	wg.Wait()

	var reusedCount int
	var linkIDs []domain.DeviceLinkID
	for i := 0; i < 2; i++ {
		if e := <-errCh; e != nil {
			t.Fatalf("concurrent sign-in %d failed: %v", i, e)
		}
		res := <-resCh
		if res.ReusedLink {
			reusedCount++
		}
		linkIDs = append(linkIDs, res.DeviceLink.ID)
	}
	if reusedCount != 1 || linkIDs[0] != linkIDs[1] {
		t.Fatalf("expected 1 creation + 1 reuse on same link, got reused=%d links=%v", reusedCount, linkIDs)
	}
	var links, sessions int
	mustNoErr(t, db.Pool.QueryRow(ctx, `SELECT count(*) FROM device_links WHERE account_id = $1 AND unlinked_at IS NULL`, string(sessionTestAccount101)).Scan(&links))
	mustNoErr(t, db.Pool.QueryRow(ctx, `SELECT count(*) FROM sessions WHERE account_id = $1 AND revoked_at IS NULL`, string(sessionTestAccount101)).Scan(&sessions))
	if links != 1 || sessions != 2 {
		t.Fatalf("links=%d sessions=%d, want 1 and 2", links, sessions)
	}
}

// Scenario 23: race between unit sign-in and stay closure (both orderings).
func TestSessionRepoConcurrentSignInVsStayClosure(t *testing.T) {
	start := time.Date(2026, 12, 16, 9, 0, 0, 0, time.UTC)

	t.Run("closure wins lock before sign-in", func(t *testing.T) {
		ctx, db, repo, clk := sessionFixture(t, start)
		seedSessionUnitsAndOwner(t, ctx, db, start)

		tx, blockerPID := beginWithPID(t, ctx, db)
		_, err := tx.Exec(ctx, `SELECT 1 FROM unit_accounts WHERE account_id = $1 FOR UPDATE`, string(sessionTestAccount101))
		mustNoErr(t, err)

		errCh := make(chan error, 1)
		go func() {
			_, e := repo.SignInUnit(ctx, UnitSignInRequest{
				SessionID: domain.SessionID(syntheticUUID(t)), TokenDigest: mustTokenDigest(t, "race-loser"),
				CSRFBinding: syntheticDigest("race-loser-csrf"), AccountID: sessionTestAccount101,
				ExpectedCredentialVersion: 1, DeviceLinkID: domain.DeviceLinkID(syntheticUUID(t)),
				ClientHandleDigest: mustHandleDigest(t, "race-loser-h"), DeviceLabel: "Phone",
			})
			errCh <- e
		}()

		waitBlockedBy(t, ctx, db, blockerPID, "transactionid", 1)
		clk.Advance(time.Minute)
		closeStayForTestTx(t, ctx, tx, sessionTestAccount101, sessionTestStay101A, 1, 2, clk.Now(), "2026-12-16")
		mustNoErr(t, tx.Commit(ctx))

		if err := <-errCh; !errors.Is(err, domain.ErrCredentialMismatch) {
			t.Fatalf("sign-in after closure err = %v, want ErrCredentialMismatch", err)
		}
		var links, sessions int
		mustNoErr(t, db.Pool.QueryRow(ctx, `SELECT count(*) FROM device_links WHERE account_id = $1`, string(sessionTestAccount101)).Scan(&links))
		mustNoErr(t, db.Pool.QueryRow(ctx, `SELECT count(*) FROM sessions WHERE account_id = $1`, string(sessionTestAccount101)).Scan(&sessions))
		if links != 0 || sessions != 0 {
			t.Fatalf("losing sign-in left rows: links=%d sessions=%d", links, sessions)
		}
	})

	t.Run("sign-in wins lock before closure revokes it", func(t *testing.T) {
		ctx, db, repo, clk := sessionFixture(t, start)
		seedSessionUnitsAndOwner(t, ctx, db, start)

		txSignIn, blockerPID := beginWithPID(t, ctx, db)
		tok := mustTokenDigest(t, "race-winner")
		res, err := repo.SignInUnitTx(ctx, txSignIn, UnitSignInRequest{
			SessionID: domain.SessionID(syntheticUUID(t)), TokenDigest: tok,
			CSRFBinding: syntheticDigest("race-winner-csrf"), AccountID: sessionTestAccount101,
			ExpectedCredentialVersion: 1, DeviceLinkID: domain.DeviceLinkID(syntheticUUID(t)),
			ClientHandleDigest: mustHandleDigest(t, "race-winner-h"), DeviceLabel: "Phone",
		})
		mustNoErr(t, err)

		peerPool := openPeerPool(t, ctx, db)
		closeErrCh := make(chan error, 1)
		go func() {
			closeTx, err := peerPool.Begin(ctx)
			if err != nil {
				closeErrCh <- err
				return
			}
			defer func() { _ = closeTx.Rollback(ctx) }()
			// Lock unit_accounts first (approved lock order) and wait for sign-in tx to finish.
			if _, err := closeTx.Exec(ctx, `SELECT 1 FROM unit_accounts WHERE account_id = $1 FOR UPDATE`, string(sessionTestAccount101)); err != nil {
				closeErrCh <- err
				return
			}
			clk.Advance(time.Minute)
			closeStayForTestTx(t, ctx, closeTx, sessionTestAccount101, sessionTestStay101A, 1, 2, clk.Now(), "2026-12-16")
			closeErrCh <- closeTx.Commit(ctx)
		}()

		waitBlockedBy(t, ctx, db, blockerPID, "transactionid", 1)
		mustNoErr(t, txSignIn.Commit(ctx))
		mustNoErr(t, <-closeErrCh)

		if _, err := repo.ResolveSessionByTokenDigest(ctx, tok); !errors.Is(err, domain.ErrSessionRevoked) {
			t.Fatalf("winning sign-in was not revoked by closure: err=%v", err)
		}
		var unlinked bool
		mustNoErr(t, db.Pool.QueryRow(ctx, `SELECT unlinked_at IS NOT NULL FROM device_links WHERE device_link_id = $1`, string(res.DeviceLink.ID)).Scan(&unlinked))
		if !unlinked {
			t.Fatal("winning device link was not unlinked by closure")
		}
	})
}

// Scenario 24: race between admin activity, revocation, and 60-minute expiry across lock waits.
func TestSessionRepoConcurrentAdminActivityRevocationAndExpiry(t *testing.T) {
	start := time.Date(2026, 12, 16, 9, 0, 0, 0, time.UTC)

	t.Run("revocation wins lock before activity", func(t *testing.T) {
		ctx, db, repo, clk := sessionFixture(t, start)
		seedSessionUnitsAndOwner(t, ctx, db, start)

		tok := mustTokenDigest(t, "admin-race-revoke")
		sess, err := repo.CreateAdministratorSession(ctx, CreateAdminSessionRequest{
			SessionID: domain.SessionID(syntheticUUID(t)), TokenDigest: tok,
			CSRFBinding: syntheticDigest("csrf-rr"), AdminID: testOwnerID, ExpectedGeneration: 1,
		})
		mustNoErr(t, err)

		tx, blockerPID := beginWithPID(t, ctx, db)
		_, err = tx.Exec(ctx, `SELECT 1 FROM sessions WHERE session_id = $1 FOR UPDATE`, string(sess.ID))
		mustNoErr(t, err)

		errCh := make(chan error, 1)
		go func() {
			_, e := repo.RecordAdministratorAction(ctx, tok)
			errCh <- e
		}()

		waitBlockedBy(t, ctx, db, blockerPID, "transactionid", 1)
		clk.Set(start.Add(30 * time.Minute))
		_, err = tx.Exec(ctx, `UPDATE sessions SET revoked_at = $2, revocation_reason = 'logout' WHERE session_id = $1`, string(sess.ID), clk.Now())
		mustNoErr(t, err)
		mustNoErr(t, tx.Commit(ctx))

		if err := <-errCh; !errors.Is(err, domain.ErrSessionRevoked) {
			t.Fatalf("activity after concurrent revoke err = %v, want ErrSessionRevoked", err)
		}
		var lastAction time.Time
		mustNoErr(t, db.Pool.QueryRow(ctx, `SELECT last_action_at FROM sessions WHERE session_id = $1`, string(sess.ID)).Scan(&lastAction))
		if !lastAction.Equal(start) {
			t.Fatalf("revoked session last_action_at advanced to %v", lastAction)
		}
	})

	t.Run("clock crosses 60-minute deadline while waiting on session lock", func(t *testing.T) {
		ctx, db, repo, clk := sessionFixture(t, start)
		seedSessionUnitsAndOwner(t, ctx, db, start)

		tok := mustTokenDigest(t, "admin-race-expiry")
		sess, err := repo.CreateAdministratorSession(ctx, CreateAdminSessionRequest{
			SessionID: domain.SessionID(syntheticUUID(t)), TokenDigest: tok,
			CSRFBinding: syntheticDigest("csrf-re"), AdminID: testOwnerID, ExpectedGeneration: 1,
		})
		mustNoErr(t, err)

		// Before wait: 09:59:59 (still valid).
		clk.Set(start.Add(domain.AdministratorIdleTimeout - time.Second))
		tx, blockerPID := beginWithPID(t, ctx, db)
		_, err = tx.Exec(ctx, `SELECT 1 FROM sessions WHERE session_id = $1 FOR UPDATE`, string(sess.ID))
		mustNoErr(t, err)

		errCh := make(chan error, 1)
		go func() {
			_, e := repo.RecordAdministratorAction(ctx, tok)
			errCh <- e
		}()

		waitBlockedBy(t, ctx, db, blockerPID, "transactionid", 1)
		// During lock wait, server time reaches exact 10:00:00.
		clk.Set(start.Add(domain.AdministratorIdleTimeout))
		mustNoErr(t, tx.Commit(ctx))

		if err := <-errCh; !errors.Is(err, domain.ErrSessionExpired) {
			t.Fatalf("activity crossing 60m deadline during lock wait err = %v, want ErrSessionExpired", err)
		}
		var lastAction time.Time
		mustNoErr(t, db.Pool.QueryRow(ctx, `SELECT last_action_at FROM sessions WHERE session_id = $1`, string(sess.ID)).Scan(&lastAction))
		if !lastAction.Equal(start) {
			t.Fatalf("expired session last_action_at advanced to %v", lastAction)
		}
	})
}

// Verify transactional error message safety (no secrets in returned errors).
func TestSessionRepoErrorMessagesDoNotLeakSecrets(t *testing.T) {
	start := time.Date(2026, 12, 16, 9, 0, 0, 0, time.UTC)
	ctx, db, repo, _ := sessionFixture(t, start)
	seedSessionUnitsAndOwner(t, ctx, db, start)

	raw := "super-secret-token-never-in-error"
	_, err := repo.ResolveSessionByTokenDigest(ctx, []byte(raw))
	if err == nil || strings.Contains(err.Error(), raw) {
		t.Fatalf("unexpected error output: %v", err)
	}
	_, err = repo.ResolveSessionByTokenDigest(ctx, mustTokenDigest(t, raw))
	if err == nil || strings.Contains(err.Error(), raw) {
		t.Fatalf("unexpected error output: %v", err)
	}
}

// Verify atomic composition with FactorRepository (T037) in one transaction,
// including rollback when session creation fails after step consumption.
func TestSessionRepoComposesWithFactorConsumptionTx(t *testing.T) {
	start := time.Date(2026, 12, 16, 9, 0, 0, 0, time.UTC)
	ctx, db, sessionRepo, clk := sessionFixture(t, start)
	factorRepo, err := NewFactorRepository(db.Pool)
	mustNoErr(t, err)
	state, _, _ := activateSyntheticOwner(t, ctx, factorRepo, start)
	initialStep := state.Active.LastAcceptedStep

	// Commit path: consuming next TOTP step and creating admin session succeed atomically.
	nextTime := start.Add(30 * time.Second)
	clk.Set(nextTime)
	nextStep := initialStep + 1
	tokOK := mustTokenDigest(t, "totp-composed-ok")
	var created domain.Session
	_, err = factorRepo.ConsumeTOTPStepWithTx(ctx, ConsumeTOTPStepRequest{
		AdminID:            testOwnerID,
		ExpectedGeneration: 1,
		MatchedStep:        nextStep,
		Now:                nextTime,
	}, func(ctx context.Context, tx pgx.Tx, _ domain.Authenticator) error {
		var e error
		created, e = sessionRepo.CreateAdministratorSessionTx(ctx, tx, CreateAdminSessionRequest{
			SessionID:          domain.SessionID(syntheticUUID(t)),
			TokenDigest:        tokOK,
			CSRFBinding:        syntheticDigest("csrf-composed-ok"),
			AdminID:            testOwnerID,
			ExpectedGeneration: 1,
		})
		return e
	})
	mustNoErr(t, err)
	if _, err := sessionRepo.ResolveSessionByTokenDigest(ctx, tokOK); err != nil {
		t.Fatalf("composed admin session not found: %v", err)
	}
	if created.ID == "" {
		t.Fatal("expected created session ID")
	}

	// Rollback path: duplicate token digest aborts session creation AND rolls back TOTP step.
	failTime := start.Add(60 * time.Second)
	clk.Set(failTime)
	failStep := nextStep + 1
	_, err = factorRepo.ConsumeTOTPStepWithTx(ctx, ConsumeTOTPStepRequest{
		AdminID:            testOwnerID,
		ExpectedGeneration: 1,
		MatchedStep:        failStep,
		Now:                failTime,
	}, func(ctx context.Context, tx pgx.Tx, _ domain.Authenticator) error {
		_, e := sessionRepo.CreateAdministratorSessionTx(ctx, tx, CreateAdminSessionRequest{
			SessionID:          domain.SessionID(syntheticUUID(t)),
			TokenDigest:        tokOK, // duplicate!
			CSRFBinding:        syntheticDigest("csrf-composed-dup"),
			AdminID:            testOwnerID,
			ExpectedGeneration: 1,
		})
		return e
	})
	if !errors.Is(err, ErrSessionAlreadyExists) {
		t.Fatalf("expected ErrSessionAlreadyExists on duplicate token, got %v", err)
	}
	var persistedStep int64
	mustNoErr(t, db.Pool.QueryRow(ctx, `SELECT last_accepted_step FROM authenticators WHERE admin_id = $1`, string(testOwnerID)).Scan(&persistedStep))
	if persistedStep != nextStep {
		t.Fatalf("TOTP step was not rolled back: got %d, want %d", persistedStep, nextStep)
	}
}

// Verify caller-controlled transaction rollback for SignInUnitTx and strict input/state guards.
func TestSessionRepoCallerTxRollbackAndBoundaryErrors(t *testing.T) {
	start := time.Date(2026, 12, 16, 9, 0, 0, 0, time.UTC)
	ctx, db, repo, _ := sessionFixture(t, start)
	seedSessionUnitsAndOwner(t, ctx, db, start)

	// SignInUnitTx does not commit independently; caller rollback discards both link and session.
	rollbackLinkID := domain.DeviceLinkID(syntheticUUID(t))
	rollbackSessID := domain.SessionID(syntheticUUID(t))
	sentinel := errors.New("caller-event-write-failed")
	err := db.WithinTx(ctx, func(tx pgx.Tx) error {
		if _, e := repo.SignInUnitTx(ctx, tx, UnitSignInRequest{
			SessionID: rollbackSessID, TokenDigest: mustTokenDigest(t, "caller-rb-tok"),
			CSRFBinding: syntheticDigest("caller-rb-csrf"), AccountID: sessionTestAccount101,
			ExpectedCredentialVersion: 1, DeviceLinkID: rollbackLinkID,
			ClientHandleDigest: mustHandleDigest(t, "caller-rb-handle"), DeviceLabel: "Caller tx phone",
		}); e != nil {
			return e
		}
		return sentinel
	})
	if !errors.Is(err, sentinel) {
		t.Fatalf("got err=%v, want caller sentinel", err)
	}
	var links, sessions int
	mustNoErr(t, db.Pool.QueryRow(ctx, `SELECT count(*) FROM device_links WHERE device_link_id = $1`, string(rollbackLinkID)).Scan(&links))
	mustNoErr(t, db.Pool.QueryRow(ctx, `SELECT count(*) FROM sessions WHERE session_id = $1`, string(rollbackSessID)).Scan(&sessions))
	if links != 0 || sessions != 0 {
		t.Fatalf("caller rollback failed: links=%d sessions=%d", links, sessions)
	}

	// Unit with credential_version = 0 (unset password) rejects with ErrCredentialMismatch, never ErrUnitVacant.
	unsetUnitID := syntheticUUID(t)
	unsetAccountID := domain.AccountID(syntheticUUID(t))
	mustNoErr(t, db.WithinTx(ctx, func(tx pgx.Tx) error {
		if _, e := tx.Exec(ctx, `INSERT INTO rental_units (id) VALUES ($1)`, unsetUnitID); e != nil {
			return e
		}
		_, e := tx.Exec(ctx, `INSERT INTO unit_accounts (account_id, unit_id, username, credential_version, created_at)
			VALUES ($1, $2, 'PROP001-DEP99', 0, $3)`, string(unsetAccountID), unsetUnitID, start)
		return e
	}))
	if _, err := repo.SignInUnit(ctx, UnitSignInRequest{
		SessionID: domain.SessionID(syntheticUUID(t)), TokenDigest: mustTokenDigest(t, "unset-tok"),
		CSRFBinding: syntheticDigest("unset-csrf"), AccountID: unsetAccountID,
		ExpectedCredentialVersion: 1, DeviceLinkID: domain.DeviceLinkID(syntheticUUID(t)),
		ClientHandleDigest: mustHandleDigest(t, "unset-handle"), DeviceLabel: "Phone",
	}); !errors.Is(err, domain.ErrCredentialMismatch) {
		t.Fatalf("unset password sign-in err = %v, want ErrCredentialMismatch", err)
	}

	// Missing account, blank label, invalid digests, and closed/wrong stay checks.
	if _, err := repo.SignInUnit(ctx, UnitSignInRequest{
		SessionID: domain.SessionID(syntheticUUID(t)), TokenDigest: mustTokenDigest(t, "missing-acct"),
		CSRFBinding: syntheticDigest("ma"), AccountID: domain.AccountID(syntheticUUID(t)),
		ExpectedCredentialVersion: 1, DeviceLinkID: domain.DeviceLinkID(syntheticUUID(t)),
		ClientHandleDigest: mustHandleDigest(t, "ma-h"), DeviceLabel: "Phone",
	}); !errors.Is(err, ErrUnitAccountNotFound) {
		t.Fatalf("missing account err = %v, want ErrUnitAccountNotFound", err)
	}
	if _, err := repo.SignInUnit(ctx, UnitSignInRequest{
		SessionID: domain.SessionID(syntheticUUID(t)), TokenDigest: mustTokenDigest(t, "blank-lbl"),
		CSRFBinding: syntheticDigest("bl"), AccountID: sessionTestAccount101,
		ExpectedCredentialVersion: 1, DeviceLinkID: domain.DeviceLinkID(syntheticUUID(t)),
		ClientHandleDigest: mustHandleDigest(t, "bl-h"), DeviceLabel: " \u00a0\t ",
	}); !errors.Is(err, ErrInvalidDeviceLabel) {
		t.Fatalf("blank label err = %v, want ErrInvalidDeviceLabel", err)
	}
	if _, err := repo.ListSignedInDevices(ctx, domain.AccountID(syntheticUUID(t)), sessionTestStay101A); !errors.Is(err, ErrUnitAccountNotFound) {
		t.Fatalf("list missing account err = %v, want ErrUnitAccountNotFound", err)
	}
	if _, err := repo.ListSignedInDevices(ctx, sessionTestAccount101, sessionTestStay102A); !errors.Is(err, domain.ErrStayMismatch) {
		t.Fatalf("list wrong stay err = %v, want ErrStayMismatch", err)
	}
	if _, err := repo.RevokeUnitSessions(ctx, RevokeUnitSessionsRequest{
		AccountID: sessionTestAccount101, ExpectedStayID: sessionTestStay102A, Reason: "admin_unit_sign_out",
	}); !errors.Is(err, domain.ErrStayMismatch) {
		t.Fatalf("revoke wrong stay err = %v, want ErrStayMismatch", err)
	}
}
