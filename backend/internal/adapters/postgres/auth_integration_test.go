//go:build integration

package postgres

import (
	"context"
	"errors"
	"sync"
	"testing"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgconn"
)

// These probes check database arbitration, not the still-unimplemented auth repository.
func TestAuthAtomicDatabaseTransitions(t *testing.T) {
	for _, tc := range []struct{ name, setup, update, count string }{
		{"recovery", "", `UPDATE recovery_codes SET used_at=now() WHERE slot=1 AND used_at IS NULL`, `SELECT count(*) FROM recovery_codes WHERE used_at IS NULL`},
		{"totp", "", `UPDATE authenticators SET last_accepted_step=124 WHERE last_accepted_step < 124`, `SELECT last_accepted_step FROM authenticators`},
		{"enrollment", startReplacement, `UPDATE enrollments SET state='consumed', pending_encrypted_seed=NULL WHERE state='pending'`, `SELECT count(*) FROM enrollments WHERE state='consumed'`},
	} {
		t.Run(tc.name, func(t *testing.T) {
			ctx, db := ownerFixture(t)
			ownerWrite(t, ctx, db, activateOwner+tc.setup, "")
			start := make(chan struct{})
			results := make(chan int64, 2)
			failures := make(chan error, 2)
			var wg sync.WaitGroup
			for i := 0; i < 2; i++ {
				wg.Add(1)
				go func() {
					defer wg.Done()
					<-start
					tag, err := db.Pool.Exec(ctx, tc.update)
					results <- tag.RowsAffected()
					failures <- err
				}()
			}
			close(start)
			wg.Wait()
			close(results)
			close(failures)
			for err := range failures {
				if err != nil {
					t.Fatal(err)
				}
			}
			var wins int64
			for n := range results {
				wins += n
			}
			if wins != 1 {
				t.Fatalf("affected %d rows, want 1", wins)
			}
			var got int
			if err := db.Pool.QueryRow(ctx, tc.count).Scan(&got); err != nil {
				t.Fatal(err)
			}
			want := 1
			if tc.name == "recovery" {
				want = 9
			}
			if tc.name == "totp" {
				want = 124
			}
			if got != want {
				t.Fatalf("state=%d want %d", got, want)
			}
		})
	}
}

func TestAuthRecoveryRollbackPreservesCodes(t *testing.T) {
	ctx, db := ownerFixture(t)
	ownerWrite(t, ctx, db, activateOwner, "")
	ownerWrite(t, ctx, db, `UPDATE recovery_codes SET used_at=now() WHERE slot=1`, "")
	tx, err := db.Pool.Begin(ctx)
	if err != nil {
		t.Fatal(err)
	}
	if _, err = tx.Exec(ctx, `UPDATE recovery_codes SET used_at=now() WHERE slot=2`); err != nil {
		t.Fatal(err)
	}
	if err = tx.Rollback(ctx); err != nil {
		t.Fatal(err)
	}
	var count int
	if err = db.Pool.QueryRow(ctx, `SELECT count(*) FROM recovery_codes WHERE used_at IS NULL`).Scan(&count); err != nil || count != 9 {
		t.Fatalf("unused=%d error=%v", count, err)
	}
}

func TestAuthWidgetReservationRace(t *testing.T) {
	ctx := context.Background()
	db := newIdentityFixture(t, ctx)
	if err := db.Reset(ctx); err != nil {
		t.Fatal(err)
	}
	start := make(chan struct{})
	results := make(chan error, 2)
	var wg sync.WaitGroup
	for i := 0; i < 2; i++ {
		wg.Add(1)
		go func() {
			defer wg.Done()
			<-start
			_, err := db.Pool.Exec(ctx, `INSERT INTO sign_in_attempts(attempt_id,pre_authentication_binding,role,expected_widget_action,token_digest,state,created_at,expires_at) VALUES(gen_random_uuid(),'binding','unit','unit_sign_in','shared','pending',now(),now()+interval '5 minutes')`)
			results <- err
		}()
	}
	close(start)
	wg.Wait()
	close(results)
	wins := 0
	for err := range results {
		if err == nil {
			wins++
			continue
		}
		var e *pgconn.PgError
		if !errors.As(err, &e) || e.Code != "23505" {
			t.Fatal(err)
		}
	}
	if wins != 1 {
		t.Fatalf("winners=%d", wins)
	}
	var count int
	if err := db.Pool.QueryRow(ctx, `SELECT count(*) FROM sign_in_attempts WHERE token_digest='shared'`).Scan(&count); err != nil || count != 1 {
		t.Fatalf("reservations=%d error=%v", count, err)
	}
}

