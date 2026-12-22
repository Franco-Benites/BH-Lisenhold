//go:build integration

package postgres

import (
	"context"
	"testing"
	"time"
)

func accessFixture(t *testing.T) (context.Context, *IdentityTestDB) {
	t.Helper()
	ctx, cancel := context.WithTimeout(context.Background(), 30*time.Second)
	t.Cleanup(cancel)
	return ctx, openIdentityFixture(t, ctx)
}

const adminLogin = `
	INSERT INTO sessions (session_id, token_digest, csrf_binding, role, admin_id, issued_at, last_action_at)
	SELECT gen_random_uuid(), 'admin-token', 'binding', 'admin', admin_id, now(), now() FROM administrators;`

const unitLogin = `
	INSERT INTO sessions (session_id, token_digest, csrf_binding, role, account_id, stay_id, credential_version, device_link_id, issued_at)
	SELECT gen_random_uuid(), 'unit-token', 'binding', 'unit', account_id, stay_id, 1, device_link_id, now() FROM device_links;`

func TestIdentityAccessSessionBindings(t *testing.T) {
	for _, tc := range []struct{ name, setup, token string }{
		{"admin", activateOwner + adminLogin, "admin-token"},
		{"unit", registerUnits + assignFirst + openStay + linkPhone + unitLogin, "unit-token"},
	} {
		t.Run(tc.name, func(t *testing.T) {
			ctx, db := accessFixture(t)
			unitWrite(t, ctx, db, tc.setup, "")
			for _, change := range []struct{ name, sql string }{
				{"token digest", "UPDATE sessions SET token_digest = 'other-token'"},
				{"CSRF binding", "UPDATE sessions SET csrf_binding = 'other-binding'"},
			} {
				t.Run(change.name, func(t *testing.T) { unitWrite(t, ctx, db, change.sql, "23514") })
			}
			if tc.name == "admin" {
				unitWrite(t, ctx, db, "UPDATE sessions SET last_action_at = issued_at + interval '1 minute'", "")
			}
			unitWrite(t, ctx, db, `UPDATE sessions SET revoked_at = issued_at + interval '2 minutes',
				revocation_reason = 'logout'`, "")
			var valid bool
			err := db.Pool.QueryRow(ctx, `SELECT token_digest = $1 AND csrf_binding = 'binding'
				AND revoked_at = issued_at + interval '2 minutes'
				AND (role = 'unit' OR last_action_at = issued_at + interval '1 minute')
				FROM sessions WHERE role = $2`, []byte(tc.token), tc.name).Scan(&valid)
			if err != nil || !valid {
				t.Fatalf("unexpected session bindings or lifecycle, error=%v", err)
			}
		})
	}
}

func TestIdentityAccessSessions(t *testing.T) {
	ctx, db := accessFixture(t)
	unitWrite(t, ctx, db, registerUnits+assignFirst+openStay+linkPhone+unitLogin, "")
	const insert = `INSERT INTO sessions (session_id, token_digest, csrf_binding, role, account_id, stay_id, credential_version, device_link_id, issued_at)
		SELECT gen_random_uuid(), 'another', 'other', 'unit', `
	const source = ", now() FROM device_links"
	for _, tc := range []struct{ name, state, sql string }{
		{"duplicate token", "23505", unitLogin},
		{"unit idle clock", "23514", "UPDATE sessions SET last_action_at = now()"},
		{"missing version", "23514", "UPDATE sessions SET credential_version = NULL"},
		{"wrong version", "23503", insert + "account_id, stay_id, 2, device_link_id" + source},
		{"wrong device", "23503", insert + "account_id, stay_id, 1, gen_random_uuid()" + source},
		{"wrong account", "23503", insert + "(SELECT account_id FROM unit_accounts WHERE username = 'PROP001-DEP04'), stay_id, 1, device_link_id" + source},
		{"partial revocation", "23514", "UPDATE sessions SET revoked_at = now()"},
		{"empty CSRF binding", "23514", "UPDATE sessions SET csrf_binding = ''"},
		{"unlink without revocation", "23503", "UPDATE device_links SET unlinked_at = linked_at"},
	} {
		t.Run(tc.name, func(t *testing.T) { unitWrite(t, ctx, db, tc.sql, tc.state) })
	}
	unitWrite(t, ctx, db, insert+"account_id, stay_id, 1, device_link_id"+source, "")
	unitWrite(t, ctx, db, archiveFirst+replaceFirst+closeStay+`
		UPDATE device_links SET unlinked_at = '2026-12-02 09:00-05';
		UPDATE sessions SET revoked_at = now(), revocation_reason = 'departure';`, "")
	var count int
	err := db.Pool.QueryRow(ctx, `SELECT count(*) FROM sessions WHERE revoked_at IS NOT NULL AND credential_version = 1`).Scan(&count)
	if err != nil || count != 2 {
		t.Fatalf("expected two revoked sessions after rotation, got %d, error=%v", count, err)
	}
}

