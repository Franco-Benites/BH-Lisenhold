//go:build integration

package postgres

import (
	"context"
	"errors"
	"io/fs"
	"os"
	"testing"
	"time"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgconn"
)

// Install the registry key and the real migrations through T016 only.
func unitAccountFixture(t *testing.T) (context.Context, *IdentityTestDB) {
	t.Helper()
	ctx, cancel := context.WithTimeout(context.Background(), 30*time.Second)
	t.Cleanup(cancel)
	db := newIdentityFixture(t, ctx)
	registry, err := os.ReadFile("testdata/identity_registry.sql")
	if err != nil {
		t.Fatal(err)
	}
	err = db.WithinTx(ctx, func(tx pgx.Tx) error {
		if _, err := tx.Exec(ctx, string(registry)); err != nil {
			return err
		}
		for _, name := range []string{"002_01_owner.sql", "002_02_unit_accounts.sql"} {
			sql, err := fs.ReadFile(db.migrations, name)
			if err != nil {
				return err
			}
			if _, err := tx.Exec(ctx, string(sql)); err != nil {
				return err
			}
		}
		return nil
	})
	if err != nil {
		t.Fatal(err)
	}
	return ctx, db
}

const registerUnits = `
	INSERT INTO rental_units (id) VALUES ('00000000-0000-4000-8000-000000000101'), ('00000000-0000-4000-8000-000000000004');
	INSERT INTO unit_accounts (account_id, unit_id, username, created_at)
	VALUES ('00000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000101', 'PROP001-DEP101', '2026-12-01 08:00:00-05'),
	       ('00000000-0000-4000-8000-000000000002', '00000000-0000-4000-8000-000000000004', 'PROP001-DEP04', '2026-12-01 08:00:00-05');`

const assignFirst = `
	UPDATE unit_accounts SET credential_version = 1 WHERE username = 'PROP001-DEP101';
	INSERT INTO unit_credentials (account_id, version, password_verifier, encrypted_password, assigned_at)
	SELECT account_id, 1, 'verifier-A', 'sealed-A', '2026-12-01 09:00:00-05' FROM unit_accounts WHERE username = 'PROP001-DEP101';`

const archiveFirst = `
	INSERT INTO retired_unit_verifiers (account_id, version, password_verifier)
	SELECT account_id, version, password_verifier FROM unit_credentials WHERE version = 1;`

const replaceFirst = `
	UPDATE unit_credentials SET version = 2, password_verifier = 'verifier-B', encrypted_password = 'sealed-B',
		assigned_at = '2026-12-02 09:00:00-05';
	UPDATE unit_accounts SET credential_version = 2 WHERE username = 'PROP001-DEP101';`

// Include commit in the assertion so deferred constraints are exercised.
func unitWrite(t *testing.T, ctx context.Context, db *IdentityTestDB, sql, want string) {
	t.Helper()
	err := db.WithinTx(ctx, func(tx pgx.Tx) error {
		_, err := tx.Exec(ctx, sql)
		return err
	})
	if want == "" {
		if err != nil {
			t.Fatal(err)
		}
		return
	}
	var violation *pgconn.PgError
	if !errors.As(err, &violation) || violation.Code != want {
		t.Fatalf("expected SQLSTATE %s, got %v", want, err)
	}
}

