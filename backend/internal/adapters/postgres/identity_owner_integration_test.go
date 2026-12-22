//go:build integration

package postgres

import (
	"context"
	"errors"
	"io/fs"
	"testing"
	"time"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgconn"
)

// Exercise the owner migration on its own, without requiring unit or session tables.
func ownerFixture(t *testing.T) (context.Context, *IdentityTestDB) {
	t.Helper()
	ctx, cancel := context.WithTimeout(context.Background(), 30*time.Second)
	t.Cleanup(cancel)
	db := newIdentityFixture(t, ctx)
	sql, err := fs.ReadFile(db.migrations, "002_01_owner.sql")
	if err != nil {
		t.Fatal(err)
	}
	if err := db.WithinTx(ctx, func(tx pgx.Tx) error {
		_, err := tx.Exec(ctx, string(sql))
		return err
	}); err != nil {
		t.Fatal(err)
	}
	return ctx, db
}

const insertOwner = `INSERT INTO administrators
	(admin_id, singleton_key, email, password_verifier, active_generation, activated_at)
	VALUES (gen_random_uuid(), true, 'owner@example.invalid', 'synthetic', 1, now());`

const insertFactor = `INSERT INTO authenticators (admin_id, generation, encrypted_seed, last_accepted_step, activated_at)
	SELECT admin_id, active_generation, 'sealed', 123, now() FROM administrators;`

const issueCodes = `INSERT INTO recovery_codes (admin_id, generation, set_id, slot, salt, digest)
	SELECT admin_id, active_generation, issuance.id, n,
		convert_to('salt-' || active_generation || '-' || n, 'UTF8'),
		convert_to('digest-' || active_generation || '-' || n, 'UTF8')
	FROM administrators CROSS JOIN (SELECT gen_random_uuid() AS id) issuance
	CROSS JOIN generate_series(1,10) n;`

const activateOwner = insertOwner + insertFactor + issueCodes

const startReplacement = `INSERT INTO enrollments
	(enrollment_id, purpose, subject, expected_generation, pending_encrypted_seed, proof_binding, expires_at)
	SELECT gen_random_uuid(), 'replacement', admin_id, active_generation, 'new-sealed', 'binding',
		now() + interval '5 minutes' FROM administrators;`

// Check commit as well as execution because activation spans several related tables.
func ownerWrite(t *testing.T, ctx context.Context, db *IdentityTestDB, sql, wantState string) {
	t.Helper()
	err := db.WithinTx(ctx, func(tx pgx.Tx) error {
		_, err := tx.Exec(ctx, sql)
		return err
	})
	if wantState == "" {
		if err != nil {
			t.Fatal(err)
		}
		return
	}
	var violation *pgconn.PgError
	if !errors.As(err, &violation) || violation.Code != wantState {
		t.Fatalf("expected SQLSTATE %s, got %v", wantState, err)
	}
}

