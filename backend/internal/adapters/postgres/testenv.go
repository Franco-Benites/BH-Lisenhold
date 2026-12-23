package postgres

import (
	"context"
	"errors"
	"fmt"
	"io/fs"
	"net/url"
	"os"
	"regexp"
	"strconv"
	"strings"
	"sync"
	"time"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
)

var ErrUnsafeTestTarget = errors.New("expected a disposable local PostgreSQL 17 test database and a fresh test schema")

// Stay within PostgreSQL's 63-byte identifier limit, including the suffix.
var testIdentifier = regexp.MustCompile(`^[a-z][a-z0-9_]{0,57}_test$`)

func identityTestTarget(dsn, schema string) (*url.URL, error) {
	target, err := url.Parse(dsn)
	if err != nil || (target.Scheme != "postgres" && target.Scheme != "postgresql") ||
		(target.Hostname() != "127.0.0.1" && target.Hostname() != "localhost" && target.Hostname() != "::1") ||
		target.Fragment != "" || !testIdentifier.MatchString(strings.TrimPrefix(target.Path, "/")) ||
		!testIdentifier.MatchString(schema) || strings.HasPrefix(schema, "pg_") {
		return nil, ErrUnsafeTestTarget
	}
	if port := target.Port(); port != "" {
		if number, err := strconv.ParseUint(port, 10, 16); err != nil || number == 0 {
			return nil, ErrUnsafeTestTarget
		}
	}
	options, err := url.ParseQuery(target.RawQuery)
	if err != nil {
		return nil, ErrUnsafeTestTarget
	}
	for key, values := range options {
		if key != "sslmode" || len(values) != 1 {
			return nil, ErrUnsafeTestTarget
		}
		switch values[0] {
		case "disable", "allow", "prefer", "require", "verify-ca", "verify-full":
		default:
			return nil, ErrUnsafeTestTarget
		}
	}
	return target, nil
}

// RunIdentityMigrations validates the target before invoking any callback.
// The registry foreign key must exist before 002, regardless of filename order.
func RunIdentityMigrations(dsn, schema string, integrated bool, apply func(string) error) error {
	if _, err := identityTestTarget(dsn, schema); err != nil {
		return err
	}
	files := []string{"002_00_unit_registry.sql", "002_01_owner.sql", "002_02_unit_accounts.sql", "002_03_stays.sql", "002_04_access.sql"}
	if integrated {
		files = append(files, "003_01_registry.sql")
	}
	for _, file := range files {
		if err := apply(file); err != nil {
			return fmt.Errorf("apply %s: %w", file, err)
		}
	}
	return nil
}

// IdentityTestDB owns one fresh schema. A reset or close must never adopt an
// existing schema, even if it has the same test name.
type IdentityTestDB struct {
	Pool       *pgxpool.Pool
	schema     string
	migrations fs.FS

	mu  sync.Mutex
	oid uint32
}

func OpenIdentityTestDB(ctx context.Context, dsn, schema string) (*IdentityTestDB, error) {
	target, err := identityTestTarget(dsn, schema)
	if err != nil {
		return nil, err
	}
	cfg, err := pgxpool.ParseConfig(dsn)
	if err != nil {
		return nil, ErrUnsafeTestTarget
	}
	database := strings.TrimPrefix(target.Path, "/")
	conn := cfg.ConnConfig
	if conn.Database != database || conn.Host != target.Hostname() {
		return nil, ErrUnsafeTestTarget
	}
	// Never resolve localhost through an external name service or inherit
	// a search path from the environment. Check each new physical connection.
	conn.LookupFunc = func(_ context.Context, host string) ([]string, error) {
		if host == "localhost" {
			return []string{"127.0.0.1", "::1"}, nil
		}
		if host != "127.0.0.1" && host != "::1" {
			return nil, ErrUnsafeTestTarget
		}
		return []string{host}, nil
	}
	conn.RuntimeParams = map[string]string{"search_path": schema}
	cfg.AfterConnect = func(ctx context.Context, c *pgx.Conn) error {
		var safe bool
		err := c.QueryRow(ctx, `SELECT current_database() = $1 AND
			current_setting('server_version_num')::int / 10000 = 17 AND
			current_setting('search_path') = $2`, database, schema).Scan(&safe)
		if err != nil || !safe {
			return ErrUnsafeTestTarget
		}
		return nil
	}
	pool, err := pgxpool.NewWithConfig(ctx, cfg)
	if err != nil {
		return nil, err
	}
	db := &IdentityTestDB{
		Pool: pool, schema: schema,
		// Go runs the test binary from internal/adapters/postgres.
		migrations: os.DirFS("../../../migrations"),
	}
	err = db.WithinTx(ctx, func(tx pgx.Tx) error {
		return db.createSchema(ctx, tx, &db.oid)
	})
	if err != nil {
		pool.Close()
		return nil, err
	}
	return db, nil
}