func TestIdentityUnitAccountRegistration(t *testing.T) {
	ctx, db := unitAccountFixture(t)
	unitWrite(t, ctx, db, registerUnits, "")
	const third = `INSERT INTO rental_units VALUES ('00000000-0000-4000-8000-000000000103');`
	for _, tc := range []struct{ name, state, sql string }{
		{"unknown unit", "23503", `INSERT INTO unit_accounts (account_id, unit_id, username, created_at)
			VALUES (gen_random_uuid(), gen_random_uuid(), 'PROP001-DEP03', now())`},
		{"duplicate username rolls back registration", "23505", third + `INSERT INTO unit_accounts (account_id, unit_id, username, created_at)
			VALUES (gen_random_uuid(), '00000000-0000-4000-8000-000000000103', 'PROP001-DEP101', now())`},
		{"second account for unit", "23505", `INSERT INTO unit_accounts (account_id, unit_id, username, created_at)
			SELECT gen_random_uuid(), unit_id, 'PROP001-DEP03', now() FROM unit_accounts WHERE username = 'PROP001-DEP04'`},
		{"rename", "23514", "UPDATE unit_accounts SET username = 'PROP001-DEP03' WHERE username = 'PROP001-DEP101'"},
		{"move account", "23514", third + `UPDATE unit_accounts SET unit_id = '00000000-0000-4000-8000-000000000103'
			WHERE username = 'PROP001-DEP101'`},
		{"remove reserved account", "23514", "DELETE FROM unit_accounts WHERE username = 'PROP001-DEP101'"},
		{"negative version", "23514", "UPDATE unit_accounts SET credential_version = -1"},
		{"version without credential", "23503", "UPDATE unit_accounts SET credential_version = 1"},
		{"credential without assignment", "23503", `INSERT INTO unit_credentials (account_id, version, password_verifier, encrypted_password, assigned_at)
			SELECT account_id, 1, 'verifier', 'sealed', now() FROM unit_accounts`},
	} {
		t.Run(tc.name, func(t *testing.T) {
			unitWrite(t, ctx, db, tc.sql, tc.state)
		})
	}
	var units, accounts, current, retired int
	err := db.Pool.QueryRow(ctx, `SELECT (SELECT count(*) FROM rental_units),
		(SELECT count(*) FROM unit_accounts WHERE credential_version = 0),
		(SELECT count(*) FROM unit_credentials), (SELECT count(*) FROM retired_unit_verifiers)`).
		Scan(&units, &accounts, &current, &retired)
	if err != nil || units != 2 || accounts != 2 || current != 0 || retired != 0 {
		t.Fatalf("units=%d unassigned=%d current=%d retired=%d error=%v", units, accounts, current, retired, err)
	}
}

func TestIdentityUnitAccountBlankUsername(t *testing.T) {
	for _, tc := range []struct{ name, username string }{
		{"empty", ""},
		{"spaces", "  "},
		{"tabs", "\t\t"},
		{"newlines", "\n\n"},
		{"mixed whitespace", " \t\r\n "},
		{"Unicode whitespace", "\u00a0\u2007\u202f"},
	} {
		t.Run(tc.name, func(t *testing.T) {
			ctx, db := unitAccountFixture(t)
			err := db.WithinTx(ctx, func(tx pgx.Tx) error {
				_, err := tx.Exec(ctx, `WITH registered AS (
					INSERT INTO rental_units (id) VALUES (gen_random_uuid()) RETURNING id
				)
				INSERT INTO unit_accounts (account_id, unit_id, username, created_at)
				SELECT gen_random_uuid(), id, $1, now() FROM registered`, tc.username)
				return err
			})
			var violation *pgconn.PgError
			if !errors.As(err, &violation) || violation.Code != "23514" {
				t.Fatalf("expected blank username rejection, got %v", err)
			}
			var empty bool
			err = db.Pool.QueryRow(ctx, `SELECT NOT EXISTS (SELECT FROM rental_units)
				AND NOT EXISTS (SELECT FROM unit_accounts)`).Scan(&empty)
			if err != nil || !empty {
				t.Fatalf("rejected username left a partial registration, error=%v", err)
			}
		})
	}
}

