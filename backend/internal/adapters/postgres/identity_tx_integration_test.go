//go:build integration

package postgres

import (
	"context"
	"errors"
	"fmt"
	"io/fs"
	"os"
	"strings"
	"testing"
	"testing/fstest"
	"time"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgconn"
	"github.com/jackc/pgx/v5/pgxpool"

	"github.com/Franco-Benites/BH-Lisenhold/backend/internal/identity/application"
	"github.com/Franco-Benites/BH-Lisenhold/backend/internal/identity/domain"
)

// Exercise the runner independently of the four identity schema tasks.
// Only the registry key comes from the real isolated fixture.
func runnerFixture(t *testing.T, ctx context.Context) (*IdentityTestDB, fstest.MapFS) {
	t.Helper()
	db := newIdentityFixture(t, ctx)
	registry, err := os.ReadFile("../../../migrations/002_00_unit_registry.sql")
	if err != nil {
		t.Fatal(err)
	}
	files := fstest.MapFS{
		"002_00_unit_registry.sql": {Data: registry},
		"002_01_owner.sql":         {Data: []byte("CREATE TABLE probe (unit_id uuid REFERENCES rental_units(id))")},
		"002_02_unit_accounts.sql": {Data: []byte("ALTER TABLE probe ADD COLUMN note text")},
		"002_03_stays.sql":         {Data: []byte("ALTER TABLE probe ALTER COLUMN note SET NOT NULL")},
		"002_04_access.sql":        {Data: []byte("CREATE INDEX ON probe (note)")},
	}
	db.migrations = files
	if err := db.Reset(ctx); err != nil {
		t.Fatal(err)
	}
	return db, files
}

const probeUnit = "00000000-0000-4000-8000-000000000101"

func checkProbe(t *testing.T, ctx context.Context, db *IdentityTestDB, want int) {
	t.Helper()
	var units, probes int
	var schema string
	err := db.Pool.QueryRow(ctx, `SELECT current_schema(), (SELECT count(*) FROM rental_units),
		(SELECT count(*) FROM probe)`).Scan(&schema, &units, &probes)
	if err != nil || schema != db.schema || units != want || probes != want {
		t.Fatalf("schema=%q units=%d probes=%d, want %q and %d each, error=%v", schema, units, probes, db.schema, want, err)
	}
}

func TestIdentityGuardedReset(t *testing.T) {
	ctx, cancel := context.WithTimeout(context.Background(), 30*time.Second)
	defer cancel()
	db, files := runnerFixture(t, ctx)
	other, _ := runnerFixture(t, ctx)
	for _, target := range []*IdentityTestDB{db, other} {
		if _, err := target.Pool.Exec(ctx, `INSERT INTO rental_units VALUES (gen_random_uuid());
			INSERT INTO probe SELECT id, 'retained' FROM rental_units`); err != nil {
			t.Fatal(err)
		}
	}

	// A second owner cannot claim or reset the first fixture's schema.
	duplicate, err := OpenIdentityTestDB(ctx, os.Getenv("TEST_DATABASE_URL"), db.schema)
	if err == nil {
		duplicate.Close()
		t.Fatal("opened an existing schema")
	}
	checkProbe(t, ctx, db, 1)

	if err := db.ResetIntegrated(ctx); !errors.Is(err, fs.ErrNotExist) {
		t.Fatalf("missing 003 registry must not fall back to the fixture: %v", err)
	}
	checkProbe(t, ctx, db, 1)
	last := files["002_04_access.sql"]
	files["002_04_access.sql"] = &fstest.MapFile{Data: []byte("SELECT 1/0")}
	var failure *pgconn.PgError
	if err := db.Reset(ctx); !errors.As(err, &failure) || failure.Code != "22012" {
		t.Fatalf("expected failure in final migration, got %v", err)
	}
	checkProbe(t, ctx, db, 1)
	files["002_04_access.sql"] = last
	if err := db.Reset(ctx); err != nil {
		t.Fatal(err)
	}
	checkProbe(t, ctx, db, 0)
	checkProbe(t, ctx, other, 1)

	files["003_01_registry.sql"] = &fstest.MapFile{Data: []byte("ALTER TABLE rental_units ADD COLUMN registry_marker boolean")}
	if err := db.ResetIntegrated(ctx); err != nil {
		t.Fatal(err)
	}
	if _, err := db.Pool.Exec(ctx, "SELECT registry_marker FROM rental_units"); err != nil {
		t.Fatal(err)
	}
	if err := db.Close(); err != nil {
		t.Fatal(err)
	}
	var removed bool
	if err := other.Pool.QueryRow(ctx, "SELECT to_regnamespace($1) IS NULL", db.schema).Scan(&removed); err != nil || !removed {
		t.Fatalf("fixture schema survived close: %v", err)
	}
	checkProbe(t, ctx, other, 1)
}

