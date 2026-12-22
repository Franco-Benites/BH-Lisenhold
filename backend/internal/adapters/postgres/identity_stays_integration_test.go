//go:build integration

package postgres

import (
	"context"
	"errors"
	"io/fs"
	"testing"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgconn"
)

// Exercise the real migrations through T017 without the later session tables.
func stayFixture(t *testing.T) (context.Context, *IdentityTestDB) {
	t.Helper()
	ctx, db := unitAccountFixture(t)
	migration, err := fs.ReadFile(db.migrations, "002_03_stays.sql")
	if err != nil {
		t.Fatal(err)
	}
	unitWrite(t, ctx, db, string(migration), "")
	unitWrite(t, ctx, db, registerUnits+assignFirst, "")
	return ctx, db
}

const openStay = `
	INSERT INTO stays (stay_id, account_id, start_version, occupant_name, move_in_date, started_at)
	SELECT '00000000-0000-4000-8000-000000000021', account_id, 1, 'Alex Lee',
		'2026-12-01', '2026-12-01 09:00-05' FROM unit_accounts WHERE username = 'PROP001-DEP101';`

const closeStay = `
	UPDATE stays SET move_out_date = '2026-12-01', closed_at = '2026-12-02 09:00-05'
	WHERE stay_id = '00000000-0000-4000-8000-000000000021';`

const linkPhone = `
	INSERT INTO device_links (device_link_id, account_id, stay_id, client_handle_digest, display_label, linked_at)
	SELECT gen_random_uuid(), account_id, stay_id, 'handle-A', 'Phone', '2026-12-01 10:00-05'
	FROM stays WHERE stay_id = '00000000-0000-4000-8000-000000000021';`

func TestIdentityStayConstraints(t *testing.T) {
	ctx, db := stayFixture(t)
	const insert = `INSERT INTO stays (stay_id, account_id, start_version, occupant_name, move_in_date, started_at)
		SELECT gen_random_uuid(), account_id, `
	const target = ` FROM unit_accounts WHERE username = 'PROP001-DEP101'`
	for _, tc := range []struct{ name, values string }{
		{"zero version", "0, 'Alex', '2026-12-01', now()"},
		{"empty name", "1, '', '2026-12-01', now()"},
		{"blank name", "1, '  ', '2026-12-01', now()"},
		{"leading tab", "1, E'\\tAlex', '2026-12-01', now()"},
		{"trailing Unicode space", "1, 'Alex\u00a0', '2026-12-01', now()"},
		{"infinite arrival", "1, 'Alex', '-infinity', now()"},
		{"infinite confirmation", "1, 'Alex', '2026-12-01', 'infinity'"},
	} {
		t.Run(tc.name, func(t *testing.T) {
			unitWrite(t, ctx, db, insert+tc.values+target, "23514")
		})
	}
	unitWrite(t, ctx, db, insert+"2, 'Alex', '2026-12-01', now()"+target, "23503")
	unitWrite(t, ctx, db, openStay, "")
	for _, tc := range []struct{ name, state, sql string }{
		{"second open stay", "23505", insert + "2, 'Sam', '2026-12-01', now()" + target},
		{"departure alone", "23514", "UPDATE stays SET move_out_date = '2026-12-01'"},
		{"closure alone", "23514", "UPDATE stays SET closed_at = now()"},
		{"departure before arrival", "23514", "UPDATE stays SET move_out_date = '2026-11-30', closed_at = '2026-12-02 09:00-05'"},
		{"closure before start", "23514", "UPDATE stays SET move_out_date = '2026-12-01', closed_at = '2026-12-01 08:59-05'"},
		{"change name", "23514", "UPDATE stays SET occupant_name = 'Sam'"},
		{"delete stay", "23514", "DELETE FROM stays"},
		{"closure without retirement", "23503", closeStay},
		{"replacement without closure", "23503", archiveFirst + replaceFirst},
	} {
		t.Run(tc.name, func(t *testing.T) {
			unitWrite(t, ctx, db, tc.sql, tc.state)
		})
	}
	unitWrite(t, ctx, db, closeStay+archiveFirst+replaceFirst, "")
	unitWrite(t, ctx, db, insert+"1, 'Sam', '2026-12-01', now()"+target, "23505")
	unitWrite(t, ctx, db, "UPDATE stays SET move_out_date = NULL, closed_at = NULL", "23514")
}