func TestIdentityOwnerActivation(t *testing.T) {
	ctx, db := ownerFixture(t)
	ownerWrite(t, ctx, db, insertOwner, "23503")
	ownerWrite(t, ctx, db, insertOwner+insertFactor, "23503")
	ownerWrite(t, ctx, db, activateOwner, "")
	for _, tc := range []struct{ name, sql, state string }{
		{"second owner", insertOwner, "23505"},
		{"singleton cannot be disabled", "UPDATE administrators SET singleton_key = false", "23514"},
		{"missing verifier", "UPDATE administrators SET password_verifier = ''", "23514"},
		{"owner generation mismatch", "UPDATE administrators SET active_generation = 2", "23503"},
		{"second factor", `INSERT INTO authenticators (admin_id, generation, encrypted_seed, last_accepted_step, activated_at)
			SELECT admin_id, 2, 'other', 124, now() FROM administrators`, "23505"},
		{"missing seed", "UPDATE authenticators SET encrypted_seed = ''", "23514"},
		{"missing enrollment step", "UPDATE authenticators SET last_accepted_step = NULL", "23502"},
		{"invalid step", "UPDATE authenticators SET last_accepted_step = -1", "23514"},
		{"duplicate slot", `INSERT INTO recovery_codes (admin_id, generation, set_id, slot, salt, digest)
			SELECT admin_id, generation, set_id, 1, 'salt', 'digest' FROM recovery_codes WHERE slot = 1`, "23505"},
		{"slot zero", "UPDATE recovery_codes SET slot = 0 WHERE slot = 1", "23514"},
		{"eleventh slot", "UPDATE recovery_codes SET slot = 11 WHERE slot = 10", "23514"},
		{"partial set", "DELETE FROM recovery_codes WHERE slot = 7", "23503"},
		{"no set", "DELETE FROM recovery_codes", "23503"},
		{"split set", "UPDATE recovery_codes SET set_id = gen_random_uuid() WHERE slot = 1", "23503"},
		{"stale generation", "UPDATE recovery_codes SET generation = 2", "23503"},
		{"missing salt", "UPDATE recovery_codes SET salt = '' WHERE slot = 1", "23514"},
		{"missing digest", "UPDATE recovery_codes SET digest = '' WHERE slot = 1", "23514"},
	} {
		t.Run(tc.name, func(t *testing.T) {
			ownerWrite(t, ctx, db, tc.sql, tc.state)
		})
	}
}

func TestIdentityOwnerEnrollment(t *testing.T) {
	ctx, db := ownerFixture(t)
	const initial = `INSERT INTO enrollments
		(enrollment_id, purpose, subject, expected_generation, pending_encrypted_seed, proof_binding, expires_at)
		VALUES (gen_random_uuid(), 'initial', gen_random_uuid(), 0, 'sealed', 'local-proof', now() + interval '5 minutes')`
	ownerWrite(t, ctx, db, initial, "")
	ownerWrite(t, ctx, db, initial, "23505")
	for _, tc := range []struct{ name, change string }{
		{"invalid purpose", "purpose = 'other'"},
		{"wrong initial generation", "expected_generation = 1"},
		{"unbound proof", "proof_binding = ''"},
		{"empty seed", "pending_encrypted_seed = ''"},
		{"missing seed", "pending_encrypted_seed = NULL"},
		{"zero lifetime", "expires_at = created_at"},
		{"over five minutes", "expires_at = created_at + interval '301 seconds'"},
		{"unknown state", "state = 'unknown'"},
		{"cancelled with seed", "state = 'cancelled'"},
		{"expired with seed", "state = 'expired'"},
		{"consumed with seed", "state = 'consumed'"},
	} {
		t.Run(tc.name, func(t *testing.T) {
			ownerWrite(t, ctx, db, "UPDATE enrollments SET "+tc.change, "23514")
		})
	}
	ownerWrite(t, ctx, db, "UPDATE enrollments SET state = 'expired', pending_encrypted_seed = NULL", "")
	ownerWrite(t, ctx, db, initial, "")
	ownerWrite(t, ctx, db, `UPDATE enrollments SET state = 'cancelled', pending_encrypted_seed = NULL
		WHERE state = 'pending'`, "")
	var owners, factors, seeds int
	err := db.Pool.QueryRow(ctx, `SELECT (SELECT count(*) FROM administrators),
		(SELECT count(*) FROM authenticators), count(pending_encrypted_seed) FROM enrollments`).
		Scan(&owners, &factors, &seeds)
	if err != nil || owners != 0 || factors != 0 || seeds != 0 {
		t.Fatalf("owners=%d factors=%d seeds=%d error=%v", owners, factors, seeds, err)
	}

	ownerWrite(t, ctx, db, initial, "")
	ownerWrite(t, ctx, db, `INSERT INTO administrators
		(admin_id, email, password_verifier, active_generation, activated_at)
		SELECT subject, 'owner@example.invalid', 'synthetic', 1, now()
		FROM enrollments WHERE state = 'pending';
		INSERT INTO authenticators (admin_id, generation, encrypted_seed, last_accepted_step, activated_at)
		SELECT subject, 1, pending_encrypted_seed, 123, now() FROM enrollments WHERE state = 'pending';
		UPDATE enrollments SET state = 'consumed', pending_encrypted_seed = NULL WHERE state = 'pending';`+issueCodes, "")
	var accepted int
	err = db.Pool.QueryRow(ctx, `SELECT f.last_accepted_step FROM authenticators f
		JOIN enrollments e ON e.subject = f.admin_id
		WHERE e.state = 'consumed' AND e.pending_encrypted_seed IS NULL`).Scan(&accepted)
	if err != nil || accepted != 123 {
		t.Fatalf("activation step=%d, error=%v", accepted, err)
	}
}