func TestAuthSharedSamplesAndEventUniqueness(t *testing.T) {
	ctx, db := accessFixture(t)
	ownerWrite(t, ctx, db, registerUnits, "")
	first, err := db.Pool.Acquire(ctx)
	if err != nil {
		t.Fatal(err)
	}
	defer first.Release()
	second, err := db.Pool.Acquire(ctx)
	if err != nil {
		t.Fatal(err)
	}
	defer second.Release()
	const sample = `INSERT INTO account_limit_samples(subject_digest,stage,state,recorded_at,expires_at) VALUES('subject','factor','failed',now(),now()+interval '15 minutes')`
	connections := []interface {
		Exec(context.Context, string, ...any) (pgconn.CommandTag, error)
	}{first, second}
	start := make(chan struct{})
	failures := make(chan error, len(connections))
	var wg sync.WaitGroup
	for _, conn := range connections {
		wg.Add(1)
		go func() {
			defer wg.Done()
			<-start
			_, err := conn.Exec(ctx, sample)
			failures <- err
		}()
	}
	close(start)
	wg.Wait()
	close(failures)
	for err := range failures {
		if err != nil {
			t.Fatal(err)
		}
	}
	var samples int
	if err = first.QueryRow(ctx, `SELECT count(*) FROM account_limit_samples WHERE subject_digest='subject' AND stage='factor' AND state='failed'`).Scan(&samples); err != nil || samples != 2 {
		t.Fatalf("samples=%d err=%v", samples, err)
	}

	const event = `INSERT INTO unit_sign_in_events(event_id,attempt_id,account_id,occurred_at,source_ip,outcome) VALUES(gen_random_uuid(),'00000000-0000-4000-8000-000000000055','00000000-0000-4000-8000-000000000001',now(),'127.0.0.1','throttled') ON CONFLICT(attempt_id) DO NOTHING`
	start = make(chan struct{})
	failures = make(chan error, len(connections))
	for _, conn := range connections {
		wg.Add(1)
		go func() {
			defer wg.Done()
			<-start
			_, err := conn.Exec(ctx, event)
			failures <- err
		}()
	}
	close(start)
	wg.Wait()
	close(failures)
	for err := range failures {
		if err != nil {
			t.Fatal(err)
		}
	}
	var events int
	if err = second.QueryRow(ctx, `SELECT count(*) FROM unit_sign_in_events WHERE outcome='throttled'`).Scan(&events); err != nil || events != 1 {
		t.Fatalf("events=%d err=%v", events, err)
	}
}

// admitSourceForTest exercises a keyed, transactional rolling-window decision
// against PostgreSQL. T036 must expose the same behavior through the attempt
// repository; this helper is only the pre-implementation database probe.
func admitSourceForTest(ctx context.Context, db *IdentityTestDB, sourceIP string) (bool, error) {
	tx, err := db.Pool.Begin(ctx)
	if err != nil {
		return false, err
	}
	defer func() { _ = tx.Rollback(ctx) }()

	var locked int
	if err := tx.QueryRow(ctx, `WITH held AS MATERIALIZED (
		SELECT pg_advisory_xact_lock(hashtextextended($1, 0))
	) SELECT count(*) FROM held`, sourceIP).Scan(&locked); err != nil {
		return false, err
	}
	if locked != 1 {
		return false, errors.New("source lock was not acquired")
	}
	var admitted int
	if err := tx.QueryRow(ctx, `SELECT count(*) FROM ip_admissions
		WHERE source_ip = $1::inet AND admitted_at > clock_timestamp() - interval '60 seconds'`, sourceIP).Scan(&admitted); err != nil {
		return false, err
	}
	if admitted >= 60 {
		if err := tx.Commit(ctx); err != nil {
			return false, err
		}
		return false, nil
	}
	if _, err := tx.Exec(ctx, `INSERT INTO ip_admissions(source_ip, admitted_at, expires_at)
		VALUES ($1::inet, clock_timestamp(), clock_timestamp() + interval '60 seconds')`, sourceIP); err != nil {
		return false, err
	}
	if err := tx.Commit(ctx); err != nil {
		return false, err
	}
	return true, nil
}