func TestIdentityDeviceLinkScope(t *testing.T) {
	ctx, db := stayFixture(t)
	unitWrite(t, ctx, db, openStay+linkPhone, "")
	const link = `INSERT INTO device_links (device_link_id, account_id, stay_id, client_handle_digest, display_label, linked_at)
		SELECT gen_random_uuid(), account_id, stay_id, `
	for _, tc := range []struct{ name, state, sql string }{
		{"duplicate handle", "23505", linkPhone},
		{"cross account", "23503", `INSERT INTO device_links (device_link_id, account_id, stay_id, client_handle_digest, display_label, linked_at)
			SELECT gen_random_uuid(), a.account_id, s.stay_id, 'other', 'Phone', now()
			FROM stays s CROSS JOIN unit_accounts a WHERE a.username = 'PROP001-DEP04'`},
		{"empty digest", "23514", link + "'', 'Phone', now() FROM stays"},
		{"blank label", "23514", link + "'other', E'\\t', now() FROM stays"},
		{"unlink before linking", "23514", "UPDATE device_links SET unlinked_at = '2026-12-01 09:59-05'"},
		{"active link at closure", "23503", archiveFirst + replaceFirst + closeStay},
		{"delete instead of unlink", "23514", archiveFirst + replaceFirst + closeStay + "DELETE FROM device_links"},
		{"truncate links", "23514", "TRUNCATE device_links"},
		{"rewrite handle", "23514", "UPDATE device_links SET client_handle_digest = 'other'"},
	} {
		t.Run(tc.name, func(t *testing.T) {
			unitWrite(t, ctx, db, tc.sql, tc.state)
		})
	}
	unitWrite(t, ctx, db, `UPDATE device_links SET unlinked_at = '2026-12-01 10:00-05';`, "")
	unitWrite(t, ctx, db, "UPDATE device_links SET unlinked_at = NULL", "23514")
	unitWrite(t, ctx, db, linkPhone+link+"'handle-B', 'Tablet', '2026-12-01 11:00-05' FROM stays", "")
	// Another account can use the same client handle and start version.
	unitWrite(t, ctx, db, `
		UPDATE unit_accounts SET credential_version = 1 WHERE username = 'PROP001-DEP04';
		INSERT INTO unit_credentials (account_id, version, password_verifier, encrypted_password, assigned_at)
			SELECT account_id, 1, 'verifier-X', 'sealed-X', '2026-12-01 09:00-05'
			FROM unit_accounts WHERE username = 'PROP001-DEP04';
		INSERT INTO stays (stay_id, account_id, start_version, occupant_name, move_in_date, started_at)
			SELECT gen_random_uuid(), account_id, 1, 'Sam', '2026-12-01', '2026-12-01 09:00-05'
			FROM unit_accounts WHERE username = 'PROP001-DEP04';`+
		link+"'handle-A', 'Phone', '2026-12-01 10:00-05' FROM stays WHERE occupant_name = 'Sam'", "")
	var active, archived, accounts int
	err := db.Pool.QueryRow(ctx, `SELECT count(*) FILTER (WHERE unlinked_at IS NULL),
		count(unlinked_at), count(DISTINCT account_id) FROM device_links`).Scan(&active, &archived, &accounts)
	if err != nil || active != 3 || archived != 1 || accounts != 2 {
		t.Fatalf("active=%d archived=%d accounts=%d error=%v", active, archived, accounts, err)
	}
}