func TestIdentityUnitAccountDirectFirstCredential(t *testing.T) {
	ctx, db := unitAccountFixture(t)
	const registration = `
		INSERT INTO rental_units (id) VALUES ('00000000-0000-4000-8000-000000000101');
		INSERT INTO unit_accounts (account_id, unit_id, username, credential_version, created_at)
		VALUES ('00000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000101',
			'PROP001-DEP101', 1, '2026-12-01 09:00:00-05');`
	// Reusing both IDs proves the incomplete registration rolled back.
	unitWrite(t, ctx, db, registration, "23503")
	unitWrite(t, ctx, db, registration+`
		INSERT INTO unit_credentials (account_id, version, password_verifier, encrypted_password, assigned_at)
		VALUES ('00000000-0000-4000-8000-000000000001', 1, 'verifier-A', 'sealed-A', '2026-12-01 09:00:00-05')`, "")

	var valid bool
	err := db.Pool.QueryRow(ctx, `SELECT a.username = 'PROP001-DEP101'
		AND a.credential_version = 1 AND c.version = 1
		AND c.password_verifier = 'verifier-A' AND c.encrypted_password = 'sealed-A'
		AND c.assigned_at = '2026-12-01 14:00:00+00'
		AND NOT EXISTS (SELECT FROM retired_unit_verifiers)
		FROM rental_units u JOIN unit_accounts a ON a.unit_id = u.id
		JOIN unit_credentials c ON c.account_id = a.account_id
		WHERE u.id = '00000000-0000-4000-8000-000000000101'
		AND a.account_id = '00000000-0000-4000-8000-000000000001'`).Scan(&valid)
	if err != nil || !valid {
		t.Fatalf("expected a committed version-one account and credential with no history, error=%v", err)
	}
}

func TestIdentityUnitAccountRetirementSource(t *testing.T) {
	const skipFirst = `INSERT INTO rental_units (id) VALUES ('00000000-0000-4000-8000-000000000101');
		INSERT INTO unit_accounts (account_id, unit_id, username, credential_version, created_at)
		SELECT gen_random_uuid(), id, 'PROP001-DEP101', 2, now() FROM rental_units;`
	const insertSecond = `INSERT INTO unit_credentials (account_id, version, password_verifier, encrypted_password, assigned_at)
		SELECT account_id, 2, 'verifier-B', 'sealed-B', now() FROM unit_accounts WHERE username = 'PROP001-DEP101';`
	const inventFirst = `INSERT INTO retired_unit_verifiers (account_id, version, password_verifier)
		SELECT account_id, 1, 'never-assigned' FROM unit_accounts WHERE username = 'PROP001-DEP101';`
	const advanceOnce = `UPDATE unit_accounts SET credential_version = 1 WHERE username = 'PROP001-DEP101';`
	const advanceAgain = `UPDATE unit_accounts SET credential_version = 2 WHERE username = 'PROP001-DEP101';`
	for _, tc := range []struct{ name, state, sql string }{
		{"initial version gap", "23514", skipFirst + insertSecond},
		{"fabricated initial history", "23514", skipFirst + insertSecond + inventFirst},
		{"two account updates without a first credential", "23503", registerUnits + advanceOnce + advanceAgain + insertSecond + inventFirst},
		{"early validation without a first credential", "23503", registerUnits + advanceOnce +
			"SET CONSTRAINTS require_assigned_unit_version IMMEDIATE;" + insertSecond + advanceAgain + inventFirst},
	} {
		t.Run(tc.name, func(t *testing.T) {
			ctx, db := unitAccountFixture(t)
			unitWrite(t, ctx, db, tc.sql, tc.state)
			var empty bool
			err := db.Pool.QueryRow(ctx, `SELECT NOT EXISTS (SELECT FROM rental_units)
				AND NOT EXISTS (SELECT FROM unit_accounts) AND NOT EXISTS (SELECT FROM unit_credentials)
				AND NOT EXISTS (SELECT FROM retired_unit_verifiers)`).Scan(&empty)
			if err != nil || !empty {
				t.Fatalf("failed registration left records, error=%v", err)
			}
		})
	}
}

