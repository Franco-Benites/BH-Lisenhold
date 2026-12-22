//go:build integration

package postgres

import (
	"context"
	"crypto/rand"
	"errors"
	"fmt"
	"net/url"
	"os"
	"regexp"
	"strings"
	"testing"
	"time"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgconn"
)

// Each fixture owns one fresh schema. Close removes only that schema.
func openIdentityFixture(t *testing.T, ctx context.Context) *IdentityTestDB {
	t.Helper()
	db := newIdentityFixture(t, ctx)
	if err := db.Reset(ctx); err != nil {
		t.Fatalf("isolated migration failed: %v", err)
	}
	var activeSchema string
	if err := db.Pool.QueryRow(ctx, `SELECT current_schema()`).Scan(&activeSchema); err != nil || activeSchema != db.schema {
		t.Fatal("expected the selected isolated PostgreSQL 17 schema")
	}
	return db
}

func newIdentityFixture(t *testing.T, ctx context.Context) *IdentityTestDB {
	t.Helper()
	if testing.Short() {
		t.Skip("PostgreSQL integration test")
	}
	dsn, schema := os.Getenv("TEST_DATABASE_URL"), os.Getenv("TEST_DATABASE_SCHEMA")
	target, err := url.Parse(dsn)
	if err != nil || (target.Scheme != "postgres" && target.Scheme != "postgresql") ||
		(target.Hostname() != "127.0.0.1" && target.Hostname() != "localhost" && target.Hostname() != "::1") ||
		!regexp.MustCompile(`^/[a-z][a-z0-9_]*_test$`).MatchString(target.Path) ||
		!regexp.MustCompile(`^[a-z][a-z0-9_]{0,44}_test$`).MatchString(schema) {
		t.Fatal("set TEST_DATABASE_URL and TEST_DATABASE_SCHEMA to a disposable local test database and schema")
	}
	for option := range target.Query() {
		if option != "sslmode" {
			t.Fatal("test connections cannot override the target through URL parameters")
		}
	}
	var suffix [6]byte
	if _, err := rand.Read(suffix[:]); err != nil {
		t.Fatal(err)
	}
	schema = fmt.Sprintf("%s_%x_test", strings.TrimSuffix(schema, "_test"), suffix)
	db, err := OpenIdentityTestDB(ctx, dsn, schema)
	if err != nil {
		t.Fatalf("opening isolated PostgreSQL fixture failed (%T)", err)
	}
	t.Cleanup(func() {
		if err := db.Close(); err != nil {
			t.Errorf("removing isolated schema: %v", err)
		}
	})
	var database string
	var major int
	err = db.Pool.QueryRow(ctx, `SELECT current_database(), current_setting('server_version_num')::int / 10000`).
		Scan(&database, &major)
	if err != nil || database != strings.TrimPrefix(target.Path, "/") || major != 17 {
		t.Fatal("expected the selected disposable PostgreSQL 17 database before reset")
	}
	return db
}

func TestIdentityRunnerResetAndRollback(t *testing.T) {
	ctx, cancel := context.WithTimeout(context.Background(), 30*time.Second)
	defer cancel()
	first := openIdentityFixture(t, ctx)
	other := openIdentityFixture(t, ctx)

	const unit = "00000000-0000-4000-8000-000000000101"
	const account = "00000000-0000-4000-8000-000000000001"
	provision := func(tx pgx.Tx) error {
		if _, err := tx.Exec(ctx, `INSERT INTO rental_units(id) VALUES ($1)`, unit); err != nil {
			return err
		}
		_, err := tx.Exec(ctx, `INSERT INTO unit_accounts(account_id, unit_id, username, credential_version, created_at)
			VALUES ($1, $2, 'PROP001-DEP101', 0, now())`, account, unit)
		return err
	}
	check := func(db *IdentityTestDB, want int) {
		t.Helper()
		var units, accounts int
		err := db.Pool.QueryRow(ctx, `SELECT (SELECT count(*) FROM rental_units WHERE id=$1),
			(SELECT count(*) FROM unit_accounts WHERE account_id=$2)`, unit, account).Scan(&units, &accounts)
		if err != nil || units != want || accounts != want {
			t.Fatalf("units=%d accounts=%d, want %d each, error=%v", units, accounts, want, err)
		}
	}
	abort := errors.New("simulated failure before commit")
	err := first.WithinTx(ctx, func(tx pgx.Tx) error {
		if err := provision(tx); err != nil {
			return err
		}
		return abort
	})
	if !errors.Is(err, abort) {
		t.Fatalf("expected the injected failure, got %v", err)
	}
	check(first, 0)
	if err := first.WithinTx(ctx, provision); err != nil {
		t.Fatal(err)
	}
	check(first, 1)
	check(other, 0)
	if err := other.WithinTx(ctx, provision); err != nil {
		t.Fatal(err)
	}
	if err := first.Reset(ctx); err != nil {
		t.Fatal(err)
	}
	check(first, 0)
	check(other, 1)
}