func TestIdentityGuardedResetWithTemporaryRegistry(t *testing.T) {
	for _, tc := range []struct {
		name  string
		reset func(*IdentityTestDB, context.Context) error
	}{
		{"isolated", (*IdentityTestDB).Reset},
		{"integrated", (*IdentityTestDB).ResetIntegrated},
	} {
		t.Run(tc.name, func(t *testing.T) {
			ctx, cancel := context.WithTimeout(context.Background(), 30*time.Second)
			defer cancel()
			db, files := runnerFixture(t, ctx)
			files["003_01_registry.sql"] = &fstest.MapFile{Data: []byte("ALTER TABLE rental_units ADD COLUMN registry_marker boolean")}

			// Keep a second session open to check that cleanup stays local.
			peer, err := db.Pool.Acquire(ctx)
			if err != nil {
				t.Fatal(err)
			}
			defer peer.Release()
			if _, err := peer.Exec(ctx, "CREATE TEMP TABLE probe AS SELECT 'peer' AS note"); err != nil {
				t.Fatal(err)
			}

			// A temporary probe would intercept ALTER TABLE before the last migration.
			if _, err := db.Pool.Exec(ctx, `INSERT INTO rental_units VALUES (gen_random_uuid());
				CREATE TEMP TABLE probe AS SELECT 'session' AS note`); err != nil {
				t.Fatal(err)
			}
			var before, after int
			if err := db.Pool.QueryRow(ctx, "SELECT pg_backend_pid()").Scan(&before); err != nil {
				t.Fatal(err)
			}
			last := files["002_04_access.sql"]
			files["002_04_access.sql"] = &fstest.MapFile{Data: []byte("SELECT 1/0")}
			var failure *pgconn.PgError
			if err := tc.reset(db, ctx); !errors.As(err, &failure) || failure.Code != "22012" {
				t.Errorf("expected failure in final migration, got %v", err)
			}
			var marker string
			var units int
			err = db.Pool.QueryRow(ctx, `SELECT pg_backend_pid(), (SELECT count(*) FROM rental_units),
				(SELECT note FROM pg_temp.probe)`).Scan(&after, &units, &marker)
			if err != nil || after != before || units != 1 || marker != "session" {
				t.Fatalf("rollback: backend %d -> %d, units=%d, marker=%q, error=%v", before, after, units, marker, err)
			}

			// The foreign key must reference the fixture registry on retry.
			files["002_04_access.sql"] = last
			if _, err := db.Pool.Exec(ctx, "CREATE TEMP TABLE rental_units (id uuid PRIMARY KEY)"); err != nil {
				t.Fatal(err)
			}
			if err := tc.reset(db, ctx); err != nil {
				t.Fatalf("reset with temporary registry: %v", err)
			}
			var cleared bool
			err = db.Pool.QueryRow(ctx, `SELECT pg_backend_pid(), to_regclass('pg_temp.probe') IS NULL
				AND to_regclass('pg_temp.rental_units') IS NULL`).Scan(&after, &cleared)
			if err != nil || after != before || !cleared {
				t.Fatalf("backend %d -> %d, temp tables cleared=%t, error=%v", before, after, cleared, err)
			}
			checkProbe(t, ctx, db, 0)
			if err := peer.QueryRow(ctx, "SELECT note FROM pg_temp.probe").Scan(&marker); err != nil || marker != "peer" {
				t.Fatalf("peer marker=%q, error=%v", marker, err)
			}
		})
	}
}