func TestAuthLastSourceSlotRace(t *testing.T) {
	ctx, db := accessFixture(t)
	const sourceIP = "192.0.2.44"
	if _, err := db.Pool.Exec(ctx, `INSERT INTO ip_admissions(source_ip, admitted_at, expires_at)
		SELECT $1::inet, clock_timestamp() - interval '1 second', clock_timestamp() + interval '59 seconds'
		FROM generate_series(1, 59)`, sourceIP); err != nil {
		t.Fatal(err)
	}

	start := make(chan struct{})
	results := make(chan struct {
		admitted bool
		err      error
	}, 2)
	for i := 0; i < cap(results); i++ {
		go func() {
			<-start
			admitted, err := admitSourceForTest(ctx, db, sourceIP)
			results <- struct {
				admitted bool
				err      error
			}{admitted: admitted, err: err}
		}()
	}
	close(start)

	winners := 0
	for i := 0; i < cap(results); i++ {
		result := <-results
		if result.err != nil {
			t.Fatal(result.err)
		}
		if result.admitted {
			winners++
		}
	}
	if winners != 1 {
		t.Fatalf("admitted requests=%d, want one final source slot", winners)
	}
	var total int
	if err := db.Pool.QueryRow(ctx, `SELECT count(*) FROM ip_admissions WHERE source_ip = $1::inet
		AND admitted_at > clock_timestamp() - interval '60 seconds'`, sourceIP).Scan(&total); err != nil || total != 60 {
		t.Fatalf("rolling source admissions=%d, want 60; error=%v", total, err)
	}
}

func TestAuthLostConfirmationResponseDoesNotIssueAnotherRecoverySet(t *testing.T) {
	ctx, db := ownerFixture(t)
	ownerWrite(t, ctx, db, activateOwner+startReplacement, "")

	confirm := func() (int64, error) {
		var rows int64
		err := db.WithinTx(ctx, func(tx pgx.Tx) error {
			tag, err := tx.Exec(ctx, `UPDATE enrollments SET state = 'consumed', pending_encrypted_seed = NULL
				WHERE purpose = 'replacement' AND state = 'pending'`)
			if err != nil {
				return err
			}
			rows = tag.RowsAffected()
			if rows == 0 {
				return nil
			}
			if _, err := tx.Exec(ctx, `DELETE FROM recovery_codes;
				UPDATE authenticators SET generation = 2, encrypted_seed = 'replacement-sealed', last_accepted_step = 456;
				UPDATE administrators SET active_generation = 2;`); err != nil {
				return err
			}
			_, err = tx.Exec(ctx, issueCodes)
			return err
		})
		return rows, err
	}

	first, err := confirm()
	if err != nil || first != 1 {
		t.Fatalf("first confirmation rows=%d error=%v", first, err)
	}
	// Treat the committed response as lost and replay the same confirmation.
	replay, err := confirm()
	if err != nil || replay != 0 {
		t.Fatalf("confirmation replay rows=%d error=%v", replay, err)
	}

	var generation, unused, sets int
	var state string
	err = db.Pool.QueryRow(ctx, `SELECT a.active_generation, e.state,
		count(c.slot) FILTER (WHERE c.used_at IS NULL), count(DISTINCT c.set_id)
		FROM administrators a
		JOIN authenticators f ON f.admin_id = a.admin_id AND f.generation = a.active_generation
		JOIN enrollments e ON e.subject = a.admin_id AND e.purpose = 'replacement'
		LEFT JOIN recovery_codes c ON c.admin_id = a.admin_id AND c.generation = a.active_generation
		GROUP BY a.active_generation, e.state`).Scan(&generation, &state, &unused, &sets)
	if err != nil || generation != 2 || state != "consumed" || unused != 10 || sets != 1 {
		t.Fatalf("generation=%d state=%s unused=%d sets=%d error=%v", generation, state, unused, sets, err)
	}
}
