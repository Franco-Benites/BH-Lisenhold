//go:build integration

package postgres

import (
	"context"
	"errors"
	"fmt"
	"testing"
	"time"

	"github.com/Franco-Benites/BH-Lisenhold/backend/internal/adapters/security"
	"github.com/Franco-Benites/BH-Lisenhold/backend/internal/identity/application"
	"github.com/Franco-Benites/BH-Lisenhold/backend/internal/identity/domain"
	"github.com/jackc/pgx/v5"
)

// capacityWidget is a stateless verification substitute for the local test.
type capacityWidget struct{}

func (capacityWidget) Verify(context.Context, domain.AttemptID, application.SignInForm, string) (bool, error) {
	return true, nil
}

func TestConcurrentSignInAndFullPasswordHistoryShareCapacity(t *testing.T) {
	f := newLoginFixture(t)
	ctx := f.ctx
	work := security.NewCredentials(2, 8, 20*time.Second)
	current, err := work.Hash(ctx, []byte("correct"))
	mustNoErr(t, err)
	defer clear(current)
	first, err := work.Hash(ctx, []byte("retired-one"))
	mustNoErr(t, err)
	defer clear(first)
	const unit103 domain.UnitID = "00000000-0000-4000-8000-000000000103"
	const unit104 domain.UnitID = "00000000-0000-4000-8000-000000000104"
	const account103 domain.AccountID = "00000000-0000-4000-8000-000000000003"
	const account104 domain.AccountID = "00000000-0000-4000-8000-000000000004"
	keys := map[string][]byte{"test": make([]byte, 32)}
	cipher := security.NewUnitPasswordCipher("test", keys, "unit-password")
	sealed103, err := cipher.Encrypt(ctx, account103, 1, []byte("retired-one"))
	mustNoErr(t, err)
	defer clear(sealed103)
	sealed104, err := cipher.Encrypt(ctx, account104, 1, []byte("correct"))
	mustNoErr(t, err)
	defer clear(sealed104)
	err = f.db.WithinTx(ctx, func(tx pgx.Tx) error {
		statements := []struct {
			sql  string
			args []any
		}{
			{`INSERT INTO rental_units (id) VALUES ($1),($2)`, []any{unit103, unit104}},
			{`INSERT INTO unit_accounts (account_id, unit_id, username, credential_version, created_at)
				VALUES ($1,$2,'PROP001-DEP103',1,$5),($3,$4,'PROP001-DEP104',1,$5)`,
				[]any{account103, unit103, account104, unit104, f.clock.Now().Add(-time.Minute)}},
			{`INSERT INTO unit_credentials (account_id, version, password_verifier, encrypted_password, assigned_at)
				VALUES ($1,1,$2,$3,$7),($4,1,$5,$6,$7)`,
				[]any{account103, first, sealed103, account104, current, sealed104, f.clock.Now().Add(-time.Minute)}},
			{`INSERT INTO stays (stay_id, account_id, start_version, occupant_name, move_in_date, started_at)
				VALUES ($1,$2,1,'Jordan','2026-12-01',$3)`,
				[]any{domain.StayID(syntheticUUID(t)), account104, f.clock.Now().Add(-time.Minute)}},
		}
		for _, statement := range statements {
			if _, err := tx.Exec(ctx, statement.sql, statement.args...); err != nil {
				return err
			}
		}
		return nil
	})
	mustNoErr(t, err)
	factors, err := NewFactorRepository(f.db.Pool)
	mustNoErr(t, err)
	units, err := NewUnitIdentityRepositoryWithClock(f.db.Pool, f.clock.Now)
	mustNoErr(t, err)
	attempts, err := NewAttemptRepository(f.db.Pool, DefaultLimitPolicy())
	mustNoErr(t, err)
	store := NewLoginStore(factors, units, attempts)
	signIn, err := application.NewSignInService(application.SignInDependencies{
		Accounts: store, Attempts: store, Limits: store, Events: units, Passwords: work,
		Widget: capacityWidget{}, DummyVerifier: current, Clock: f.clock.Now, Random: application.CryptoRandom,
	})
	mustNoErr(t, err)
	auth, err := application.NewAuthenticationService(signIn, f.completion)
	mustNoErr(t, err)
	sessions, err := NewSessionRepositoryWithClock(f.db.Pool, f.clock.Now)
	mustNoErr(t, err)
	owner, err := sessions.CreateAdministratorSession(ctx, CreateAdminSessionRequest{
		SessionID: domain.SessionID(syntheticUUID(t)), TokenDigest: mustTokenDigest(t, "capacity-owner"),
		CSRFBinding: syntheticDigest("capacity-owner-csrf"), AdminID: testOwnerID, ExpectedGeneration: 1,
	})
	mustNoErr(t, err)
	change := application.CredentialService{
		Store: CredentialStore{Pool: f.db.Pool, Clock: f.clock.Now}, Passwords: work, Cipher: cipher,
		Clock: f.clock.Now, Random: application.CryptoRandom,
	}
	actor := domain.AdministratorPrincipal{AdministratorID: testOwnerID, SessionID: owner.ID}
	assignedAt := func() time.Time {
		t.Helper()
		var value time.Time
		mustNoErr(t, f.db.Pool.QueryRow(ctx, `SELECT assigned_at FROM unit_credentials WHERE account_id=$1`, account103).Scan(&value))
		return value
	}
	err = change.Change(ctx, application.CredentialCommand{
		Actor: actor, UnitID: unit103, ExpectedVersion: 1, NewPassword: []byte("retired-two"),
	})
	mustNoErr(t, err)
	firstAssignment := assignedAt()
	err = change.Change(ctx, application.CredentialCommand{
		Actor: actor, UnitID: unit103, ExpectedVersion: 2, NewPassword: []byte("correct"), OccupantName: "Alex",
	})
	mustNoErr(t, err)
	secondAssignment := assignedAt()
	if !secondAssignment.After(firstAssignment) {
		t.Fatalf("second assignment time %v did not follow %v", secondAssignment, firstAssignment)
	}
	history, err := change.Store.LoadCredentials(ctx, unit103)
	mustNoErr(t, err)
	if len(history.Stays) != 1 || len(history.Retired) != 2 {
		t.Fatal("expected one stay and two retired verifiers")
	}
	stayID := history.Stays[0].ID
	type result struct {
		name    string
		elapsed time.Duration
		err     error
	}
	start := make(chan struct{})
	results := make(chan result, 3)
	for i := 0; i < 2; i++ {
		go func(i int) {
			<-start
			began := time.Now()
			_, err := auth.SignInUnit(ctx, application.UnitSignInRequest{
				SignInRequest: f.request("PROP001-DEP104", fmt.Sprintf("capacity-widget-%d", i)),
				DeviceLabel:   fmt.Sprintf("capacity-device-%d", i),
			})
			results <- result{"sign-in", time.Since(began), err}
		}(i)
	}
	go func() {
		<-start
		began := time.Now()
		err := change.Change(ctx, application.CredentialCommand{
			Actor: actor, UnitID: unit103, ExpectedVersion: 3, NewPassword: []byte("new synthetic password"),
			StayID: stayID, ConfirmEnd: true,
		})
		results <- result{"full history and closure", time.Since(began), err}
	}()
	close(start)
	for i := 0; i < 3; i++ {
		r := <-results
		t.Logf("%s latency=%s", r.name, r.elapsed)
		if r.err != nil {
			t.Errorf("%s: %v", r.name, r.err)
		}
	}
	var version, active, peerSessions int
	err = f.db.Pool.QueryRow(ctx, `SELECT credential_version,
		(SELECT count(*) FROM stays WHERE account_id=$1 AND closed_at IS NULL),
		(SELECT count(*) FROM sessions WHERE account_id=$2 AND revoked_at IS NULL)
		FROM unit_accounts WHERE account_id=$1`, account103, account104).Scan(&version, &active, &peerSessions)
	mustNoErr(t, err)
	if version != 4 || active != 0 || peerSessions != 2 {
		t.Fatalf("version=%d active=%d peer sessions=%d", version, active, peerSessions)
	}
	thirdAssignment := assignedAt()
	if !thirdAssignment.After(secondAssignment) {
		t.Fatalf("third assignment time %v did not follow %v", thirdAssignment, secondAssignment)
	}
}