func (db *IdentityTestDB) WithinTx(ctx context.Context, run func(pgx.Tx) error) error {
	return withinTx(ctx, db.Pool, pgx.ReadWrite, run)
}

func (db *IdentityTestDB) createSchema(ctx context.Context, tx pgx.Tx, oid *uint32) error {
	if _, err := tx.Exec(ctx, "CREATE SCHEMA "+pgx.Identifier{db.schema}.Sanitize()); err != nil {
		return err
	}
	return tx.QueryRow(ctx, "SELECT oid FROM pg_catalog.pg_namespace WHERE nspname = $1", db.schema).Scan(oid)
}

func (db *IdentityTestDB) dropSchema(ctx context.Context, tx pgx.Tx) error {
	// A prior borrower may have changed the session's search path. Restore
	// the startup setting before any DDL and keep it on successful commit.
	if _, err := tx.Exec(ctx, "RESET search_path"); err != nil {
		return err
	}
	var owned bool
	err := tx.QueryRow(ctx, `SELECT EXISTS (
		SELECT FROM pg_catalog.pg_namespace
		WHERE oid = $1 AND nspname = $2 AND nspname = current_schema()
	)`, db.oid, db.schema).Scan(&owned)
	if err != nil {
		return err
	}
	if !owned {
		return ErrUnsafeTestTarget
	}

	// A peer can replace the original name after the check. Rename inside
	// this transaction, then recheck the OID under the uncommitted name.
	// A mismatch rolls back the rename. Neither DROP uses the public name.
	retiring := fmt.Sprintf("retiring_%d_test", db.oid)
	quoted := pgx.Identifier{retiring}.Sanitize()
	if _, err := tx.Exec(ctx, "ALTER SCHEMA "+pgx.Identifier{db.schema}.Sanitize()+" RENAME TO "+quoted); err != nil {
		return err
	}
	var tables, parents string
	// Drop the fixture tables together under RESTRICT. CASCADE could remove
	// foreign keys or views owned by another fixture in a different schema.
	err = tx.QueryRow(ctx, `SELECT
			coalesce(string_agg(format('%I.%I', n.nspname, c.relname), ', ' ORDER BY c.oid)
				FILTER (WHERE c.oid IS NOT NULL), ''),
			coalesce(string_agg(format('%I.%I', n.nspname, c.relname), ', ' ORDER BY c.oid)
				FILTER (WHERE c.relkind = 'p'), '')
		FROM pg_catalog.pg_namespace n LEFT JOIN pg_catalog.pg_class c
		  ON c.relnamespace = n.oid AND c.relkind IN ('r', 'p')
		WHERE n.oid = $1 AND n.nspname = $2
		GROUP BY n.oid`, db.oid, retiring).Scan(&tables, &parents)
	if errors.Is(err, pgx.ErrNoRows) {
		return ErrUnsafeTestTarget
	}
	if err != nil {
		return err
	}
	if parents != "" {
		// RESTRICT still drops attached partitions. Lock each tree before
		// checking its edges so a peer cannot attach or move a partition
		// between the check and DROP. The next statement sees committed DDL.
		if _, err := tx.Exec(ctx, "LOCK TABLE "+parents+" IN ACCESS EXCLUSIVE MODE"); err != nil {
			return err
		}
		var external bool
		err := tx.QueryRow(ctx, `SELECT EXISTS (
			SELECT FROM pg_catalog.pg_inherits i
			JOIN pg_catalog.pg_class parent ON parent.oid = i.inhparent
			JOIN pg_catalog.pg_class child ON child.oid = i.inhrelid
			WHERE parent.relnamespace = $1 AND parent.relkind = 'p'
			  AND child.relnamespace <> $1
		)`, db.oid).Scan(&external)
		if err != nil {
			return err
		}
		if external {
			return errors.New("cannot clean up a fixture with a partition in another schema")
		}
	}
	if tables != "" {
		if _, err := tx.Exec(ctx, "DROP TABLE "+tables+" RESTRICT"); err != nil {
			return err
		}
	}
	// Dropping tables removes their triggers, but the trigger functions remain.
	// A trigger in another schema must still prevent cleanup.
	if _, err := tx.Exec(ctx, "DROP FUNCTION IF EXISTS "+quoted+".reject_unit_identity_change(), "+
		quoted+".check_unit_retirement(), "+quoted+".check_stay_unlink_time(), "+
		quoted+".check_replacement_proof(), "+quoted+".guard_widget_reservation(), "+quoted+".preserve_registry_identity() RESTRICT"); err != nil {
		return err
	}
	_, err = tx.Exec(ctx, "DROP SCHEMA "+quoted+" RESTRICT")
	return err
}