func TestIdentityStayUnlinkTime(t *testing.T) {
	const late = `UPDATE device_links SET unlinked_at = '2026-12-02 14:00:00.000001+00';`
	const depart = archiveFirst + replaceFirst + closeStay
	for _, tc := range []struct{ name, prepare, reject string }{
		{"close first", "", depart + late},
		{"unlink first", "", late + depart},
		{"previously unlinked", late, depart},
		{"archived link inserted after closure", "", depart + `
			UPDATE device_links SET unlinked_at = '2026-12-02 14:00+00';
			INSERT INTO device_links (device_link_id, account_id, stay_id, client_handle_digest,
				display_label, linked_at, unlinked_at)
			SELECT gen_random_uuid(), account_id, stay_id, 'handle-B', 'Tablet',
				'2026-12-01 11:00-05', '2026-12-02 14:00:00.000001+00' FROM stays;`},
	} {
		t.Run(tc.name, func(t *testing.T) {
			ctx, db := stayFixture(t)
			unitWrite(t, ctx, db, openStay+linkPhone, "")
			if tc.prepare != "" {
				unitWrite(t, ctx, db, tc.prepare, "")
			}
			unitWrite(t, ctx, db, tc.reject, "23514")
			var intact bool
			err := db.Pool.QueryRow(ctx, `SELECT s.closed_at IS NULL AND s.move_out_date IS NULL
				AND d.unlinked_at IS NOT DISTINCT FROM
					CASE WHEN $1 THEN TIMESTAMPTZ '2026-12-02 14:00:00.000001+00' END
				AND a.credential_version = 1 AND c.version = 1 AND c.password_verifier = 'verifier-A'
				AND NOT EXISTS (SELECT FROM retired_unit_verifiers)
				FROM unit_accounts a JOIN unit_credentials c USING (account_id)
				JOIN stays s USING (account_id) JOIN device_links d USING (account_id, stay_id)
				WHERE a.username = 'PROP001-DEP101'`, tc.prepare != "").Scan(&intact)
			if err != nil || !intact {
				t.Fatalf("late unlink did not roll back cleanly, error=%v", err)
			}
		})
	}
}

func TestIdentityStayConcurrentUnlink(t *testing.T) {
	ctx, db := stayFixture(t)
	unitWrite(t, ctx, db, openStay, "")
	const depart = archiveFirst + replaceFirst + closeStay
	// A second connection records a completed link after the closer took its snapshot.
	err := db.WithinTx(ctx, func(tx pgx.Tx) error {
		if _, err := tx.Exec(ctx, "SET TRANSACTION ISOLATION LEVEL REPEATABLE READ; SELECT stay_id FROM stays"); err != nil {
			return err
		}
		unitWrite(t, ctx, db, linkPhone+`
			UPDATE device_links SET unlinked_at = '2026-12-02 14:00:00.000001+00';`, "")
		_, err := tx.Exec(ctx, depart)
		return err
	})
	var conflict *pgconn.PgError
	if !errors.As(err, &conflict) || conflict.Code != "40001" {
		t.Fatalf("expected stale closure to abort, got %v", err)
	}
	// With a fresh snapshot the actual time violation is visible.
	unitWrite(t, ctx, db, depart, "23514")
}

func TestIdentityStayUnlinkBeforeClosure(t *testing.T) {
	ctx, db := stayFixture(t)
	unitWrite(t, ctx, db, openStay+linkPhone, "")
	unitWrite(t, ctx, db, `
		UPDATE device_links SET unlinked_at = '2026-12-02 13:59:59.999999+00';`+
		closeStay+archiveFirst+replaceFirst, "")
	var valid bool
	err := db.Pool.QueryRow(ctx, `SELECT s.closed_at = '2026-12-02 14:00+00'
		AND s.move_out_date = DATE '2026-12-01' AND d.unlinked_at = '2026-12-02 13:59:59.999999+00'
		FROM stays s JOIN device_links d USING (account_id, stay_id)
		WHERE s.stay_id = '00000000-0000-4000-8000-000000000021'`).Scan(&valid)
	if err != nil || !valid {
		t.Fatalf("unlink-first closure did not preserve both instants, error=%v", err)
	}
}