const issueProof = `INSERT INTO replacement_authorizations
		(proof_digest, admin_id, session_id, generation, issued_at, expires_at)
		SELECT 'proof', admin_id, session_id, 1, issued_at, issued_at + interval '5 minutes' FROM sessions;`

func TestIdentityAccessReplacement(t *testing.T) {
	ctx, db := accessFixture(t)
	unitWrite(t, ctx, db, activateOwner+adminLogin, "")
	unitWrite(t, ctx, db, "UPDATE sessions SET last_action_at = NULL", "23514")
	unitWrite(t, ctx, db, issueProof, "")
	unitWrite(t, ctx, db, "UPDATE replacement_authorizations SET used_at = expires_at", "23514")
	unitWrite(t, ctx, db, "UPDATE replacement_authorizations SET used_at = issued_at + interval '1 minute'", "")
	unitWrite(t, ctx, db, "UPDATE replacement_authorizations SET used_at = NULL", "23514")
	unitWrite(t, ctx, db, "UPDATE replacement_authorizations SET used_at = issued_at", "23514")
	for _, tc := range []struct{ name, sql string }{
		{"early cleanup", "DELETE FROM replacement_authorizations WHERE used_at IS NOT NULL"},
		{"truncate proofs", "TRUNCATE replacement_authorizations"},
	} {
		t.Run(tc.name, func(t *testing.T) { unitWrite(t, ctx, db, tc.sql, "23514") })
	}
	unitWrite(t, ctx, db, issueProof, "23505")
	unitWrite(t, ctx, db, "UPDATE sessions SET revoked_at = now(), revocation_reason = 'logout'", "")
	unitWrite(t, ctx, db, "UPDATE sessions SET revoked_at = NULL, revocation_reason = NULL", "23514")
}

func TestIdentityAccessStaleProof(t *testing.T) {
	for _, tc := range []struct{ name, invalidate string }{
		{"sign out", "UPDATE sessions SET revoked_at = now(), revocation_reason = 'logout'"},
		{"rotate factor", `DELETE FROM recovery_codes;
			UPDATE administrators SET active_generation = 2;
			UPDATE authenticators SET generation = 2;` + issueCodes},
	} {
		t.Run(tc.name, func(t *testing.T) {
			ctx, db := accessFixture(t)
			unitWrite(t, ctx, db, activateOwner+adminLogin+issueProof, "")
			unitWrite(t, ctx, db, tc.invalidate, "")
			unitWrite(t, ctx, db, "UPDATE replacement_authorizations SET used_at = now()", "23514")
		})
	}
}

