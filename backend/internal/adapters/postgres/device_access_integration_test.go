//go:build integration

package postgres

import (
	"errors"
	"fmt"
	"github.com/Franco-Benites/BH-Lisenhold/backend/internal/identity/application"
	"github.com/Franco-Benites/BH-Lisenhold/backend/internal/identity/domain"
	"testing"
	"time"
)

func TestDeviceAccessScopedRevocation(t *testing.T) {
	start := time.Now().UTC().Add(-time.Minute)
	ctx, db, sessions, _ := sessionFixture(t, start)
	seedSessionUnitsAndOwner(t, ctx, db, start)
	store, err := NewDeviceAccessRepository(db.Pool)
	if err != nil {
		t.Fatal(err)
	}
	create := func(account domain.AccountID, handle string) UnitSignInResult {
		t.Helper()
		res, err := sessions.SignInUnit(ctx, UnitSignInRequest{SessionID: domain.SessionID(syntheticUUID(t)), TokenDigest: mustTokenDigest(t, syntheticUUID(t)), CSRFBinding: syntheticDigest(syntheticUUID(t)), AccountID: account, ExpectedCredentialVersion: 1, DeviceLinkID: domain.DeviceLinkID(syntheticUUID(t)), ClientHandleDigest: mustHandleDigest(t, handle), DeviceLabel: "Phone", IssuedAt: start})
		if err != nil {
			t.Fatal(err)
		}
		return res
	}
	var credentialsBefore, stayBefore string
	if err := db.Pool.QueryRow(ctx, `SELECT (SELECT row_to_json(c)::text FROM unit_credentials c WHERE account_id=$1), (SELECT row_to_json(s)::text FROM stays s WHERE stay_id=$2)`, string(sessionTestAccount101), string(sessionTestStay101A)).Scan(&credentialsBefore, &stayBefore); err != nil {
		t.Fatal(err)
	}
	first := create(sessionTestAccount101, "phone-a")
	copy := create(sessionTestAccount101, "phone-a")
	second := create(sessionTestAccount101, "phone-b")
	peer := create(sessionTestAccount102, "phone-c")
	devices, err := store.ListDevices(ctx, string(sessionTestUnit101))
	if err != nil || len(devices) != 2 {
		t.Fatalf("devices %v, %v", devices, err)
	}
	if err = store.SignOutDevices(ctx, string(sessionTestUnit101), string(sessionTestStay102A), string(first.DeviceLink.ID), false); !errors.Is(err, application.ErrAccessStaleStay) {
		t.Fatalf("stale stay: %v", err)
	}
	if err = store.SignOutDevices(ctx, string(sessionTestUnit101), string(sessionTestStay101A), string(peer.DeviceLink.ID), false); !errors.Is(err, application.ErrAccessDeviceNotFound) {
		t.Fatalf("foreign device: %v", err)
	}
	if err = store.SignOutDevices(ctx, string(sessionTestUnit101), string(sessionTestStay101A), string(first.DeviceLink.ID), false); err != nil {
		t.Fatal(err)
	}
	if _, err = sessions.ResolveSessionByTokenDigest(ctx, first.Session.TokenDigest); !errors.Is(err, domain.ErrSessionRevoked) {
		t.Fatalf("revoked session remains usable: %v", err)
	}
	if _, err = sessions.ResolveSessionByTokenDigest(ctx, copy.Session.TokenDigest); !errors.Is(err, domain.ErrSessionRevoked) {
		t.Fatalf("second session on revoked link remains usable: %v", err)
	}
	if _, err = sessions.ResolveSessionByTokenDigest(ctx, second.Session.TokenDigest); err != nil {
		t.Fatalf("other device rejected: %v", err)
	}
	if _, err = sessions.ResolveSessionByTokenDigest(ctx, peer.Session.TokenDigest); err != nil {
		t.Fatalf("peer session rejected: %v", err)
	}
	devices, err = store.ListDevices(ctx, string(sessionTestUnit101))
	if err != nil || len(devices) != 1 || devices[0].DeviceID != string(second.DeviceLink.ID) {
		t.Fatalf("remaining %v, %v", devices, err)
	}
	var revoked, links, peerActive int
	err = db.Pool.QueryRow(ctx, `SELECT (SELECT count(*) FROM sessions WHERE account_id=$1 AND revoked_at IS NOT NULL),(SELECT count(*) FROM device_links WHERE account_id=$1 AND unlinked_at IS NULL),(SELECT count(*) FROM sessions WHERE account_id=$2 AND revoked_at IS NULL)`, string(sessionTestAccount101), string(sessionTestAccount102)).Scan(&revoked, &links, &peerActive)
	if err != nil || revoked != 2 || links != 2 || peerActive != 1 {
		t.Fatalf("state: %d %d %d %v", revoked, links, peerActive, err)
	}
	if err = store.SignOutDevices(ctx, string(sessionTestUnit101), string(sessionTestStay101A), "", true); err != nil {
		t.Fatal(err)
	}
	devices, err = store.ListDevices(ctx, string(sessionTestUnit101))
	if err != nil || len(devices) != 0 {
		t.Fatalf("all: %v %v", devices, err)
	}
	var credentialsAfter, stayAfter string
	if err := db.Pool.QueryRow(ctx, `SELECT (SELECT row_to_json(c)::text FROM unit_credentials c WHERE account_id=$1), (SELECT row_to_json(s)::text FROM stays s WHERE stay_id=$2)`, string(sessionTestAccount101), string(sessionTestStay101A)).Scan(&credentialsAfter, &stayAfter); err != nil {
		t.Fatal(err)
	}
	if credentialsAfter != credentialsBefore || stayAfter != stayBefore {
		t.Fatal("revocation changed the credential or stay")
	}
	if _, err = sessions.ResolveSessionByTokenDigest(ctx, second.Session.TokenDigest); !errors.Is(err, domain.ErrSessionRevoked) {
		t.Fatalf("all-device command did not revoke second device: %v", err)
	}
	if _, err = sessions.ResolveSessionByTokenDigest(ctx, peer.Session.TokenDigest); err != nil {
		t.Fatalf("all-device command revoked peer session: %v", err)
	}
	reconnected := create(sessionTestAccount101, "phone-a")
	if reconnected.DeviceLink.ID != first.DeviceLink.ID {
		t.Fatal("reconnection did not preserve device link")
	}
}