func TestIdentityGuardedSchemaBoundaries(t *testing.T) {
	ctx, cancel := context.WithTimeout(context.Background(), 30*time.Second)
	defer cancel()
	db, _ := runnerFixture(t, ctx)
	other, _ := runnerFixture(t, ctx)

	// A reused connection may retain a previous caller's search path.
	if _, err := db.Pool.Exec(ctx, "SET search_path TO "+pgx.Identifier{other.schema}.Sanitize()); err != nil {
		t.Fatal(err)
	}
	if err := db.Reset(ctx); err != nil {
		t.Fatalf("reset must use its own schema: %v", err)
	}
	checkProbe(t, ctx, db, 0)
	checkProbe(t, ctx, other, 0)

	// A cascade would silently remove a constraint belonging to another fixture.
	ref := pgx.Identifier{db.schema, "rental_units"}.Sanitize()
	if _, err := other.Pool.Exec(ctx, "ALTER TABLE probe ADD CONSTRAINT external_ref FOREIGN KEY (unit_id) REFERENCES "+ref+"(id)"); err != nil {
		t.Fatal(err)
	}
	var dependency *pgconn.PgError
	if err := db.Reset(ctx); !errors.As(err, &dependency) || dependency.Code != "2BP01" {
		t.Fatalf("expected dependent schema to prevent reset: %v", err)
	}
	if _, err := other.Pool.Exec(ctx, "ALTER TABLE probe DROP CONSTRAINT external_ref"); err != nil {
		t.Fatal(err)
	}
	checkProbe(t, ctx, db, 0)
}

func TestIdentityGuardedExternalPartition(t *testing.T) {
	for _, action := range []string{"reset", "close"} {
		t.Run(action, func(t *testing.T) {
			ctx, cancel := context.WithTimeout(context.Background(), 15*time.Second)
			defer cancel()
			db, _ := runnerFixture(t, ctx)
			peer, _ := runnerFixture(t, ctx)
			partition := pgx.Identifier{peer.schema, "unit_101"}.Sanitize()
			if _, err := db.Pool.Exec(ctx, `
				CREATE TABLE units (number int) PARTITION BY LIST (number);
				CREATE TABLE unit_102 PARTITION OF units FOR VALUES IN (102);
				CREATE TABLE `+partition+` PARTITION OF units FOR VALUES IN (101);
				INSERT INTO units VALUES (101), (102)`); err != nil {
				t.Fatal(err)
			}
			cleanup := db.Close
			if action == "reset" {
				cleanup = func() error { return db.Reset(ctx) }
			}
			checkPeer := func() {
				t.Helper()
				var unit int
				if err := peer.Pool.QueryRow(ctx, "SELECT number FROM unit_101").Scan(&unit); err != nil || unit != 101 {
					t.Fatalf("peer partition lost: unit=%d, error=%v", unit, err)
				}
			}
			err := cleanup()
			checkPeer()
			if err == nil {
				t.Fatal("cleanup accepted a partition owned by another schema")
			}
			var count int
			if err := db.Pool.QueryRow(ctx, "SELECT count(*) FROM units").Scan(&count); err != nil || count != 2 {
				t.Fatalf("failed cleanup changed the partition tree: count=%d, error=%v", count, err)
			}
			if _, err := db.Pool.Exec(ctx, "ALTER TABLE units DETACH PARTITION "+partition); err != nil {
				t.Fatal(err)
			}
			if err := cleanup(); err != nil {
				t.Fatalf("retry with only local partitions: %v", err)
			}
			checkPeer()
			var removed bool
			if err := peer.Pool.QueryRow(ctx, "SELECT to_regclass($1) IS NULL", db.schema+".units").Scan(&removed); err != nil || !removed {
				t.Fatalf("local parent survived cleanup: %v", err)
			}
		})
	}
}

