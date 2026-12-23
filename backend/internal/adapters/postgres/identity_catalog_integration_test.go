//go:build integration

package postgres

import (
	"bytes"
	"context"
	"encoding/json"
	"image"
	"image/png"
	"io/fs"
	"net/http"
	"net/http/httptest"
	"reflect"
	"strings"
	"testing"
	"time"

	"errors"
	publichttp "github.com/Franco-Benites/BH-Lisenhold/backend/internal/adapters/http/public"
	catalog "github.com/Franco-Benites/BH-Lisenhold/backend/internal/catalog/application"
	"github.com/jackc/pgx/v5"
)

func TestIdentityCatalogIntegration(t *testing.T) {
	ctx := context.Background()
	db := openIntegratedRegistryFixture(t, ctx)
	migration, err := fs.ReadFile(db.migrations, "003_06_publication.sql")
	if err != nil {
		t.Fatal(err)
	}
	unitWrite(t, ctx, db, string(migration), "")
	t.Cleanup(func() {
		_, _ = db.Pool.Exec(ctx, `DROP TABLE catalog_listing_media, catalog_media_assets, catalog_listing_revisions, catalog_listings CASCADE; DROP FUNCTION catalog_reject_revision_change()`)
	})
	registry := NewRegistry(db.Pool)
	property, err := registry.CreateProperty(ctx, PropertyInput{Name: "Private property", StreetAddress: "Private street", District: "Public district", Province: "Province", Department: "Department"})
	if err != nil {
		t.Fatal(err)
	}
	unit, err := registry.CreateUnit(ctx, property.ID, UnitInput{Number: 4, Name: "Published unit"})
	if err != nil {
		t.Fatal(err)
	}
	reader := CatalogReader{Pool: db.Pool, Clock: time.Now}
	var photo bytes.Buffer
	if err := png.Encode(&photo, image.NewRGBA(image.Rect(0, 0, 2, 2))); err != nil {
		t.Fatal(err)
	}
	asset, err := reader.StorePhoto(ctx, unit.ID, "", &photo)
	if err != nil {
		t.Fatal(err)
	}
	selection := catalog.Selection{PropertyFields: []string{"district"}, UnitFields: []string{"name"}, Gallery: []string{asset}}
	preview, err := reader.Preview(ctx, unit.ID, selection)
	if err != nil || preview.Token == "" {
		t.Fatalf("preview: %+v %v", preview, err)
	}
	published, created, err := reader.Publish(ctx, unit.ID, selection, preview.Token)
	if err != nil || !created || published.PublicID == "" || published.Revision != 1 {
		t.Fatalf("publish: %+v %v %v", published, created, err)
	}
	mux := http.NewServeMux()
	mux.Handle("GET /api/v1/catalog/listings/{public_id}", publichttp.NewCatalogHandler(reader))

	read := func() (catalog.Listing, string) {
		t.Helper()
		w := httptest.NewRecorder()
		mux.ServeHTTP(w, httptest.NewRequest(http.MethodGet, "/api/v1/catalog/listings/"+published.PublicID, nil))
		if w.Code != http.StatusOK {
			t.Fatalf("catalog: %d %s", w.Code, w.Body.String())
		}
		var listing catalog.Listing
		if err := json.Unmarshal(w.Body.Bytes(), &listing); err != nil {
			t.Fatal(err)
		}
		return listing, w.Body.String()
	}
	before, _ := read()
	if before.PublicID != published.PublicID || before.Revision != published.Revision || before.RentalStatus != "vacant" {
		t.Fatalf("initial listing: %+v", before)
	}
	if _, err := db.Pool.Exec(ctx, `UPDATE rental_units SET name='Private draft' WHERE id=$1`, unit.ID); err != nil {
		t.Fatal(err)
	}
	err = db.WithinTx(ctx, func(tx pgx.Tx) error {
		var account string
		if err := tx.QueryRow(ctx, `UPDATE unit_accounts SET credential_version=1 WHERE unit_id=$1 RETURNING account_id::text`, unit.ID).Scan(&account); err != nil {
			return err
		}
		if _, err := tx.Exec(ctx, `INSERT INTO unit_credentials(account_id,version,password_verifier,encrypted_password,assigned_at) VALUES($1,1,'synthetic','synthetic',now())`, account); err != nil {
			return err
		}
		_, err := tx.Exec(ctx, `INSERT INTO stays(stay_id,account_id,start_version,occupant_name,move_in_date,started_at) VALUES(gen_random_uuid(),$1,1,'Private Occupant','2026-12-01',now())`, account)
		return err
	})
	if err != nil {
		t.Fatal(err)
	}
	after, body := read()
	if after.RentalStatus != "rented" {
		t.Fatalf("occupied listing: %+v", after)
	}
	for _, secret := range []string{"Private draft", "Private property", "Private street", "Private Occupant", "2026-12-01"} {
		if strings.Contains(body, secret) {
			t.Fatalf("catalog leaked %q: %s", secret, body)
		}
	}
	after.RentalStatus = before.RentalStatus
	if !reflect.DeepEqual(before, after) {
		t.Fatalf("fields besides live status changed: before=%+v after=%+v", before, after)
	}
	missing := "00000000-0000-4000-8000-000000000088"
	if _, err := db.Pool.Exec(ctx, `INSERT INTO rental_units(id,property_id,unit_number,name) VALUES($1,$2,99,'Unprovisioned')`, missing, property.ID); err != nil {
		t.Fatal(err)
	}
	failed, err := reader.Preview(ctx, missing, catalog.Selection{})
	if !errors.Is(err, catalog.ErrIdentityUnavailable) || failed.Token != "" {
		t.Fatalf("unknown occupancy: %+v %v", failed, err)
	}
}
