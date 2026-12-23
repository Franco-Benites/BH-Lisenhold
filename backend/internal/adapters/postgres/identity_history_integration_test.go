//go:build integration

package postgres

import (
	"github.com/Franco-Benites/BH-Lisenhold/backend/internal/identity/application"
	"github.com/jackc/pgx/v5"
	"testing"
	"time"
)

func TestUnitHistoryConfirmationOrderAndReferences(t *testing.T) {
	for _, tc := range []struct{ name, arrival string }{{"equal-date", "2026-12-16"}, {"gap-with-backdated-arrival", "2026-12-20"}} {
		t.Run(tc.name, func(t *testing.T) {
			start := time.Date(2026, 12, 16, 9, 0, 0, 0, time.UTC)
			ctx, db, _, _ := sessionFixture(t, start)
			seedSessionUnitsAndOwner(t, ctx, db, start)
			_, err := db.Pool.Exec(ctx, `CREATE TABLE history_reference_fixture (kind text NOT NULL, stay_id uuid NOT NULL REFERENCES stays(stay_id), value text NOT NULL); ALTER TABLE rental_units ADD COLUMN display_name text`)
			if err != nil {
				t.Fatal(err)
			}
			_, err = db.Pool.Exec(ctx, `INSERT INTO history_reference_fixture VALUES ('payment',$1,'payment-A'),('message',$1,'message-A'),('access',$1,'timestamp-A'),('breakdown',$1,'breakdown-A')`, string(sessionTestStay101A))
			if err != nil {
				t.Fatal(err)
			}
			_, err = db.Pool.Exec(ctx, `UPDATE rental_units SET display_name='Renamed' WHERE id=$1`, string(sessionTestUnit101))
			if err != nil {
				t.Fatal(err)
			}
			if err := db.WithinTx(ctx, func(tx pgx.Tx) error {
				closeStayForTestTx(t, ctx, tx, sessionTestAccount101, sessionTestStay101A, 1, 2, start.Add(time.Hour), "2026-12-16")
				return nil
			}); err != nil {
				t.Fatal(err)
			}
			repository := NewUnitHistoryRepository(db.Pool)
			vacant, err := application.ReadUnitHistory(ctx, repository, sessionTestUnit101)
			if err != nil || len(vacant) != 1 || vacant[0].MoveOutDate == nil {
				t.Fatalf("vacancy history: %#v %v", vacant, err)
			}
			startSuccessorStayForTest(t, ctx, db, sessionTestAccount101, sessionTestStay101B, 2, 3, "Sam", start.Add(14*24*time.Hour), tc.arrival)
			history, err := application.ReadUnitHistory(ctx, repository, sessionTestUnit101)
			if err != nil || len(history) != 2 || history[0].StayID != sessionTestStay101A || history[1].StayID != sessionTestStay101B || history[1].MoveInDate != tc.arrival || history[1].MoveOutDate != nil {
				t.Fatalf("history: %#v %v", history, err)
			}
			var old, other int
			err = db.Pool.QueryRow(ctx, `SELECT count(*) FILTER (WHERE stay_id=$1),count(*) FILTER (WHERE stay_id<>$1) FROM history_reference_fixture`, string(sessionTestStay101A)).Scan(&old, &other)
			if err != nil || old != 4 || other != 0 {
				t.Fatalf("historical references: %d %d %v", old, other, err)
			}
			otherHistory, err := application.ReadUnitHistory(ctx, repository, sessionTestUnit102)
			if err != nil || len(otherHistory) != 1 || otherHistory[0].StayID != sessionTestStay102A {
				t.Fatalf("other account: %#v %v", otherHistory, err)
			}
		})
	}
}