func TestPasswordCapacityOverloadDoesNotCountFailureOrPartiallyChangeUnit(t *testing.T) {
	f := newLoginFixture(t)
	ctx := f.ctx
	pool := security.NewPasswordWorkPool(1, 0, 20*time.Second)
	passwords := security.NewCredentialsWithPool(pool)
	entered := make(chan struct{})
	release := make(chan struct{})
	workDone := make(chan error, 1)
	go func() {
		workDone <- pool.Run(ctx, func() error {
			close(entered)
			<-release
			return nil
		})
	}()
	<-entered
	defer func() {
		close(release)
		if err := <-workDone; err != nil {
			t.Errorf("release held password work: %v", err)
		}
	}()

	units, err := NewUnitIdentityRepositoryWithClock(f.db.Pool, f.clock.Now)
	mustNoErr(t, err)
	attempts, err := NewAttemptRepository(f.db.Pool, DefaultLimitPolicy())
	mustNoErr(t, err)
	store := NewLoginStore(nil, units, attempts)
	signIn, err := application.NewSignInService(application.SignInDependencies{
		Accounts: store, Attempts: store, Limits: store, Events: units,
		Passwords: passwords, Widget: capacityWidget{}, DummyVerifier: []byte("synthetic-dummy"),
		Clock: f.clock.Now, Random: application.CryptoRandom,
	})
	mustNoErr(t, err)
	auth, err := application.NewAuthenticationService(signIn, f.completion)
	mustNoErr(t, err)
	_, err = auth.SignInUnit(ctx, application.UnitSignInRequest{
		SignInRequest: f.request("PROP001-DEP101", "capacity-overload-widget"), DeviceLabel: "Browser",
	})
	if !errors.Is(err, application.ErrIdentityUnavailable) {
		t.Fatalf("saturated sign-in: got %v, want unavailable", err)
	}

	var version, credentials, openStays, sessions, devices int
	err = f.db.Pool.QueryRow(ctx, `SELECT credential_version,
		(SELECT count(*) FROM unit_credentials WHERE account_id=$1),
		(SELECT count(*) FROM stays WHERE account_id=$1 AND closed_at IS NULL),
		(SELECT count(*) FROM sessions WHERE account_id=$1 AND revoked_at IS NULL),
		(SELECT count(*) FROM device_links WHERE account_id=$1)
		FROM unit_accounts WHERE account_id=$1`, sessionTestAccount101).Scan(&version, &credentials, &openStays, &sessions, &devices)
	mustNoErr(t, err)
	if version != 1 || credentials != 1 || openStays != 1 || sessions != 0 || devices != 0 {
		t.Fatalf("capacity failure partially changed unit: version=%d credentials=%d open stays=%d sessions=%d devices=%d",
			version, credentials, openStays, sessions, devices)
	}

	key := domain.PasswordLimitKey(domain.RoleUnit, "PROP001-DEP101")
	var failed, inFlight, overloadedEvents int
	err = f.db.Pool.QueryRow(ctx, `SELECT
		(SELECT count(*) FROM account_limit_samples WHERE subject_digest=$1 AND stage='password' AND state='failed'),
		(SELECT count(*) FROM account_limit_samples WHERE subject_digest=$1 AND stage='password' AND state='in_flight'),
		(SELECT count(*) FROM unit_sign_in_events WHERE account_id=$2 AND outcome='overloaded')`, key, sessionTestAccount101).Scan(&failed, &inFlight, &overloadedEvents)
	mustNoErr(t, err)
	if failed != 0 || inFlight != 0 || overloadedEvents != 1 {
		t.Fatalf("capacity accounting: failures=%d reservations=%d overloaded events=%d", failed, inFlight, overloadedEvents)
	}
}