func TestIdentityUnitAccountAssignmentTime(t *testing.T) {
	const advance = `UPDATE unit_accounts SET credential_version = 2 WHERE username = 'PROP001-DEP101';`
	// Flush the account check for version 2 while leaving its predecessor's retirement pending.
	const advanceAgain = `
		SET CONSTRAINTS require_assigned_unit_version IMMEDIATE;
		INSERT INTO retired_unit_verifiers (account_id, version, password_verifier)
		SELECT account_id, version, password_verifier FROM unit_credentials WHERE version = 2;
		UPDATE unit_credentials SET version = 3, password_verifier = 'verifier-C',
			encrypted_password = 'sealed-C', assigned_at = '2026-12-03 09:00:00-05' WHERE version = 2;
		UPDATE unit_accounts SET credential_version = 3 WHERE username = 'PROP001-DEP101';`
	for _, tc := range []struct{ name, sql string }{
		{"later update masks unchanged credential", `UPDATE unit_credentials SET version = 2;` + advanceAgain},
		{"later update masks same instant after reinsertion", `DELETE FROM unit_credentials;
			INSERT INTO unit_credentials (account_id, version, password_verifier, encrypted_password, assigned_at)
			SELECT account_id, 2, 'verifier-B', 'sealed-B', '2026-12-01 14:00:00+00'
			FROM unit_accounts WHERE username = 'PROP001-DEP101';` + advanceAgain},
		{"unchanged time", `UPDATE unit_credentials SET version = 2, password_verifier = 'verifier-B',
			encrypted_password = 'sealed-B'`},
		{"one microsecond earlier", `UPDATE unit_credentials SET version = 2, password_verifier = 'verifier-B',
			encrypted_password = 'sealed-B', assigned_at = '2026-12-01 08:59:59.999999-05'`},
		{"infinite time", `UPDATE unit_credentials SET version = 2, password_verifier = 'verifier-B',
			encrypted_password = 'sealed-B', assigned_at = 'infinity'`},
		{"same instant after delete and insert", `DELETE FROM unit_credentials;
			INSERT INTO unit_credentials (account_id, version, password_verifier, encrypted_password, assigned_at)
			SELECT account_id, 2, 'verifier-B', 'sealed-B', '2026-12-01 14:00:00+00'
			FROM unit_accounts WHERE username = 'PROP001-DEP101'`},
		{"early validation before reinsertion", `DELETE FROM unit_credentials;
			SET CONSTRAINTS require_outgoing_verifier IMMEDIATE;
			INSERT INTO unit_credentials (account_id, version, password_verifier, encrypted_password, assigned_at)
			SELECT account_id, 2, 'verifier-B', 'sealed-B', '2026-12-01 09:00:00-05'
			FROM unit_accounts WHERE username = 'PROP001-DEP101'`},
	} {
		t.Run(tc.name, func(t *testing.T) {
			ctx, db := unitAccountFixture(t)
			unitWrite(t, ctx, db, registerUnits+assignFirst, "")
			unitWrite(t, ctx, db, archiveFirst+advance+tc.sql, "23514")
			var preserved bool
			err := db.Pool.QueryRow(ctx, `SELECT c.version = 1 AND a.credential_version = 1
				AND c.assigned_at = '2026-12-01 14:00:00+00' AND c.password_verifier = 'verifier-A'
				AND c.encrypted_password = 'sealed-A' AND NOT EXISTS (SELECT FROM retired_unit_verifiers)
				FROM unit_credentials c JOIN unit_accounts a USING (account_id)
				WHERE a.username = 'PROP001-DEP101'`).Scan(&preserved)
			if err != nil || !preserved {
				t.Fatalf("replacement did not roll back, error=%v", err)
			}
		})
	}
}