func TestIdentityStaySameDayHandover(t *testing.T) {
	ctx, db := stayFixture(t)
	unitWrite(t, ctx, db, openStay+linkPhone, "")
	const endStay = archiveFirst + replaceFirst + closeStay + `
		UPDATE device_links SET unlinked_at = '2026-12-02 09:00-05';`
	unitWrite(t, ctx, db, endStay+"SELECT 1/0", "22012")
	var valid bool
	err := db.Pool.QueryRow(ctx, `SELECT a.credential_version = 1 AND c.version = 1
		AND c.password_verifier = 'verifier-A' AND c.encrypted_password = 'sealed-A'
		AND s.move_out_date IS NULL AND s.closed_at IS NULL AND d.unlinked_at IS NULL
		AND NOT EXISTS (SELECT FROM retired_unit_verifiers)
		FROM unit_accounts a JOIN unit_credentials c USING (account_id)
		JOIN stays s USING (account_id) JOIN device_links d USING (account_id, stay_id)
		WHERE a.username = 'PROP001-DEP101'`).Scan(&valid)
	if err != nil || !valid {
		t.Fatalf("failed closure left a partial change, error=%v", err)
	}
	unitWrite(t, ctx, db, endStay, "")
	unitWrite(t, ctx, db, linkPhone, "23503")
	// A separate confirmation starts a new stay on the same Lima calendar date.
	unitWrite(t, ctx, db, `
		INSERT INTO retired_unit_verifiers (account_id, version, password_verifier)
			SELECT account_id, version, password_verifier FROM unit_credentials;
		UPDATE unit_credentials SET version = 3, password_verifier = 'verifier-C',
			encrypted_password = 'sealed-C', assigned_at = '2026-12-02 10:00-05';
		UPDATE unit_accounts SET credential_version = 3 WHERE username = 'PROP001-DEP101';
		INSERT INTO stays (stay_id, account_id, start_version, occupant_name, move_in_date, started_at)
			SELECT gen_random_uuid(), account_id, 3, 'Sam', '2026-12-01', '2026-12-02 10:00-05'
			FROM unit_accounts WHERE username = 'PROP001-DEP101';
		INSERT INTO device_links (device_link_id, account_id, stay_id, client_handle_digest, display_label, linked_at)
			SELECT gen_random_uuid(), account_id, stay_id, 'handle-A', 'Phone', '2026-12-02 11:00-05'
			FROM stays WHERE closed_at IS NULL;`, "")
	err = db.Pool.QueryRow(ctx, `SELECT old.stay_id <> fresh.stay_id AND old.occupant_name = 'Alex Lee'
		AND fresh.occupant_name = 'Sam' AND old.move_out_date = fresh.move_in_date
		AND fresh.move_in_date = DATE '2026-12-01' AND fresh.closed_at IS NULL
		AND old.closed_at = '2026-12-02 14:00+00' AND fresh.started_at = '2026-12-02 15:00+00'
		AND prior.unlinked_at = old.closed_at AND current_link.unlinked_at IS NULL
		AND prior.device_link_id <> current_link.device_link_id AND prior.client_handle_digest = current_link.client_handle_digest
		FROM stays old JOIN stays fresh USING (account_id)
		JOIN device_links prior ON prior.stay_id = old.stay_id
		JOIN device_links current_link ON current_link.stay_id = fresh.stay_id
		WHERE old.start_version = 1 AND fresh.start_version = 3`).Scan(&valid)
	if err != nil || !valid {
		t.Fatalf("same-day handover did not preserve both stays and links, error=%v", err)
	}
}