func TestIdentityGuardedCloseRetry(t *testing.T) {
	for _, tc := range []struct{ name, sqlState string }{
		{"foreign key dependency", "2BP01"},
		{"temporary table lock", "55P03"},
		{"temporary schema name in use", "42P06"},
	} {
		t.Run(tc.name, func(t *testing.T) {
			ctx, cancel := context.WithTimeout(context.Background(), 15*time.Second)
			defer cancel()
			db, _ := runnerFixture(t, ctx)
			peer, _ := runnerFixture(t, ctx)
			if _, err := db.Pool.Exec(ctx, "INSERT INTO rental_units VALUES ($1)", probeUnit); err != nil {
				t.Fatal(err)
			}
			units := pgx.Identifier{db.schema, "rental_units"}.Sanitize()
			var release func() error
			switch tc.sqlState {
			case "2BP01":
				if _, err := peer.Pool.Exec(ctx, "ALTER TABLE probe ADD CONSTRAINT external_ref FOREIGN KEY (unit_id) REFERENCES "+units+"(id)"); err != nil {
					t.Fatal(err)
				}
				release = func() error {
					_, err := peer.Pool.Exec(ctx, "ALTER TABLE probe DROP CONSTRAINT external_ref")
					return err
				}
			case "55P03":
				if _, err := db.Pool.Exec(ctx, "SET lock_timeout = '150ms'"); err != nil {
					t.Fatal(err)
				}
				tx, err := peer.Pool.Begin(ctx)
				if err != nil {
					t.Fatal(err)
				}
				defer tx.Rollback(ctx)
				if _, err := tx.Exec(ctx, "LOCK TABLE "+units+" IN ACCESS SHARE MODE"); err != nil {
					t.Fatal(err)
				}
				release = func() error { return tx.Rollback(ctx) }
			case "42P06":
				name := fmt.Sprintf("retiring_%d_test", db.oid)
				conflict, err := OpenIdentityTestDB(ctx, os.Getenv("TEST_DATABASE_URL"), name)
				if err != nil {
					t.Fatal(err)
				}
				defer conflict.Close()
				release = conflict.Close
			}

			var failure *pgconn.PgError
			if err := db.Close(); !errors.As(err, &failure) || failure.Code != tc.sqlState {
				t.Fatalf("expected cleanup failure %s, got %v", tc.sqlState, err)
			}
			if err := db.Pool.Ping(ctx); err != nil {
				t.Fatalf("cleanup failure closed the pool: %v", err)
			}
			var retained bool
			if err := peer.Pool.QueryRow(ctx, "SELECT EXISTS (SELECT FROM "+units+" WHERE id=$1)", probeUnit).Scan(&retained); err != nil || !retained {
				t.Fatalf("failed cleanup must preserve the original row: retained=%v, err=%v", retained, err)
			}
			if err := release(); err != nil {
				t.Fatal(err)
			}
			if err := db.Close(); err != nil {
				t.Fatalf("retry after removing the blocker: %v", err)
			}
			var removed bool
			if err := peer.Pool.QueryRow(ctx, "SELECT to_regnamespace($1) IS NULL", db.schema).Scan(&removed); err != nil || !removed {
				t.Fatalf("retry reported success but left the schema behind: removed=%v, err=%v", removed, err)
			}
			if err := db.Pool.Ping(ctx); err == nil {
				t.Fatal("successful cleanup left the pool open")
			}
			if err := db.Close(); err != nil {
				t.Fatalf("repeat close after success: %v", err)
			}
			checkProbe(t, ctx, peer, 0)
		})
	}
}

func TestIdentityGuardedSchemaReplacement(t *testing.T) {
	ctx, cancel := context.WithTimeout(context.Background(), 30*time.Second)
	defer cancel()
	first := newIdentityFixture(t, ctx)
	// A failed attempt must not turn a later retry into permission to
	// remove a new fixture that took the original name.
	if _, err := first.Pool.Exec(ctx, "CREATE VIEW pending AS SELECT 1"); err != nil {
		t.Fatal(err)
	}
	var dependency *pgconn.PgError
	if err := first.Close(); !errors.As(err, &dependency) || dependency.Code != "2BP01" {
		t.Fatalf("expected the view to prevent cleanup: %v", err)
	}
	if _, err := first.Pool.Exec(ctx, "DROP VIEW pending; DROP SCHEMA "+pgx.Identifier{first.schema}.Sanitize()); err != nil {
		t.Fatal(err)
	}
	replacement, err := OpenIdentityTestDB(ctx, os.Getenv("TEST_DATABASE_URL"), first.schema)
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() {
		if err := replacement.Close(); err != nil {
			t.Error(err)
		}
	})
	if _, err := replacement.Pool.Exec(ctx, "CREATE TABLE sentinel AS SELECT 101 AS unit_number"); err != nil {
		t.Fatal(err)
	}
	if err := first.Reset(ctx); !errors.Is(err, ErrUnsafeTestTarget) {
		t.Fatalf("reset of replacement schema: %v", err)
	}
	if err := first.Close(); !errors.Is(err, ErrUnsafeTestTarget) {
		t.Fatalf("cleanup of replacement schema: %v", err)
	}
	if err := first.Close(); err != nil {
		t.Fatalf("repeat close of released handle: %v", err)
	}
	var number int
	if err := replacement.Pool.QueryRow(ctx, "SELECT unit_number FROM sentinel").Scan(&number); err != nil || number != 101 {
		t.Fatalf("replacement data changed: unit=%d, error=%v", number, err)
	}
}