func TestIdentitySchemaIntegrity(t *testing.T) {
	ctx, cancel := context.WithTimeout(context.Background(), 30*time.Second)
	defer cancel()
	db := openIdentityFixture(t, ctx)
	// Stable keys make each mutation change just the relationship under test.
	ids := pgx.NamedArgs{
		"owner":        "00000000-0000-4000-8000-000000000010",
		"set":          "00000000-0000-4000-8000-000000000011",
		"unitA":        "00000000-0000-4000-8000-000000000101",
		"unitB":        "00000000-0000-4000-8000-000000000102",
		"unitC":        "00000000-0000-4000-8000-000000000103",
		"accountA":     "00000000-0000-4000-8000-000000000001",
		"accountB":     "00000000-0000-4000-8000-000000000002",
		"stayA":        "00000000-0000-4000-8000-000000000021",
		"stayB":        "00000000-0000-4000-8000-000000000022",
		"link":         "00000000-0000-4000-8000-000000000031",
		"adminSession": "00000000-0000-4000-8000-000000000041",
		"unitSession":  "00000000-0000-4000-8000-000000000042",
	}
	// A valid commit exercises the complete fixture before testing rejected writes.
	seed := []string{
		`INSERT INTO rental_units(id) VALUES (@unitA), (@unitB), (@unitC)`,
		`INSERT INTO administrators(admin_id, singleton_key, email, password_verifier, active_generation, activated_at)
			VALUES (@owner, true, 'owner@example.invalid', 'synthetic', 1, now())`,
		`INSERT INTO authenticators(admin_id, generation, encrypted_seed, last_accepted_step, activated_at)
			VALUES (@owner, 1, 'synthetic', 0, now())`,
		`INSERT INTO recovery_codes(admin_id, generation, set_id, slot, salt, digest)
			SELECT @owner, 1, @set, n, convert_to('salt'||n, 'UTF8'), convert_to('digest'||n, 'UTF8')
			FROM generate_series(1,10) n`,
		`INSERT INTO unit_accounts(account_id, unit_id, username, credential_version, created_at)
			VALUES (@accountA, @unitA, 'PROP001-DEP101', 1, now()), (@accountB, @unitB, 'PROP001-DEP102', 1, now())`,
		`INSERT INTO unit_credentials(account_id, version, password_verifier, encrypted_password, assigned_at)
			VALUES (@accountA, 1, 'synthetic', 'synthetic', now()), (@accountB, 1, 'synthetic', 'synthetic', now())`,
		`INSERT INTO stays(stay_id, account_id, start_version, occupant_name, move_in_date, started_at)
			VALUES (@stayA, @accountA, 1, 'Alex', '2026-12-01', now()), (@stayB, @accountB, 1, 'Sam', '2026-12-01', now())`,
		`INSERT INTO device_links(device_link_id, account_id, stay_id, client_handle_digest, display_label, linked_at)
			VALUES (@link, @accountA, @stayA, 'synthetic-handle', 'Phone', now())`,
		`INSERT INTO sessions(session_id, token_digest, csrf_binding, role, admin_id, issued_at, last_action_at)
			VALUES (@adminSession, 'digest-a', 'binding-a', 'admin', @owner, now(), now())`,
		`INSERT INTO sessions(session_id, token_digest, csrf_binding, role, account_id, stay_id, credential_version, device_link_id, issued_at)
			VALUES (@unitSession, 'digest-b', 'binding-b', 'unit', @accountA, @stayA, 1, @link, now())`,
		`INSERT INTO sign_in_attempts(attempt_id, pre_authentication_binding, role, expected_widget_action, token_digest, state, created_at, expires_at)
			VALUES (gen_random_uuid(), 'binding', 'unit', 'unit_sign_in', 'proof-digest', 'pending', now(), now()+interval '5 minutes')`,
	}
	if err := db.WithinTx(ctx, func(tx pgx.Tx) error {
		for i, sql := range seed {
			if _, err := tx.Exec(ctx, sql, ids); err != nil {
				return fmt.Errorf("fixture statement %d: %w", i+1, err)
			}
		}
		return nil
	}); err != nil {
		t.Fatalf("valid fixture must commit: %v", err)
	}

	for _, tc := range []struct{ name, state, sql string }{
		{"single administrator", "23505", `INSERT INTO administrators(admin_id, singleton_key, email, password_verifier, active_generation, activated_at)
			VALUES (gen_random_uuid(), true, 'second@example.invalid', 'synthetic', 1, now())`},
		{"unique username", "23505", `INSERT INTO unit_accounts(account_id, unit_id, username, credential_version, created_at)
			VALUES (gen_random_uuid(), @unitC, 'PROP001-DEP101', 0, now())`},
		{"one account per unit", "23505", `INSERT INTO unit_accounts(account_id, unit_id, username, credential_version, created_at)
			VALUES (gen_random_uuid(), @unitA, 'PROP001-DEP103', 0, now())`},
		{"one open stay", "23505", `INSERT INTO stays(stay_id, account_id, start_version, occupant_name, move_in_date, started_at)
			VALUES (gen_random_uuid(), @accountA, 2, 'Taylor', '2026-12-02', now())`},
		{"credential version mismatch", "23503", `UPDATE unit_credentials SET version=2 WHERE account_id=@accountA`},
		{"device linked to another account's stay", "23503", `INSERT INTO device_links(device_link_id, account_id, stay_id, client_handle_digest, display_label, linked_at)
			VALUES (gen_random_uuid(), @accountB, @stayA, 'another-handle', 'Tablet', now())`},
		{"two principals", "23514", `UPDATE sessions SET admin_id=@owner WHERE session_id=@unitSession`},
		{"owner session without owner", "23514", `UPDATE sessions SET admin_id=NULL WHERE session_id=@adminSession`},
		{"unit session without device", "23514", `UPDATE sessions SET device_link_id=NULL WHERE session_id=@unitSession`},
		{"duplicate recovery slot", "23505", `INSERT INTO recovery_codes(admin_id, generation, set_id, slot, salt, digest)
			VALUES (@owner, 1, @set, 1, 'second-salt', 'second-digest')`},
		{"proof already reserved on other form", "23505", `INSERT INTO sign_in_attempts(attempt_id, pre_authentication_binding, role, expected_widget_action, token_digest, state, created_at, expires_at)
			VALUES (gen_random_uuid(), 'another-binding', 'admin', 'admin_sign_in', 'proof-digest', 'pending', now(), now()+interval '5 minutes')`},
	} {
		t.Run(tc.name, func(t *testing.T) {
			// The driver must report the constraint even if PostgreSQL defers it to commit.
			err := db.WithinTx(ctx, func(tx pgx.Tx) error {
				tag, err := tx.Exec(ctx, tc.sql, ids)
				if err == nil && tag.RowsAffected() != 1 {
					t.Fatalf("invalid mutation affected %d rows", tag.RowsAffected())
				}
				return err
			})
			var violation *pgconn.PgError
			if !errors.As(err, &violation) || violation.Code != tc.state {
				t.Fatalf("expected SQLSTATE %s, got %v", tc.state, err)
			}
		})
	}
}