func TestIdentityUnitAccountCredentials(t *testing.T) {
	ctx, db := unitAccountFixture(t)
	unitWrite(t, ctx, db, registerUnits, "")
	const insert = `INSERT INTO unit_credentials (account_id, version, password_verifier, encrypted_password, assigned_at)
		SELECT account_id, `
	const target = ` FROM unit_accounts WHERE username = 'PROP001-DEP101'`
	for _, tc := range []struct{ name, values string }{
		{"placeholder version", "0, 'verifier', 'sealed', now()"},
		{"blank verifier", "1, '', 'sealed', now()"},
		{"empty ciphertext", "1, 'verifier', '', now()"},
	} {
		t.Run(tc.name, func(t *testing.T) {
			unitWrite(t, ctx, db, insert+tc.values+target, "23514")
		})
	}
	unitWrite(t, ctx, db, assignFirst, "")
	for _, tc := range []struct{ name, state, sql string }{
		{"second current row", "23505", insert + "1, 'extra', 'extra', now()" + target},
		{"credential ahead", "23503", "UPDATE unit_credentials SET version = 2"},
		{"account ahead", "23503", "UPDATE unit_accounts SET credential_version = 2 WHERE credential_version = 1"},
		{"missing current row", "23503", "DELETE FROM unit_credentials"},
		{"replacement without history", "23503", replaceFirst},
		{"wrong verifier on delete and insert", "23503", `INSERT INTO retired_unit_verifiers (account_id, version, password_verifier)
			SELECT account_id, version, 'wrong' FROM unit_credentials;
			DELETE FROM unit_credentials;
			UPDATE unit_accounts SET credential_version = 2 WHERE username = 'PROP001-DEP101';` +
			insert + "2, 'verifier-B', 'sealed-B', '2026-12-02 09:00:00-05'" + target},
		{"old ciphertext retained", "23514", archiveFirst + `UPDATE unit_credentials SET version = 2,
			password_verifier = 'verifier-B', assigned_at = '2026-12-02 09:00:00-05';
			UPDATE unit_accounts SET credential_version = 2 WHERE credential_version = 1`},
		{"old verifier retained", "23514", archiveFirst + `UPDATE unit_credentials SET version = 2,
			encrypted_password = 'sealed-B', assigned_at = '2026-12-02 09:00:00-05';
			UPDATE unit_accounts SET credential_version = 2 WHERE credential_version = 1`},
		{"active version in history", "23514", archiveFirst},
		{"replacement without version change", "23514", "UPDATE unit_credentials SET password_verifier = 'changed'"},
		{"failed write after archive", "22012", archiveFirst + replaceFirst + "SELECT 1/0"},
	} {
		t.Run(tc.name, func(t *testing.T) {
			unitWrite(t, ctx, db, tc.sql, tc.state)
		})
	}
	check := func(version, archived int, verifier, sealed string, assignedAt time.Time) {
		t.Helper()
		var match, other bool
		var count int
		err := db.Pool.QueryRow(ctx, `SELECT
			EXISTS (SELECT FROM unit_accounts a JOIN unit_credentials c USING (account_id)
				WHERE a.account_id = '00000000-0000-4000-8000-000000000001'
				AND a.unit_id = '00000000-0000-4000-8000-000000000101' AND a.username = 'PROP001-DEP101'
				AND a.credential_version = $1 AND c.version = $1 AND c.password_verifier = $2
				AND c.encrypted_password = $3 AND c.assigned_at = $4),
			EXISTS (SELECT FROM unit_accounts WHERE username = 'PROP001-DEP04' AND credential_version = 0),
			(SELECT count(*) FROM retired_unit_verifiers)`, version, verifier, []byte(sealed), assignedAt).Scan(&match, &other, &count)
		if err != nil || !match || !other || count != archived {
			t.Fatalf("version %d matches=%t other unchanged=%t archived=%d error=%v", version, match, other, count, err)
		}
	}
	check(1, 0, "verifier-A", "sealed-A", time.Date(2026, 12, 1, 14, 0, 0, 0, time.UTC))
	unitWrite(t, ctx, db, archiveFirst+replaceFirst, "")
	check(2, 1, "verifier-B", "sealed-B", time.Date(2026, 12, 2, 14, 0, 0, 0, time.UTC))
}