// Reset installs the key-only registry fixture and all four identity migrations.
func (db *IdentityTestDB) Reset(ctx context.Context) error {
	return db.reset(ctx, false)
}

// ResetIntegrated requires the actual 003 registry migration, with no fallback.
func (db *IdentityTestDB) ResetIntegrated(ctx context.Context) error {
	return db.reset(ctx, true)
}

func (db *IdentityTestDB) reset(ctx context.Context, integrated bool) error {
	db.mu.Lock()
	defer db.mu.Unlock()
	var oid uint32
	err := db.WithinTx(ctx, func(tx pgx.Tx) error {
		if err := db.dropSchema(ctx, tx); err != nil {
			return err
		}
		// A reused session searches pg_temp first even after RESET search_path.
		// Clear its temporary tables in the same transaction as the migrations.
		if _, err := tx.Exec(ctx, "DISCARD TEMP"); err != nil {
			return err
		}
		if err := db.createSchema(ctx, tx, &oid); err != nil {
			return err
		}
		return RunIdentityMigrations(db.Pool.Config().ConnString(), db.schema, integrated, func(file string) error {
			var source fs.FS = db.migrations
			if file == "testdata/identity_registry.sql" {
				source = os.DirFS(".")
			}
			sql, err := fs.ReadFile(source, file)
			if err != nil {
				return err
			}
			_, err = tx.Exec(ctx, string(sql))
			return err
		})
	})
	if err == nil {
		db.oid = oid
	}
	return err
}

// Close uses an independent deadline so a canceled test can still clean up.
// Retry after a failed transaction. A stale handle must never target a replacement.
func (db *IdentityTestDB) Close() error {
	db.mu.Lock()
	defer db.mu.Unlock()
	if db.oid == 0 {
		return nil
	}
	ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
	defer cancel()
	var lostOwnership bool
	err := db.WithinTx(ctx, func(tx pgx.Tx) error {
		err := db.dropSchema(ctx, tx)
		lostOwnership = errors.Is(err, ErrUnsafeTestTarget)
		return err
	})
	if err != nil && !lostOwnership {
		return err
	}
	db.Pool.Close()
	db.oid = 0
	return err
}