func TestIdentityAccessReservation(t *testing.T) {
	ctx, db := accessFixture(t)
	unitWrite(t, ctx, db, `INSERT INTO sign_in_attempts
		(attempt_id, pre_authentication_binding, role, expected_widget_action, state, created_at, expires_at)
		VALUES (gen_random_uuid(), 'binding', 'admin', 'admin_sign_in', 'pending', now(), now()+interval '5 minutes');
		UPDATE sign_in_attempts SET token_digest = 'widget';`, "")
	var deadline time.Time
	err := db.Pool.QueryRow(ctx, `SELECT reserved_until FROM sign_in_attempts
		WHERE reserved_until >= created_at + interval '5 minutes'
		AND reserved_until <= clock_timestamp() + interval '5 minutes'`).Scan(&deadline)
	if err != nil {
		t.Fatalf("missing five-minute reservation: %v", err)
	}
	for _, tc := range []struct{ name, sql string }{
		{"remove digest", "UPDATE sign_in_attempts SET token_digest = NULL"},
		{"replace digest", "UPDATE sign_in_attempts SET token_digest = 'other'"},
		{"premature cleanup", "DELETE FROM sign_in_attempts"},
		{"truncate reservations", "TRUNCATE sign_in_attempts"},
	} {
		t.Run(tc.name, func(t *testing.T) {
			unitWrite(t, ctx, db, tc.sql, "23514")
		})
	}
	unitWrite(t, ctx, db, `UPDATE sign_in_attempts SET state = 'challenge',
		subject = gen_random_uuid(), generation = 1, reserved_until = now();`, "")
	var after time.Time
	err = db.Pool.QueryRow(ctx, `SELECT reserved_until FROM sign_in_attempts
		WHERE state = 'challenge' AND token_digest = 'widget'`).Scan(&after)
	if err != nil || !after.Equal(deadline) {
		t.Fatalf("challenge reservation deadline = %v, want %v, error=%v", after, deadline, err)
	}
}

func TestIdentityAccessExpiredReservation(t *testing.T) {
	ctx, db := accessFixture(t)
	const first = `INSERT INTO sign_in_attempts
		(attempt_id, pre_authentication_binding, role, expected_widget_action, token_digest, state, created_at, expires_at)
		VALUES ('00000000-0000-4000-8000-000000000051', 'binding-a', 'admin', 'admin_sign_in',
			'widget', 'pending', now(), now() + interval '5 minutes');`
	const second = `INSERT INTO sign_in_attempts
		(attempt_id, pre_authentication_binding, role, expected_widget_action, token_digest, state, created_at, expires_at)
		VALUES ('00000000-0000-4000-8000-000000000052', 'binding-b', 'unit', 'unit_sign_in',
			'widget', 'pending', now(), now() + interval '5 minutes');`
	unitWrite(t, ctx, db, first, "")
	unitWrite(t, ctx, db, second, "23505")

	// Seed an elapsed window in this isolated fixture without a five-minute sleep.
	unitWrite(t, ctx, db, `ALTER TABLE sign_in_attempts DISABLE TRIGGER reserve_widget_digest;
		UPDATE sign_in_attempts SET reserved_until = clock_timestamp() - interval '1 second';
		ALTER TABLE sign_in_attempts ENABLE TRIGGER reserve_widget_digest;`, "")
	unitWrite(t, ctx, db, "UPDATE sign_in_attempts SET token_digest = NULL", "")
	unitWrite(t, ctx, db, second, "")
	var valid bool
	err := db.Pool.QueryRow(ctx, `SELECT
		EXISTS (SELECT FROM sign_in_attempts WHERE role = 'admin' AND token_digest IS NULL AND reserved_until IS NULL)
		AND EXISTS (SELECT FROM sign_in_attempts WHERE role = 'unit' AND token_digest = 'widget'
			AND reserved_until > clock_timestamp())
		AND (SELECT count(*) FROM sign_in_attempts) = 2`).Scan(&valid)
	if err != nil || !valid {
		t.Fatalf("expired digest was not released and reserved for the new attempt, error=%v", err)
	}
}