func TestIdentityUnitAccountBlankVerifier(t *testing.T) {
	for _, tc := range []struct{ table, initial, prepare, insert string }{
		{"unit_credentials", "", `UPDATE unit_accounts SET credential_version = 1 WHERE username = 'PROP001-DEP101'`,
			`INSERT INTO unit_credentials (account_id, version, password_verifier, encrypted_password, assigned_at)
			SELECT account_id, 1, $1, 'sealed-A', now() FROM unit_accounts WHERE username = 'PROP001-DEP101'`},
		{"retired_unit_verifiers", assignFirst, replaceFirst,
			`INSERT INTO retired_unit_verifiers (account_id, version, password_verifier)
			SELECT account_id, 1, $1 FROM unit_accounts WHERE username = 'PROP001-DEP101'`},
	} {
		for _, blank := range []struct{ name, value string }{
			{"empty", ""}, {"spaces", "  "}, {"tab", "\t"}, {"newline", "\n"},
			{"mixed", " \t\r\n "}, {"Unicode", "\u00a0\u2007\u202f"},
		} {
			t.Run(tc.table+"/"+blank.name, func(t *testing.T) {
				ctx, db := unitAccountFixture(t)
				unitWrite(t, ctx, db, registerUnits+tc.initial, "")
				err := db.WithinTx(ctx, func(tx pgx.Tx) error {
					if _, err := tx.Exec(ctx, tc.prepare); err != nil {
						return err
					}
					_, err := tx.Exec(ctx, tc.insert, blank.value)
					return err
				})
				var violation *pgconn.PgError
				if !errors.As(err, &violation) || violation.Code != "23514" || violation.TableName != tc.table {
					t.Fatalf("expected blank verifier check on %s, got %v", tc.table, err)
				}
				var unchanged bool
				err = db.Pool.QueryRow(ctx, `SELECT NOT EXISTS (SELECT FROM retired_unit_verifiers)
					AND CASE WHEN $1 THEN a.credential_version = 1 AND c.version = 1
						AND c.password_verifier = 'verifier-A' AND c.encrypted_password = 'sealed-A'
						AND c.assigned_at = '2026-12-01 09:00:00-05'
					ELSE a.credential_version = 0 AND c.account_id IS NULL END
					FROM unit_accounts a LEFT JOIN unit_credentials c USING (account_id)
					WHERE a.username = 'PROP001-DEP101'`, tc.initial != "").Scan(&unchanged)
				if err != nil || !unchanged {
					t.Fatalf("rejected verifier left a partial assignment, error=%v", err)
				}
			})
		}
	}
}

func TestIdentityUnitAccountArchiveAfterReplacement(t *testing.T) {
	ctx, db := unitAccountFixture(t)
	unitWrite(t, ctx, db, registerUnits+assignFirst, "")
	unitWrite(t, ctx, db, replaceFirst+`
		INSERT INTO retired_unit_verifiers (account_id, version, password_verifier)
		SELECT account_id, 1, 'verifier-A' FROM unit_accounts WHERE username = 'PROP001-DEP101'`, "")

	var valid bool
	err := db.Pool.QueryRow(ctx, `SELECT a.credential_version = 2 AND c.version = 2
		AND c.password_verifier = 'verifier-B' AND c.encrypted_password = 'sealed-B'
		AND c.assigned_at = '2026-12-02 09:00:00-05'
		AND v.version = 1 AND v.password_verifier = 'verifier-A'
		FROM unit_accounts a JOIN unit_credentials c USING (account_id)
		JOIN retired_unit_verifiers v USING (account_id)
		WHERE a.username = 'PROP001-DEP101'`).Scan(&valid)
	if err != nil || !valid {
		t.Fatalf("unexpected current credential or archived verifier after commit, error=%v", err)
	}
}