// Run a one-shot hook just before the selected fixture statement.
type beforeFixtureDDL struct {
	prefix string
	run    func()
}

func (b *beforeFixtureDDL) TraceQueryStart(ctx context.Context, _ *pgx.Conn, q pgx.TraceQueryStartData) context.Context {
	if b.run != nil && strings.HasPrefix(q.SQL, b.prefix) {
		run := b.run
		b.run = nil
		run()
	}
	return ctx
}

func (*beforeFixtureDDL) TraceQueryEnd(context.Context, *pgx.Conn, pgx.TraceQueryEndData) {}

func TestIdentityGuardedResetInterruptedDuringTempCleanup(t *testing.T) {
	ctx, cancel := context.WithTimeout(context.Background(), 30*time.Second)
	defer cancel()
	db, _ := runnerFixture(t, ctx)
	if _, err := db.Pool.Exec(ctx, `INSERT INTO rental_units VALUES (gen_random_uuid());
		INSERT INTO probe SELECT id, 'retained' FROM rental_units`); err != nil {
		t.Fatal(err)
	}

	peer := db.Pool
	t.Cleanup(peer.Close)
	interrupted, interrupt := context.WithCancel(ctx)
	defer interrupt()
	cfg := peer.Config()
	cfg.ConnConfig.Tracer = &beforeFixtureDDL{prefix: "DISCARD TEMP", run: interrupt}
	pool, err := pgxpool.NewWithConfig(ctx, cfg)
	if err != nil {
		t.Fatal(err)
	}
	db.Pool = pool
	if _, err := pool.Exec(ctx, "CREATE TEMP TABLE rental_units (id uuid PRIMARY KEY)"); err != nil {
		t.Fatal(err)
	}
	if err := db.Reset(interrupted); !errors.Is(err, context.Canceled) {
		t.Fatalf("expected interrupted cleanup, got %v", err)
	}
	var retained int
	if err := peer.QueryRow(ctx, "SELECT count(*) FROM probe WHERE note = 'retained'").Scan(&retained); err != nil || retained != 1 {
		t.Fatalf("interrupted reset left %d original rows, error=%v", retained, err)
	}
	if err := db.Reset(ctx); err != nil {
		t.Fatalf("retry after interrupted cleanup: %v", err)
	}
	checkProbe(t, ctx, db, 0)
}