func TestIdentityAccessEvents(t *testing.T) {
	ctx, db := accessFixture(t)
	unitWrite(t, ctx, db, registerUnits+assignFirst+openStay, "")
	const attempt = `INSERT INTO sign_in_attempts (attempt_id, pre_authentication_binding, role,
		expected_widget_action, token_digest, state, created_at, expires_at)
		VALUES (gen_random_uuid(), 'binding', 'unit', 'unit_sign_in', NULL, 'denied',
			now()-interval '10 minutes', now()-interval '5 minutes');`
	const event = `INSERT INTO unit_sign_in_events (event_id, attempt_id, account_id, stay_id, occurred_at, source_ip, outcome)
		SELECT gen_random_uuid(), attempt_id, account_id, stay_id, created_at, '192.0.2.1', 'throttled'
		FROM sign_in_attempts CROSS JOIN stays;`
	unitWrite(t, ctx, db, attempt+event, "")
	unitWrite(t, ctx, db, event, "23505")
	unitWrite(t, ctx, db, "UPDATE sign_in_attempts SET expected_widget_action = 'admin_sign_in'", "23514")
	unitWrite(t, ctx, db, "UPDATE sign_in_attempts SET state = 'challenge'", "23514")
	unitWrite(t, ctx, db, `INSERT INTO unit_sign_in_events (event_id, attempt_id, account_id, stay_id, occurred_at, source_ip, outcome)
		SELECT gen_random_uuid(), gen_random_uuid(), a.account_id, s.stay_id, now(), '192.0.2.1', 'denied'
		FROM unit_accounts a CROSS JOIN stays s WHERE a.username = 'PROP001-DEP04'`, "23503")
	unitWrite(t, ctx, db, `DELETE FROM sign_in_attempts WHERE expires_at <= now();
		INSERT INTO unit_sign_in_events (event_id, attempt_id, account_id, occurred_at, source_ip, outcome)
		SELECT gen_random_uuid(), gen_random_uuid(), account_id, now(), '192.0.2.1', 'vacant'
		FROM unit_accounts WHERE username = 'PROP001-DEP04';`, "")
	unitWrite(t, ctx, db, "DELETE FROM unit_sign_in_events", "23514")
	unitWrite(t, ctx, db, "UPDATE unit_sign_in_events SET outcome = 'throttled'", "23514")
	var valid bool
	err := db.Pool.QueryRow(ctx, `SELECT count(*) = 2 AND count(stay_id) = 1 AND count(DISTINCT attempt_id) = 2
		AND NOT EXISTS (SELECT FROM sign_in_attempts) FROM unit_sign_in_events WHERE source_ip = '192.0.2.1'`).Scan(&valid)
	if err != nil || !valid {
		t.Fatalf("event history lost during attempt cleanup, error=%v", err)
	}
}

func TestIdentityAccessLimits(t *testing.T) {
	ctx, db := accessFixture(t)
	unitWrite(t, ctx, db, `
		INSERT INTO ip_admissions (source_ip, admitted_at, expires_at)
		SELECT '2001:db8::1', now(), now()+interval '60 seconds' FROM generate_series(1,2);
		INSERT INTO account_limit_samples (subject_digest, stage, state, recorded_at, expires_at)
		VALUES ('subject','password','failed',now(),now()+interval '15 minutes'),
		       ('subject','factor','in_flight',now(),now()+interval '1 minute');
		INSERT INTO account_blocks (subject_digest, stage, blocked_until)
		VALUES ('subject','factor',now()+interval '15 minutes');`, "")
	unitWrite(t, ctx, db, "UPDATE ip_admissions SET expires_at = admitted_at", "23514")
	unitWrite(t, ctx, db, "UPDATE account_limit_samples SET stage = 'recovery'", "23514")
	unitWrite(t, ctx, db, "INSERT INTO account_blocks SELECT * FROM account_blocks", "23505")
	var valid bool
	err := db.Pool.QueryRow(ctx, `SELECT (SELECT count(*) FROM ip_admissions) = 2
		AND (SELECT count(DISTINCT stage) FROM account_limit_samples) = 2
		AND (SELECT count(*) FROM account_blocks WHERE blocked_until > now()) = 1`).Scan(&valid)
	if err != nil || !valid {
		t.Fatalf("expected distinct admissions and scoped limit state, error=%v", err)
	}
}