func TestIdentityOwnerReplacement(t *testing.T) {
	ctx, db := ownerFixture(t)
	ownerWrite(t, ctx, db, activateOwner, "")
	ownerWrite(t, ctx, db, "UPDATE recovery_codes SET used_at = now() WHERE slot = 1", "")
	ownerWrite(t, ctx, db, startReplacement, "")
	ownerWrite(t, ctx, db, startReplacement, "23505")
	ownerWrite(t, ctx, db, "UPDATE enrollments SET expected_generation = 2", "23503")
	ownerWrite(t, ctx, db, "UPDATE enrollments SET subject = gen_random_uuid()", "23503")
	check := func(generation, remaining int, state, seed string, step int64) {
		t.Helper()
		var gotGeneration, gotRemaining int
		var gotState, gotSeed string
		var gotStep int64
		err := db.Pool.QueryRow(ctx, `SELECT a.active_generation, count(*) FILTER (WHERE c.used_at IS NULL),
			e.state, convert_from(f.encrypted_seed, 'UTF8'), f.last_accepted_step
			FROM administrators a JOIN authenticators f USING (admin_id)
			JOIN recovery_codes c USING (admin_id, generation)
			JOIN enrollments e ON e.subject = a.admin_id
			GROUP BY a.active_generation, e.state, f.encrypted_seed, f.last_accepted_step`).
			Scan(&gotGeneration, &gotRemaining, &gotState, &gotSeed, &gotStep)
		if err != nil || gotGeneration != generation || gotRemaining != remaining || gotState != state || gotSeed != seed {
			t.Fatalf("generation=%d remaining=%d state=%s seed matches=%t error=%v",
				gotGeneration, gotRemaining, gotState, gotSeed == seed, err)
		}
		if gotStep != step {
			t.Fatalf("generation=%d last_accepted_step=%d, want %d", generation, gotStep, step)
		}
	}
	check(1, 9, "pending", "sealed", 123)
	const switchFactor = `DELETE FROM recovery_codes;
		UPDATE authenticators SET generation = 2, encrypted_seed = 'new-sealed', last_accepted_step = 456;
		UPDATE administrators SET active_generation = 2;` + issueCodes
	// Switching generations cannot leave an outstanding replacement bound to the old one.
	ownerWrite(t, ctx, db, switchFactor, "23503")
	check(1, 9, "pending", "sealed", 123)
	const rotate = `UPDATE enrollments SET state = 'consumed', pending_encrypted_seed = NULL;` + switchFactor
	ownerWrite(t, ctx, db, rotate+"DELETE FROM recovery_codes WHERE slot = 10", "23503")
	check(1, 9, "pending", "sealed", 123)
	ownerWrite(t, ctx, db, rotate+"UPDATE recovery_codes SET set_id = gen_random_uuid() WHERE slot = 10", "23503")
	check(1, 9, "pending", "sealed", 123)
	ownerWrite(t, ctx, db, rotate, "")
	check(2, 10, "consumed", "new-sealed", 456)
}