func TestIdentityUnitAccountHistory(t *testing.T) {
	ctx, db := unitAccountFixture(t)
	unitWrite(t, ctx, db, registerUnits+assignFirst, "")
	unitWrite(t, ctx, db, archiveFirst+replaceFirst, "")
	unitWrite(t, ctx, db, "INSERT INTO retired_unit_verifiers SELECT * FROM retired_unit_verifiers", "23505")
	unitWrite(t, ctx, db, "DELETE FROM retired_unit_verifiers", "23514")
	unitWrite(t, ctx, db, "TRUNCATE retired_unit_verifiers", "23514")
	unitWrite(t, ctx, db, "UPDATE retired_unit_verifiers SET password_verifier = 'changed'", "23514")
	var valid bool
	err := db.Pool.QueryRow(ctx, `SELECT to_jsonb(v) = jsonb_build_object(
		'account_id', '00000000-0000-4000-8000-000000000001', 'version', 1, 'password_verifier', 'verifier-A')
		FROM retired_unit_verifiers v`).Scan(&valid)
	if err != nil || !valid {
		t.Fatalf("expected only the outgoing verifier and its account/version key, error=%v", err)
	}

	// The same version number on a different unit has an independent history.
	unitWrite(t, ctx, db, `INSERT INTO unit_credentials (account_id, version, password_verifier, encrypted_password, assigned_at)
		SELECT account_id, 1, 'verifier-C', 'sealed-C', '2026-12-01 10:00:00-05' FROM unit_accounts WHERE username = 'PROP001-DEP04';
		UPDATE unit_accounts SET credential_version = 1 WHERE username = 'PROP001-DEP04';`, "")
	unitWrite(t, ctx, db, archiveFirst+`
		UPDATE unit_accounts SET credential_version = 2 WHERE username = 'PROP001-DEP04';
		DELETE FROM unit_credentials WHERE version = 1;
		INSERT INTO unit_credentials (account_id, version, password_verifier, encrypted_password, assigned_at)
		SELECT account_id, 2, 'verifier-D', 'sealed-D', '2026-12-01 10:00:00.000001-05'
		FROM unit_accounts WHERE username = 'PROP001-DEP04'`, "")
	var assignedAt time.Time
	err = db.Pool.QueryRow(ctx, `SELECT c.assigned_at FROM unit_credentials c JOIN unit_accounts a USING (account_id)
		WHERE a.username = 'PROP001-DEP04' AND c.version = 2`).Scan(&assignedAt)
	if err != nil || !assignedAt.Equal(time.Date(2026, 12, 1, 15, 0, 0, 1000, time.UTC)) {
		t.Fatalf("unexpected replacement time %v, error=%v", assignedAt, err)
	}
	var first, second string
	err = db.Pool.QueryRow(ctx, `SELECT max(v.password_verifier) FILTER (WHERE a.username = 'PROP001-DEP101'),
		max(v.password_verifier) FILTER (WHERE a.username = 'PROP001-DEP04')
		FROM retired_unit_verifiers v JOIN unit_accounts a USING (account_id) WHERE v.version = 1`).Scan(&first, &second)
	if err != nil || first != "verifier-A" || second != "verifier-C" {
		t.Fatalf("unexpected per-account history, error=%v", err)
	}
}

func TestIdentityUnitAccountCleanup(t *testing.T) {
	ctx, db := unitAccountFixture(t)
	peer := newIdentityFixture(t, ctx)
	fn := pgx.Identifier{db.schema, "reject_unit_identity_change"}.Sanitize()
	unitWrite(t, ctx, peer, `CREATE TABLE peer_units (id int);
		CREATE TRIGGER guard BEFORE DELETE ON peer_units FOR EACH ROW EXECUTE FUNCTION `+fn+"()", "")
	var dependency *pgconn.PgError
	if err := db.Close(); !errors.As(err, &dependency) || dependency.Code != "2BP01" {
		t.Fatalf("expected peer dependency to block cleanup, got %v", err)
	}
	unitWrite(t, ctx, peer, "DROP TRIGGER guard ON peer_units", "")
	if err := db.Close(); err != nil {
		t.Fatalf("retry after releasing peer dependency: %v", err)
	}
	unitWrite(t, ctx, peer, "INSERT INTO peer_units VALUES (101)", "")
}