func TestIdentityGuardedConcurrentReplacement(t *testing.T) {
	for _, tc := range []struct{ action, boundary, prefix string }{
		{"reset", "before rename", "ALTER SCHEMA "},
		{"close", "before rename", "ALTER SCHEMA "},
		{"reset", "before drop", "DROP TABLE "},
		{"close", "before drop", "DROP TABLE "},
	} {
		t.Run(tc.action+"/"+tc.boundary, func(t *testing.T) {
			ctx, cancel := context.WithTimeout(context.Background(), 15*time.Second)
			defer cancel()
			db, _ := runnerFixture(t, ctx)
			peer := db.Pool
			t.Cleanup(peer.Close)
			schema := pgx.Identifier{db.schema}.Sanitize()
			var swapErr error
			hook := &beforeFixtureDDL{prefix: tc.prefix, run: func() {
				// The competing transaction must either win intact or time out.
				_, swapErr = peer.Exec(ctx, `SET LOCAL lock_timeout = '500ms';
					DROP TABLE probe, rental_units RESTRICT;
					DROP SCHEMA `+schema+` RESTRICT;
					CREATE SCHEMA `+schema+`;
					CREATE TABLE rental_units AS SELECT 101 AS unit_number;
					CREATE TABLE probe (id int)`)
			}}
			cfg := peer.Config()
			cfg.ConnConfig.Tracer = hook
			pool, err := pgxpool.NewWithConfig(ctx, cfg)
			if err != nil {
				t.Fatal(err)
			}
			db.Pool = pool
			if tc.action == "reset" {
				err = db.Reset(ctx)
			} else {
				err = db.Close()
			}
			if hook.run != nil {
				t.Fatal("did not reach the concurrent replacement boundary")
			}
			if swapErr == nil {
				var number int
				if e := peer.QueryRow(ctx, "SELECT unit_number FROM rental_units").Scan(&number); e != nil || number != 101 {
					t.Fatalf("replacement was lost: unit=%d, error=%v", number, e)
				}
				if !errors.Is(err, ErrUnsafeTestTarget) {
					t.Fatalf("expected stale fixture refusal, got %v", err)
				}
				if tc.action == "reset" && !errors.Is(db.Close(), ErrUnsafeTestTarget) {
					t.Fatal("stale cleanup must also refuse the replacement")
				}
				if _, e := peer.Exec(ctx, "DROP TABLE probe, rental_units RESTRICT; DROP SCHEMA "+schema+" RESTRICT"); e != nil {
					t.Fatal(e)
				}
				return
			}
			var blocked *pgconn.PgError
			if !errors.As(swapErr, &blocked) || blocked.Code != "55P03" || err != nil {
				t.Fatalf("expected lock timeout and successful %s, swap=%v, runner=%v", tc.action, swapErr, err)
			}
			if tc.action == "reset" {
				checkProbe(t, ctx, db, 0)
			}
		})
	}
}

// The probe requires both the uncommitted unit and the caller's transaction.
type probeStore struct{ tx pgx.Tx }

func (s probeStore) InsertUnitAccount(ctx context.Context, account domain.UnitAccount) error {
	_, err := s.tx.Exec(ctx, "INSERT INTO probe VALUES ($1, $2)", string(account.UnitID), account.Username)
	return err
}

func (s probeStore) LoadUnit(ctx context.Context, id domain.UnitID) (application.UnitSnapshot, error) {
	var result application.UnitSnapshot
	err := s.tx.QueryRow(ctx, "SELECT note FROM probe WHERE unit_id=$1", string(id)).Scan(&result.Account.Username)
	return result, err
}