func TestDeviceAccessEventPagination(t *testing.T) {
	start := time.Now().UTC().Add(-time.Minute)
	ctx, db, _, _ := sessionFixture(t, start)
	seedSessionUnitsAndOwner(t, ctx, db, start)
	_, err := db.Pool.Exec(ctx, `INSERT INTO unit_sign_in_events(event_id,attempt_id,account_id,stay_id,occurred_at,source_ip,outcome) SELECT gen_random_uuid(),gen_random_uuid(),$1,$2,$3,'192.0.2.1','denied' FROM generate_series(1,51)`, string(sessionTestAccount101), string(sessionTestStay101A), start)
	if err != nil {
		t.Fatal(err)
	}
	store, err := NewDeviceAccessRepository(db.Pool)
	if err != nil {
		t.Fatal(err)
	}
	first, err := store.ListSignInEvents(ctx, string(sessionTestUnit101), "", "")
	if err != nil || len(first.Events) != 50 || first.NextCursor == nil {
		t.Fatalf("first page: %d %v", len(first.Events), err)
	}
	second, err := store.ListSignInEvents(ctx, string(sessionTestUnit101), "", *first.NextCursor)
	if err != nil || len(second.Events) != 1 || second.NextCursor != nil {
		t.Fatalf("second page: %d %v", len(second.Events), err)
	}
	for i := 1; i < len(first.Events); i++ {
		if first.Events[i-1].EventID <= first.Events[i].EventID {
			t.Fatalf("same-time events are not ordered by descending ID: %s <= %s", first.Events[i-1].EventID, first.Events[i].EventID)
		}
	}
	if second.Events[0].EventID >= first.Events[49].EventID {
		t.Fatal("duplicate event")
	}
	if _, err = store.ListSignInEvents(ctx, string(sessionTestUnit102), "", *first.NextCursor); !errors.Is(err, application.ErrInvalidSignIn) {
		t.Fatalf("foreign cursor: %v", err)
	}
	if _, err = store.ListSignInEvents(ctx, string(sessionTestUnit101), string(sessionTestStay101A), *first.NextCursor); !errors.Is(err, application.ErrInvalidSignIn) {
		t.Fatalf("different filter cursor: %v", err)
	}
	other, err := store.ListSignInEvents(ctx, string(sessionTestUnit102), "", "")
	if err != nil || len(other.Events) != 0 {
		t.Fatalf("peer events %d %v", len(other.Events), err)
	}
}

