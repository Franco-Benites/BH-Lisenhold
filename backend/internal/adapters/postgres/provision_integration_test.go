//go:build integration

package postgres

import (
	"context"
	"errors"
	"testing"
	"time"

	"github.com/Franco-Benites/BH-Lisenhold/backend/internal/identity/application"
	"github.com/jackc/pgx/v5"
)

func TestBoundProvisioningRollbackAndSnapshot(t *testing.T) {
	ctx, cancel := context.WithTimeout(context.Background(), 30*time.Second)
	defer cancel()
	db := openIdentityFixture(t, ctx)
	abort := errors.New("rollback")
	unit := "00000000-0000-4000-8000-000000000101"
	account := "00000000-0000-4000-8000-000000000201"
	register := func(tx pgx.Tx) error {
		if _, err := tx.Exec(ctx, `INSERT INTO rental_units (id) VALUES ($1)`, unit); err != nil {
			return err
		}
		_, err := application.ProvisionUnitAccount(ctx, NewBoundUnitStore(tx), "00000000-0000-4000-8000-000000000201", "00000000-0000-4000-8000-000000000101", "PROP001", 101)
		return err
	}
	err := db.WithinTx(ctx, func(tx pgx.Tx) error {
		if err := register(tx); err != nil {
			return err
		}
		return abort
	})
	if !errors.Is(err, abort) {
		t.Fatal(err)
	}
	var count int
	if err := db.Pool.QueryRow(ctx, `SELECT count(*) FROM rental_units WHERE id=$1`, unit).Scan(&count); err != nil || count != 0 {
		t.Fatalf("rollback count=%d err=%v", count, err)
	}
	if err := db.WithinTx(ctx, register); err != nil {
		t.Fatal(err)
	}
	duplicateUnit := "00000000-0000-4000-8000-000000000102"
	err = db.WithinTx(ctx, func(tx pgx.Tx) error {
		if _, err := tx.Exec(ctx, `INSERT INTO rental_units (id) VALUES ($1)`, duplicateUnit); err != nil {
			return err
		}
		_, err := application.ProvisionUnitAccount(ctx, NewBoundUnitStore(tx), "00000000-0000-4000-8000-000000000202", "00000000-0000-4000-8000-000000000102", "PROP001", 101)
		return err
	})
	if err == nil {
		t.Fatal("expected duplicate username to fail")
	}
	if err := db.Pool.QueryRow(ctx, `SELECT count(*) FROM rental_units WHERE id=$1`, duplicateUnit).Scan(&count); err != nil || count != 0 {
		t.Fatalf("duplicate registration rollback count=%d err=%v", count, err)
	}
	err = db.WithinTx(ctx, func(tx pgx.Tx) error {
		view, err := NewBoundUnitStore(tx).LoadUnit(ctx, "00000000-0000-4000-8000-000000000101")
		if err != nil {
			return err
		}
		if string(view.Account.ID) != account || view.Account.Username != "PROP001-DEP101" || len(view.Stays) != 0 || len(view.Links) != 0 {
			t.Fatalf("unexpected snapshot %+v", view)
		}
		return nil
	})
	if err != nil {
		t.Fatal(err)
	}
}
