//go:build integration

package postgres

import (
	"context"
	"crypto/subtle"
	"errors"
	"fmt"
	"net/netip"
	"testing"
	"time"

	"github.com/Franco-Benites/BH-Lisenhold/backend/internal/adapters/security"
	"github.com/Franco-Benites/BH-Lisenhold/backend/internal/identity/application"
	"github.com/Franco-Benites/BH-Lisenhold/backend/internal/identity/domain"
	"github.com/jackc/pgx/v5"
)

type testLoginPasswords struct {
	checks int
	after  func()
}

func (p *testLoginPasswords) Hash(context.Context, []byte) (application.PasswordVerifier, error) {
	return nil, errors.New("unused")
}

type loginFixture struct {
	ctx        context.Context
	db         *IdentityTestDB
	clock      *controllableClock
	auth       *application.AuthenticationService
	signIn     *application.SignInService
	completion application.CompletionDependencies
	sessions   *application.SessionService
	seed       []byte
	codes      []string
	passwords  *testLoginPasswords
	widget     *testLoginWidget
}

func newLoginFixture(t *testing.T) *loginFixture {
	t.Helper()
	ctx, db := accessFixture(t)
	now := time.Now().UTC().Truncate(time.Second)
	clock := newControllableClock(now)
	factors, err := NewFactorRepository(db.Pool)
	mustNoErr(t, err)
	factors.clock = clock.Now
	sessions, err := NewSessionRepositoryWithClock(db.Pool, clock.Now)
	mustNoErr(t, err)
	key := make([]byte, 32)
	for i := range key {
		key[i] = byte(i + 1)
	}
	seeds := security.NewTOTPSecretCipher("test", map[string][]byte{"test": key}, "authenticator")
	seed := []byte("synthetic-test-seed-1234")
	encrypted, err := seeds.Encrypt(ctx, testOwnerID, 1, seed)
	mustNoErr(t, err)
	start := now.Add(-time.Minute)
	id := domain.EnrollmentID(syntheticUUID(t))
	binding := syntheticDigest("login-fixture-binding")
	_, err = factors.BeginInitialEnrollment(ctx, BeginInitialEnrollmentRequest{
		ID: id, Subject: testOwnerID, PendingEncryptedSeed: encrypted, ProofBinding: binding,
		CreatedAt: start, ExpiresAt: start.Add(domain.EnrollmentWindow),
	})
	mustNoErr(t, err)
	issued := generateSyntheticCodes(t, ctx, testOwnerID, 1)
	step, err := domain.TOTPStep(start)
	mustNoErr(t, err)
	_, _, err = factors.ActivateInitialOwner(ctx, ActivateInitialOwnerRequest{
		EnrollmentID: id, Subject: testOwnerID, ProofBinding: binding, Email: testOwnerEmail,
		PasswordVerifier: testVerifier, ActivationStep: step, RecoveryCodes: issued.Records, Now: start,
	})
	mustNoErr(t, err)
	err = db.WithinTx(ctx, func(tx pgx.Tx) error {
		queries := []struct {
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
				VALUES ($1, $2, 1, 'Alex', '2026-12-01', $3)`, []any{string(sessionTestStay101A), string(sessionTestAccount101), start}},
		}
		for _, q := range queries {
			if _, err := tx.Exec(ctx, q.sql, q.args...); err != nil {
				return err
			}
		}
		return nil
	})
	mustNoErr(t, err)
	units, err := NewUnitIdentityRepository(db.Pool)
	mustNoErr(t, err)
	units.clock = clock.Now
	attempts, err := NewAttemptRepository(db.Pool, DefaultLimitPolicy())
	mustNoErr(t, err)
	store := NewLoginStore(factors, units, attempts)
	passwords := &testLoginPasswords{}
	widget := &testLoginWidget{valid: true}
	signIn, err := application.NewSignInService(application.SignInDependencies{
		Accounts: store, Attempts: store, Limits: store, Events: units, Passwords: passwords,
		Widget: widget, DummyVerifier: []byte("dummy"), Clock: clock.Now, Random: application.CryptoRandom,
	})
	mustNoErr(t, err)
	completion := application.CompletionDependencies{
		Factors: store, Seeds: seeds, Verifier: security.NewTOTPVerifier(6, 1),
		Recovery: security.MatchRecoveryForSignIn, Limits: NewProofLimitStore(attempts),
		Committer: NewLoginCommitStore(factors, sessions, attempts, units),
	}
	auth, err := application.NewAuthenticationService(signIn, completion)
	mustNoErr(t, err)
	sessionService, err := application.NewSessionService(NewSessionStore(sessions))
	mustNoErr(t, err)
	return &loginFixture{ctx: ctx, db: db, clock: clock, auth: auth, signIn: signIn, completion: completion, sessions: sessionService, seed: seed, codes: issued.Printable, passwords: passwords, widget: widget}
}

type delayedLoginCommitter struct {
	application.LoginCommitter
	clock *controllableClock
}

func (s delayedLoginCommitter) CompleteOwner(ctx context.Context, req application.OwnerCompletion) (time.Time, error) {
	issued, err := s.LoginCommitter.CompleteOwner(ctx, req)
	if err == nil {
		s.clock.Advance(5 * time.Second)
	}
	return issued, err
}

func (f *loginFixture) request(identifier, widget string) application.SignInRequest {
	return application.SignInRequest{Identifier: identifier, Password: []byte("correct"), WidgetToken: widget,
		ContextBinding: syntheticDigest("login-context"), Source: netip.MustParseAddr("192.0.2.1")}
}

func TestOwnerSignInConsumesProofAndAttemptAtomically(t *testing.T) {
	f := newLoginFixture(t)
	challenge, err := f.auth.StartAdministrator(f.ctx, f.request(testOwnerEmail, "admin-one"))
	mustNoErr(t, err)
	if n := countTable(t, f.ctx, f.db, "SELECT count(*) FROM sessions"); n != 0 {
		t.Fatal("password granted a session")
	}
	sub := application.FactorSubmission{AttemptID: challenge.AttemptID, ContextBinding: syntheticDigest("login-context"),
		Method: "totp", Code: syntheticTOTP(t, f.seed, f.clock.Now()), Source: netip.MustParseAddr("192.0.2.1")}
	wrongContext := sub
	wrongContext.ContextBinding = syntheticDigest("other-context")
	if _, err := f.auth.CompleteAdministrator(f.ctx, wrongContext); !errors.Is(err, application.ErrInvalidChallenge) {
		t.Fatalf("unbound challenge: %v", err)
	}
	view, err := f.auth.CompleteAdministrator(f.ctx, sub)
	mustNoErr(t, err)
	if view.Token == "" || view.CSRF == "" || view.ReplacementProof == "" || view.IdleExpiresAt == nil {
		t.Fatal("missing owner session")
	}
	if _, err := f.auth.CompleteAdministrator(f.ctx, sub); err == nil {
		t.Fatal("challenge replay accepted")
	}
	second, err := f.auth.StartAdministrator(f.ctx, f.request(testOwnerEmail, "admin-two"))
	mustNoErr(t, err)
	sub.AttemptID = second.AttemptID
	if _, err := f.auth.CompleteAdministrator(f.ctx, sub); !errors.Is(err, application.ErrFactorRejected) {
		t.Fatalf("TOTP replay: %v", err)
	}
	third, err := f.auth.StartAdministrator(f.ctx, f.request(testOwnerEmail, "admin-three"))
	mustNoErr(t, err)
	fourth, err := f.auth.StartAdministrator(f.ctx, f.request(testOwnerEmail, "admin-four"))
	mustNoErr(t, err)
	results := make(chan error, 2)
	for _, id := range []domain.AttemptID{third.AttemptID, fourth.AttemptID} {
		go func(id domain.AttemptID) {
			_, err := f.auth.CompleteAdministrator(f.ctx, application.FactorSubmission{
				AttemptID: id, ContextBinding: syntheticDigest("login-context"), Method: "recovery", Code: f.codes[0],
				Source: netip.MustParseAddr("192.0.2.2"),
			})
			results <- err
		}(id)
	}
	success, rejected := 0, 0
	for i := 0; i < 2; i++ {
		err := <-results
		if err == nil {
			success++
		} else if errors.Is(err, application.ErrFactorRejected) {
			rejected++
		} else {
			t.Fatalf("recovery: %v", err)
		}
	}
	if success != 1 || rejected != 1 {
		t.Fatalf("success=%d rejected=%d", success, rejected)
	}
	if n := countTable(t, f.ctx, f.db, "SELECT count(*) FROM sessions WHERE role = 'admin'"); n != 2 {
		t.Fatalf("sessions=%d", n)
	}
	if n := countTable(t, f.ctx, f.db, "SELECT count(*) FROM replacement_authorizations"); n != 2 {
		t.Fatalf("proofs=%d", n)
	}
}

func TestOwnerFactorLimitSharedAcrossChallengesAndMethods(t *testing.T) {
	f := newLoginFixture(t)
	for i := 0; i < 6; i++ {
		challenge, err := f.auth.StartAdministrator(f.ctx, f.request(testOwnerEmail, fmt.Sprintf("widget-%d", i)))
		mustNoErr(t, err)
		method := "totp"
		if i%2 == 1 {
			method = "recovery"
		}
		code := "invalid"
		if i == 5 {
			method, code = "recovery", f.codes[0]
		}
		_, err = f.auth.CompleteAdministrator(f.ctx, application.FactorSubmission{
			AttemptID: challenge.AttemptID, ContextBinding: syntheticDigest("login-context"),
			Method: method, Code: code, Source: netip.MustParseAddr(fmt.Sprintf("192.0.2.%d", i+1)),
		})
		if i < 5 && !errors.Is(err, application.ErrFactorRejected) {
			t.Fatalf("failure %d: %v", i, err)
		}
		if i == 5 && !errors.Is(err, application.ErrTryLater) {
			t.Fatalf("limit: %v", err)
		}
	}
	if n := countTable(t, f.ctx, f.db, "SELECT count(*) FROM recovery_codes WHERE used_at IS NOT NULL"); n != 0 {
		t.Fatal("throttled request spent a recovery code")
	}
}

func TestUnitSignInVacancyAndDeviceReuse(t *testing.T) {
	f := newLoginFixture(t)
	signIn := func(name, widget, password, handle string) (application.BrowserSession, error) {
		req := f.request(name, widget)
		req.Password = []byte(password)
		return f.auth.SignInUnit(f.ctx, application.UnitSignInRequest{SignInRequest: req, ClientHandle: handle, DeviceLabel: "Browser"})
	}
	if _, err := signIn("PROP001-DEP102", "vacant-wrong", "wrong", ""); !errors.Is(err, application.ErrInvalidCredentials) {
		t.Fatalf("wrong vacant credential: %v", err)
	}
	if _, err := signIn("PROP001-DEP102", "vacant-right", "correct", ""); !errors.Is(err, application.ErrUnitVacant) {
		t.Fatalf("verified vacancy: %v", err)
	}
	if n := countTable(t, f.ctx, f.db, "SELECT count(*) FROM device_links"); n != 0 {
		t.Fatal("denial created a device")
	}
	first, err := signIn("PROP001-DEP101", "unit-one", "correct", "")
	mustNoErr(t, err)
	if first.Unit.Username != "PROP001-DEP101" || subtle.ConstantTimeCompare([]byte(first.Unit.Greeting), []byte("Alex")) != 1 {
		t.Fatal("incorrect unit view")
	}
	second, err := signIn("PROP001-DEP101", "unit-two", "correct", first.ClientHandle)
	mustNoErr(t, err)
	if second.ClientHandle != first.ClientHandle || second.Token == first.Token {
		t.Fatal("device or session reuse mismatch")
	}
	if n := countTable(t, f.ctx, f.db, "SELECT count(*) FROM device_links"); n != 1 {
		t.Fatalf("links=%d", n)
	}
	if n := countTable(t, f.ctx, f.db, "SELECT count(*) FROM unit_sign_in_events"); n != 4 {
		t.Fatalf("events=%d", n)
	}
}

func TestUnitFailureEventsUseCurrentStayEvenAfterDisconnect(t *testing.T) {
	f := newLoginFixture(t)
	ctx, cancel := context.WithCancel(f.ctx)
	f.widget.after, f.widget.err = cancel, errors.New("synthetic provider outage")
	_, err := f.auth.SignInUnit(ctx, application.UnitSignInRequest{
		SignInRequest: f.request("PROP001-DEP101", "disconnected-widget"), DeviceLabel: "Browser",
	})
	if !errors.Is(err, application.ErrVerificationUnavailable) {
		t.Fatalf("provider outage: %v", err)
	}
	var stay string
	mustNoErr(t, f.db.Pool.QueryRow(f.ctx, `SELECT stay_id::text FROM unit_sign_in_events
		WHERE account_id = $1 AND outcome = 'verification_unavailable'`, string(sessionTestAccount101)).Scan(&stay))
	if stay != string(sessionTestStay101A) {
		t.Fatalf("attributed stay = %s", stay)
	}
	if n := countTable(t, f.ctx, f.db, "SELECT count(*) FROM account_limit_samples WHERE state = 'in_flight'"); n != 0 {
		t.Fatal("disconnected request retained its reservation")
	}
}

func TestDisconnectedWrongPasswordAndFactorReleaseReservations(t *testing.T) {
	f := newLoginFixture(t)
	ctx, cancel := context.WithCancel(f.ctx)
	f.passwords.after = cancel
	req := f.request("PROP001-DEP101", "disconnected-password")
	req.Password = []byte("wrong")
	_, err := f.auth.SignInUnit(ctx, application.UnitSignInRequest{SignInRequest: req, DeviceLabel: "Browser"})
	if !errors.Is(err, application.ErrInvalidCredentials) {
		t.Fatalf("wrong password: %v", err)
	}
	f.passwords.after = nil
	challenge, err := f.auth.StartAdministrator(f.ctx, f.request(testOwnerEmail, "factor-disconnect"))
	mustNoErr(t, err)
	ctx, cancel = context.WithCancel(f.ctx)
	completion := f.completion
	completion.Recovery = func(string, []domain.RecoveryCode) (int, bool, error) {
		cancel()
		return 0, false, nil
	}
	auth, err := application.NewAuthenticationService(f.signIn, completion)
	mustNoErr(t, err)
	_, err = auth.CompleteAdministrator(ctx, application.FactorSubmission{
		AttemptID: challenge.AttemptID, ContextBinding: syntheticDigest("login-context"),
		Method: "recovery", Code: "wrong", Source: netip.MustParseAddr("192.0.2.1"),
	})
	if !errors.Is(err, application.ErrFactorRejected) {
		t.Fatalf("wrong factor: %v", err)
	}
	if n := countTable(t, f.ctx, f.db, "SELECT count(*) FROM account_limit_samples WHERE state = 'in_flight'"); n != 0 {
		t.Fatal("disconnected requests retained reservations")
	}
	if n := countTable(t, f.ctx, f.db, "SELECT count(*) FROM account_limit_samples WHERE state = 'failed'"); n != 2 {
		t.Fatalf("recorded failures = %d", n)
	}
}

func TestUnitSignInRechecksCredentialAndStayAfterPassword(t *testing.T) {
	f := newLoginFixture(t)
	f.passwords.after = func() {
		f.passwords.after = nil
		err := f.db.WithinTx(f.ctx, func(tx pgx.Tx) error {
			closeStayForTestTx(t, f.ctx, tx, sessionTestAccount101, sessionTestStay101A, 1, 2, f.clock.Now(), "2026-12-20")
			return nil
		})
		mustNoErr(t, err)
	}
	_, err := f.auth.SignInUnit(f.ctx, application.UnitSignInRequest{
		SignInRequest: f.request("PROP001-DEP101", "unit-race"), DeviceLabel: "Browser",
	})
	if !errors.Is(err, application.ErrInvalidCredentials) {
		t.Fatalf("stale credential: %v", err)
	}
	if n := countTable(t, f.ctx, f.db, "SELECT count(*) FROM sessions"); n != 0 {
		t.Fatal("stale credential created a session")
	}
	if n := countTable(t, f.ctx, f.db, "SELECT count(*) FROM device_links"); n != 0 {
		t.Fatal("stale credential created a device")
	}
	if n := countTable(t, f.ctx, f.db, "SELECT count(*) FROM unit_sign_in_events WHERE outcome = 'denied'"); n != 1 {
		t.Fatal("stale credential was not attributed")
	}
}

func TestOwnerSessionProofAndAttemptRollBackTogether(t *testing.T) {
	f := newLoginFixture(t)
	_, err := f.db.Pool.Exec(f.ctx, `CREATE FUNCTION reject_replacement_proof() RETURNS trigger LANGUAGE plpgsql AS $$
		BEGIN RAISE EXCEPTION 'synthetic failure'; END $$;
		CREATE TRIGGER reject_replacement_proof BEFORE INSERT ON replacement_authorizations
		FOR EACH ROW EXECUTE FUNCTION reject_replacement_proof()`)
	mustNoErr(t, err)
	t.Cleanup(func() {
		_, err := f.db.Pool.Exec(context.Background(), "DROP TRIGGER reject_replacement_proof ON replacement_authorizations; DROP FUNCTION reject_replacement_proof()")
		if err != nil {
			t.Errorf("remove synthetic trigger: %v", err)
		}
	})
	challenge, err := f.auth.StartAdministrator(f.ctx, f.request(testOwnerEmail, "rollback-widget"))
	mustNoErr(t, err)
	_, err = f.auth.CompleteAdministrator(f.ctx, application.FactorSubmission{
		AttemptID: challenge.AttemptID, ContextBinding: syntheticDigest("login-context"), Method: "recovery", Code: f.codes[0],
		Source: netip.MustParseAddr("192.0.2.1"),
	})
	if !errors.Is(err, application.ErrIdentityUnavailable) {
		t.Fatalf("commit failure: %v", err)
	}
	if n := countTable(t, f.ctx, f.db, "SELECT count(*) FROM sessions"); n != 0 {
		t.Fatal("failed commit created a session")
	}
	if n := countTable(t, f.ctx, f.db, "SELECT count(*) FROM recovery_codes WHERE used_at IS NOT NULL"); n != 0 {
		t.Fatal("failed commit spent recovery proof")
	}
	if n := countTable(t, f.ctx, f.db, "SELECT count(*) FROM sign_in_attempts WHERE state = 'success'"); n != 0 {
		t.Fatal("failed commit completed the attempt")
	}
}

func TestUnitSessionAndEventRollBackTogether(t *testing.T) {
	f := newLoginFixture(t)
	_, err := f.db.Pool.Exec(f.ctx, `CREATE FUNCTION reject_success_event() RETURNS trigger LANGUAGE plpgsql AS $$
		BEGIN IF NEW.outcome = 'success' THEN RAISE EXCEPTION 'synthetic failure'; END IF; RETURN NEW; END $$;
		CREATE TRIGGER reject_success_event BEFORE INSERT ON unit_sign_in_events
		FOR EACH ROW EXECUTE FUNCTION reject_success_event()`)
	mustNoErr(t, err)
	t.Cleanup(func() {
		_, err := f.db.Pool.Exec(context.Background(), "DROP TRIGGER reject_success_event ON unit_sign_in_events; DROP FUNCTION reject_success_event()")
		if err != nil {
			t.Errorf("remove synthetic trigger: %v", err)
		}
	})
	_, err = f.auth.SignInUnit(f.ctx, application.UnitSignInRequest{
		SignInRequest: f.request("PROP001-DEP101", "event-rollback"), DeviceLabel: "Browser",
	})
	if !errors.Is(err, application.ErrIdentityUnavailable) {
		t.Fatalf("event failure: %v", err)
	}
	if n := countTable(t, f.ctx, f.db, "SELECT count(*) FROM sessions"); n != 0 {
		t.Fatal("failed event created a session")
	}
	if n := countTable(t, f.ctx, f.db, "SELECT count(*) FROM device_links"); n != 0 {
		t.Fatal("failed event created a link")
	}
	if n := countTable(t, f.ctx, f.db, "SELECT count(*) FROM unit_sign_in_events WHERE outcome = 'overloaded'"); n != 1 {
		t.Fatal("failed event did not record the terminal outcome")
	}
}

func TestSessionServiceRechecksIdleRolesAndIndependentSignOut(t *testing.T) {
	f := newLoginFixture(t)
	challenge, err := f.auth.StartAdministrator(f.ctx, f.request(testOwnerEmail, "owner-session"))
	mustNoErr(t, err)
	admin, err := f.auth.CompleteAdministrator(f.ctx, application.FactorSubmission{
		AttemptID: challenge.AttemptID, ContextBinding: syntheticDigest("login-context"), Method: "recovery", Code: f.codes[0],
		Source: netip.MustParseAddr("192.0.2.1"),
	})
	mustNoErr(t, err)
	unitReq := application.UnitSignInRequest{SignInRequest: f.request("PROP001-DEP101", "unit-session-one"), DeviceLabel: "Browser"}
	unit, err := f.auth.SignInUnit(f.ctx, unitReq)
	mustNoErr(t, err)
	unitReq.WidgetToken = "unit-session-two"
	other, err := f.auth.SignInUnit(f.ctx, unitReq)
	mustNoErr(t, err)
	start := f.clock.Now()
	f.clock.Advance(40 * time.Minute)
	view, err := f.sessions.Current(f.ctx, admin.Token)
	mustNoErr(t, err)
	if view.CSRF != admin.CSRF || view.IdleExpiresAt == nil || !view.IdleExpiresAt.Equal(start.Add(time.Hour)) {
		t.Fatal("read changed the deadline or CSRF binding")
	}
	if err := application.CheckCSRF(view, unit.CSRF); !errors.Is(err, application.ErrInvalidCSRF) {
		t.Fatal("accepted another session's CSRF")
	}
	_, err = f.sessions.RecordAdministratorAction(f.ctx, admin.Token)
	mustNoErr(t, err)
	f.clock.Set(start.Add(100 * time.Minute))
	if _, err := f.sessions.RequireAdministrator(f.ctx, admin.Token); !errors.Is(err, application.ErrSessionRequired) {
		t.Fatalf("expired owner: %v", err)
	}
	f.clock.Set(start.AddDate(0, 4, 0))
	if _, err := f.sessions.ResolveCurrentStay(f.ctx, unit.Token); err != nil {
		t.Fatalf("long-lived unit: %v", err)
	}
	if _, err := f.sessions.RequireAdministrator(f.ctx, unit.Token); !errors.Is(err, application.ErrForbidden) {
		t.Fatalf("unit role: %v", err)
	}
	mustNoErr(t, f.sessions.SignOut(f.ctx, unit.Token))
	if _, err := f.sessions.Current(f.ctx, unit.Token); !errors.Is(err, application.ErrSessionRequired) {
		t.Fatalf("revoked copy: %v", err)
	}
	if _, err := f.sessions.ResolveCurrentStay(f.ctx, other.Token); err != nil {
		t.Fatalf("peer session: %v", err)
	}
}

func TestOwnerSessionDeadlineUsesCommittedIssueTime(t *testing.T) {
	f := newLoginFixture(t)
	completion := f.completion
	completion.Committer = delayedLoginCommitter{LoginCommitter: completion.Committer, clock: f.clock}
	auth, err := application.NewAuthenticationService(f.signIn, completion)
	mustNoErr(t, err)
	challenge, err := auth.StartAdministrator(f.ctx, f.request(testOwnerEmail, "delayed-owner"))
	mustNoErr(t, err)
	view, err := auth.CompleteAdministrator(f.ctx, application.FactorSubmission{
		AttemptID: challenge.AttemptID, ContextBinding: syntheticDigest("login-context"), Method: "recovery", Code: f.codes[0],
		Source: netip.MustParseAddr("192.0.2.1"),
	})
	mustNoErr(t, err)
	current, err := f.sessions.Current(f.ctx, view.Token)
	mustNoErr(t, err)
	if view.IdleExpiresAt == nil || current.IdleExpiresAt == nil || !view.IdleExpiresAt.Equal(*current.IdleExpiresAt) {
		t.Fatal("response deadline differs from the committed session")
	}
}
func (p *testLoginPasswords) Verify(_ context.Context, password []byte, verifier application.PasswordVerifier) (bool, error) {
	p.checks++
	if p.after != nil {
		p.after()
	}
	return string(password) == "correct" && (string(verifier) == testVerifier ||
		string(verifier) == "verifier-101-v1" || string(verifier) == "verifier-102-v1"), nil
}

type testLoginWidget struct {
	checks int
	err    error
	valid  bool
	after  func()
}

func (w *testLoginWidget) Verify(context.Context, domain.AttemptID, application.SignInForm, string) (bool, error) {
	w.checks++
	if w.after != nil {
		w.after()
	}
	return w.valid, w.err
}

func TestSharedLoginLimitsBeforeVerification(t *testing.T) {
	ctx, db := accessFixture(t)
	now := time.Now().UTC().Truncate(time.Second)
	seedSessionUnitsAndOwner(t, ctx, db, now.Add(-time.Minute))
	factors, err := NewFactorRepository(db.Pool)
	mustNoErr(t, err)
	units, err := NewUnitIdentityRepository(db.Pool)
	mustNoErr(t, err)
	attempts, err := NewAttemptRepository(db.Pool, DefaultLimitPolicy())
	mustNoErr(t, err)
	store := NewLoginStore(factors, units, attempts)
	passwords, widget := &testLoginPasswords{}, &testLoginWidget{valid: true}
	service, err := application.NewSignInService(application.SignInDependencies{
		Accounts: store, Attempts: store, Limits: store, Events: units, Passwords: passwords, Widget: widget,
		DummyVerifier: []byte("dummy"), Clock: func() time.Time { return now }, Random: application.CryptoRandom,
	})
	mustNoErr(t, err)
	req := application.SignInRequest{Identifier: testOwnerEmail, Password: []byte("wrong"), ContextBinding: syntheticDigest("pre-auth"),
		Source: netip.MustParseAddr("192.0.2.1")}
	for i := 0; i < 5; i++ {
		req.WidgetToken = fmt.Sprintf("widget-%d", i)
		if _, err := service.StartAdministrator(ctx, req); !errors.Is(err, application.ErrInvalidCredentials) {
			t.Fatalf("wrong password %d: %v", i, err)
		}
	}
	req.WidgetToken, req.Password = "widget-6", []byte("correct")
	_, err = service.StartAdministrator(ctx, req)
	var limited *application.SignInLimitError
	if !errors.As(err, &limited) || limited.RetryAfter <= 0 {
		t.Fatalf("limit: %v", err)
	}
	if widget.checks != 5 || passwords.checks != 5 {
		t.Fatal("throttled request performed verification")
	}
	req.Identifier, req.WidgetToken = "unknown@example.test", "widget-unknown"
	if _, err := service.StartAdministrator(ctx, req); !errors.Is(err, application.ErrInvalidCredentials) {
		t.Fatalf("unknown identifier: %v", err)
	}
	widget.err = errors.New("provider unavailable")
	req.Identifier, req.WidgetToken = testOwnerEmail, "widget-outage"
	now = now.Add(15 * time.Minute)
	if _, err := service.StartAdministrator(ctx, req); !errors.Is(err, application.ErrVerificationUnavailable) {
		t.Fatalf("provider failure: %v", err)
	}
	widget.err, req.WidgetToken = nil, "widget-outage"
	if _, err := service.StartAdministrator(ctx, req); !errors.Is(err, application.ErrVerificationFailed) {
		t.Fatalf("replayed widget: %v", err)
	}
	req.WidgetToken = "widget-fresh"
	challenge, err := service.StartAdministrator(ctx, req)
	mustNoErr(t, err)
	if challenge.AttemptID == "" {
		t.Fatal("missing challenge")
	}
}
