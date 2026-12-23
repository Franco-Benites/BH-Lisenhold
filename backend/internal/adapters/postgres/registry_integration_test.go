//go:build integration

package postgres

import (
	"context"
	"errors"
	"github.com/Franco-Benites/BH-Lisenhold/backend/internal/identity/application"
	"testing"
	"time"
)

func TestRegistryProvisioning(t *testing.T) {
	ctx, cancel := context.WithTimeout(context.Background(), 30*time.Second)
	defer cancel()
	db := openIntegratedRegistryFixture(t, ctx)
	reg := NewRegistry(db.Pool)
	p, err := reg.CreateProperty(ctx, PropertyInput{Name: "Casa Norte", Latitude: 0, Longitude: 0, StreetAddress: "A", District: "B", Province: "C", Department: "D"})
	if err != nil {
		t.Fatal(err)
	}
	if p.Code != "PROP001" {
		t.Fatalf("code %q", p.Code)
	}
	u, err := reg.CreateUnit(ctx, p.ID, UnitInput{Number: 4, Name: "Terraza"})
	if err != nil {
		t.Fatal(err)
	}
	if u.Username != "PROP001-DEP04" {
		t.Fatalf("username %q", u.Username)
	}
	var accounts, credentials, stays int
	err = db.Pool.QueryRow(ctx, `SELECT (SELECT count(*) FROM unit_accounts WHERE unit_id=$1), (SELECT count(*) FROM unit_credentials), (SELECT count(*) FROM stays)`, u.ID).Scan(&accounts, &credentials, &stays)
	if err != nil || accounts != 1 || credentials != 0 || stays != 0 {
		t.Fatalf("state %d %d %d: %v", accounts, credentials, stays, err)
	}
	if _, err := reg.CreateUnit(ctx, p.ID, UnitInput{Number: 4}); err == nil {
		t.Fatal("duplicate accepted")
	}
}

func openIntegratedRegistryFixture(t *testing.T, ctx context.Context) *IdentityTestDB {
	t.Helper()
	db := newIdentityFixture(t, ctx)
	if err := db.ResetIntegrated(ctx); err != nil {
		t.Fatal(err)
	}
	return db
}

func TestRegistryRollbackAndRename(t *testing.T) {
	ctx, cancel := context.WithTimeout(context.Background(), 30*time.Second)
	defer cancel()
	db := openIntegratedRegistryFixture(t, ctx)
	reg := NewRegistry(db.Pool)
	p, err := reg.CreateProperty(ctx, PropertyInput{Name: "Casa Norte", StreetAddress: "A", District: "B", Province: "C", Department: "D"})
	if err != nil {
		t.Fatal(err)
	}
	u, err := reg.CreateUnit(ctx, p.ID, UnitInput{Number: 4, Name: "Terraza"})
	if err != nil {
		t.Fatal(err)
	}
	p, err = reg.RenameProperty(ctx, p.ID, "Residencial Norte")
	if err != nil || p.Code != "PROP001" || len(p.Units) != 1 || p.Units[0].ID != u.ID {
		t.Fatalf("rename: %+v %v", p, err)
	}
	if _, err = db.Pool.Exec(ctx, `UPDATE properties SET property_code='PROP002' WHERE id=$1`, p.ID); err == nil {
		t.Fatal("property code changed")
	}
	if _, err = db.Pool.Exec(ctx, `UPDATE rental_units SET unit_number=5 WHERE id=$1`, u.ID); err == nil {
		t.Fatal("unit number changed")
	}
	// Forcing the identity insert to fail must roll back the preceding unit insert.
	if _, err = db.Pool.Exec(ctx, `CREATE FUNCTION fail_registry_account() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN RAISE EXCEPTION 'synthetic failure'; END $$; CREATE TRIGGER fail_registry_account BEFORE INSERT ON unit_accounts FOR EACH ROW EXECUTE FUNCTION fail_registry_account()`); err != nil {
		t.Fatal(err)
	}
	if _, err = reg.CreateUnit(ctx, p.ID, UnitInput{Number: 5}); err == nil {
		t.Fatal("expected identity failure")
	}
	var count int
	if err = db.Pool.QueryRow(ctx, `SELECT count(*) FROM rental_units WHERE property_id=$1 AND unit_number=5`, p.ID).Scan(&count); err != nil || count != 0 {
		t.Fatalf("rollback count=%d err=%v", count, err)
	}
	if _, err = db.Pool.Exec(ctx, `DROP TRIGGER fail_registry_account ON unit_accounts; DROP FUNCTION fail_registry_account()`); err != nil {
		t.Fatal(err)
	}
}

func TestRegistryMissingIdentityFailsClosed(t *testing.T) {
	ctx, cancel := context.WithTimeout(context.Background(), 30*time.Second)
	defer cancel()
	db := openIntegratedRegistryFixture(t, ctx)
	reg := NewRegistry(db.Pool)
	p, err := reg.CreateProperty(ctx, PropertyInput{Name: "Casa", StreetAddress: "A", District: "B", Province: "C", Department: "D"})
	if err != nil {
		t.Fatal(err)
	}
	var id string
	if err = db.Pool.QueryRow(ctx, `INSERT INTO rental_units(property_id,unit_number) VALUES($1,4) RETURNING id::text`, p.ID).Scan(&id); err != nil {
		t.Fatal(err)
	}
	if _, err = reg.Unit(ctx, id); !errors.Is(err, application.ErrIdentityUnavailable) {
		t.Fatalf("unit identity failure: %v", err)
	}
	if _, err = reg.Property(ctx, p.ID); !errors.Is(err, application.ErrIdentityUnavailable) {
		t.Fatalf("property identity failure: %v", err)
	}
}