func TestIdentityTransactionBinding(t *testing.T) {
	ctx, cancel := context.WithTimeout(context.Background(), 30*time.Second)
	defer cancel()
	db, _ := runnerFixture(t, ctx)
	var bound pgx.Tx
	runner := IdentityTransactions{Pool: db.Pool, Bind: func(tx pgx.Tx) application.UnitStore {
		bound = tx
		return probeStore{tx}
	}}
	var writer application.TransactionRunner = runner
	var reader application.SnapshotReader = runner
	account := domain.UnitAccount{UnitID: probeUnit, Username: "PROP001-DEP101"}
	abort := errors.New("abort registration")
	err := db.WithinTx(ctx, func(tx pgx.Tx) error {
		if _, err := tx.Exec(ctx, "INSERT INTO rental_units VALUES ($1)", probeUnit); err != nil {
			return err
		}
		if err := runner.Bind(tx).InsertUnitAccount(ctx, account); err != nil {
			return err
		}
		return abort
	})
	if !errors.Is(err, abort) {
		t.Fatalf("expected the caller's error, got %v", err)
	}
	checkProbe(t, ctx, db, 0)

	// A deferred constraint can reject the commit after a successful callback.
	if _, err := db.Pool.Exec(ctx, "ALTER TABLE probe ALTER CONSTRAINT probe_unit_id_fkey DEFERRABLE INITIALLY DEFERRED"); err != nil {
		t.Fatal(err)
	}
	err = writer.WithinTx(ctx, func(store application.UnitStore) error {
		if err := store.InsertUnitAccount(ctx, account); err != nil {
			t.Fatalf("expected the constraint to be deferred: %v", err)
		}
		return nil
	})
	var violation *pgconn.PgError
	if !errors.As(err, &violation) || violation.Code != "23503" {
		t.Fatalf("expected a foreign key error at commit, got %v", err)
	}
	checkProbe(t, ctx, db, 0)

	insert := func(store application.UnitStore) error {
		var isolation string
		if err := bound.QueryRow(ctx, "SHOW transaction_isolation").Scan(&isolation); err != nil || isolation != "read committed" {
			t.Fatalf("write isolation=%q, error=%v", isolation, err)
		}
		if _, err := bound.Exec(ctx, "INSERT INTO rental_units VALUES ($1)", probeUnit); err != nil {
			return err
		}
		return store.InsertUnitAccount(ctx, account)
	}
	if err := writer.WithinTx(ctx, func(store application.UnitStore) error {
		if err := insert(store); err != nil {
			return err
		}
		return abort
	}); !errors.Is(err, abort) {
		t.Fatalf("expected rollback, got %v", err)
	}
	checkProbe(t, ctx, db, 0)
	if err := writer.WithinTx(ctx, insert); err != nil {
		t.Fatal(err)
	}
	checkProbe(t, ctx, db, 1)
	if _, err := bound.Exec(ctx, "SELECT 1"); !errors.Is(err, pgx.ErrTxClosed) {
		t.Fatalf("write transaction escaped the callback: %v", err)
	}
	err = reader.WithinSnapshot(ctx, func(store application.UnitReader) error {
		snapshot, err := store.LoadUnit(ctx, probeUnit)
		if err != nil || snapshot.Account.Username != account.Username {
			t.Fatalf("reading committed account: %v, %v", snapshot, err)
		}
		_, err = bound.Exec(ctx, "DELETE FROM probe")
		return err
	})
	var readOnly *pgconn.PgError
	if !errors.As(err, &readOnly) || readOnly.Code != "25006" {
		t.Fatalf("expected read-only transaction, got %v", err)
	}
	if _, err := bound.Exec(ctx, "SELECT 1"); !errors.Is(err, pgx.ErrTxClosed) {
		t.Fatalf("read transaction escaped the callback: %v", err)
	}
	checkProbe(t, ctx, db, 1)
}

func TestIdentityTransactionInterruption(t *testing.T) {
	ctx, cancel := context.WithTimeout(context.Background(), 30*time.Second)
	defer cancel()
	db, _ := runnerFixture(t, ctx)
	t.Run("panic", func(t *testing.T) {
		var bound pgx.Tx
		runner := IdentityTransactions{Pool: db.Pool, Bind: func(tx pgx.Tx) application.UnitStore {
			bound = tx
			return probeStore{tx}
		}}
		defer func() {
			if got := recover(); got != "synthetic interruption" {
				t.Fatalf("unexpected panic: %v", got)
			}
			if _, err := bound.Exec(ctx, "SELECT 1"); !errors.Is(err, pgx.ErrTxClosed) {
				t.Fatalf("transaction escaped the panic: %v", err)
			}
			checkProbe(t, ctx, db, 0)
		}()
		err := runner.WithinTx(ctx, func(store application.UnitStore) error {
			if _, err := bound.Exec(ctx, "INSERT INTO rental_units VALUES ($1)", probeUnit); err != nil {
				return err
			}
			if err := store.InsertUnitAccount(ctx, domain.UnitAccount{UnitID: probeUnit, Username: "PROP001-DEP101"}); err != nil {
				return err
			}
			// A separate connection must not observe the in-flight registration.
			checkProbe(t, ctx, db, 0)
			panic("synthetic interruption")
		})
		t.Fatalf("expected a panic, got %v", err)
	})
	t.Run("canceled before commit", func(t *testing.T) {
		writeCtx, stop := context.WithCancel(ctx)
		defer stop()
		err := db.WithinTx(writeCtx, func(tx pgx.Tx) error {
			if _, err := tx.Exec(writeCtx, "INSERT INTO rental_units VALUES ($1)", probeUnit); err != nil {
				return err
			}
			stop()
			return nil
		})
		if !errors.Is(err, context.Canceled) {
			t.Fatalf("expected canceled commit, got %v", err)
		}
		checkProbe(t, ctx, db, 0)
	})
}