func TestDeviceAccessThrottleAudit(t *testing.T) {
	f := newLoginFixture(t)
	submit := func(unit, password, widget string) error {
		req := f.request(unit, widget)
		req.Password = []byte(password)
		_, err := f.auth.SignInUnit(f.ctx, application.UnitSignInRequest{SignInRequest: req, DeviceLabel: "Browser"})
		return err
	}
	for i := 0; i < 5; i++ {
		if err := submit("PROP001-DEP101", "wrong", fmt.Sprintf("fail-%d", i)); !errors.Is(err, application.ErrInvalidCredentials) {
			t.Fatalf("failure %d: %v", i, err)
		}
	}
	var limited *application.SignInLimitError
	if err := submit("PROP001-DEP101", "correct", "blocked"); !errors.As(err, &limited) {
		t.Fatalf("sixth attempt: %v", err)
	}
	if err := submit("PROP001-DEP102", "correct", "vacant"); !errors.Is(err, application.ErrUnitVacant) {
		t.Fatalf("vacancy: %v", err)
	}
	_, err := f.db.Pool.Exec(f.ctx, `INSERT INTO stays(stay_id,account_id,start_version,occupant_name,move_in_date,started_at) VALUES($1,$2,1,'Test','2026-12-01',$3)`, string(sessionTestStay102A), string(sessionTestAccount102), f.clock.Now())
	if err != nil {
		t.Fatal(err)
	}
	if err = submit("PROP001-DEP102", "correct", "peer"); err != nil {
		t.Fatalf("peer: %v", err)
	}
	var failures, throttled, vacant, sessions, links int
	err = f.db.Pool.QueryRow(f.ctx, `SELECT (SELECT count(*) FROM unit_sign_in_events WHERE account_id=$1 AND outcome='denied' AND stay_id=$3),(SELECT count(*) FROM unit_sign_in_events WHERE account_id=$1 AND outcome='throttled' AND stay_id=$3),(SELECT count(*) FROM unit_sign_in_events WHERE account_id=$2 AND outcome='vacant' AND stay_id IS NULL),(SELECT count(*) FROM sessions WHERE account_id=$1),(SELECT count(*) FROM device_links WHERE account_id=$1)`, string(sessionTestAccount101), string(sessionTestAccount102), string(sessionTestStay101A)).Scan(&failures, &throttled, &vacant, &sessions, &links)
	if err != nil || failures != 5 || throttled != 1 || vacant != 1 || sessions != 0 || links != 0 {
		t.Fatalf("audit %d %d %d %d %d: %v", failures, throttled, vacant, sessions, links, err)
	}
	attempts, err := NewAttemptRepository(f.db.Pool, DefaultLimitPolicy())
	if err != nil {
		t.Fatal(err)
	}
	_, err = attempts.CleanupExpired(f.ctx, f.clock.Now().Add(24*time.Hour))
	if err != nil {
		t.Fatal(err)
	}
	if n := countTable(t, f.ctx, f.db, "SELECT count(*) FROM unit_sign_in_events"); n != 8 {
		t.Fatalf("events after cleanup: %d", n)
	}
}
