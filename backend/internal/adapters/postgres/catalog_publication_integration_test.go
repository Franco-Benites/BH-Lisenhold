//go:build integration

package postgres

import (
	"bytes"
	"context"
	"errors"
	catalog "github.com/Franco-Benites/BH-Lisenhold/backend/internal/catalog/application"
	"image"
	"image/png"
	"io/fs"
	"strings"
	"testing"
	"time"
)

func TestCatalogPublicationBoundary(t *testing.T) {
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
	reg := NewRegistry(db.Pool)
	property, err := reg.CreateProperty(ctx, PropertyInput{Name: "Private property", Latitude: 12, Longitude: 34, StreetAddress: "Private street", District: "District", Province: "Province", Department: "Department"})
	if err != nil {
		t.Fatal(err)
	}
	unit, err := reg.CreateUnit(ctx, property.ID, UnitInput{Number: 4, Name: "First"})
	if err != nil {
		t.Fatal(err)
	}
	var photo bytes.Buffer
	if err = png.Encode(&photo, image.NewRGBA(image.Rect(0, 0, 2, 2))); err != nil {
		t.Fatal(err)
	}
	s := CatalogReader{Pool: db.Pool, Clock: time.Now}
	asset, err := s.StorePhoto(ctx, unit.ID, "", &photo)
	if err != nil {
		t.Fatal(err)
	}
	selection := catalog.Selection{PropertyFields: []string{"district", "pin"}, UnitFields: []string{"name"}, Gallery: []string{asset}}
	preview, err := s.Preview(ctx, unit.ID, selection)
	if err != nil || preview.Token == "" || preview.Listing.RentalStatus != "vacant" {
		t.Fatalf("preview %+v: %v", preview, err)
	}
	published, created, err := s.Publish(ctx, unit.ID, selection, preview.Token)
	if err != nil || !created {
		t.Fatalf("publish %+v %v", published, err)
	}
	got, err := s.ReadPublished(ctx, published.PublicID)
	if err != nil || got.Unit.Name != "First" || got.Property.Pin == nil || got.Property.StreetAddress != "" || len(got.Gallery) != 1 {
		t.Fatalf("listing %+v: %v", got, err)
	}
	parts := strings.Split(got.Gallery[0].URL, "/")
	mediaID := parts[len(parts)-1]
	if _, err = s.ReadPublicMedia(ctx, published.PublicID, mediaID); err != nil {
		t.Fatalf("selected media: %v", err)
	}
	if _, err = s.ReadPublicMedia(ctx, "other-listing", mediaID); !errors.Is(err, catalog.ErrNotFound) {
		t.Fatalf("borrowed media: %v", err)
	}
	_, err = db.Pool.Exec(ctx, `UPDATE rental_units SET name='Draft' WHERE id=$1`, unit.ID)
	if err != nil {
		t.Fatal(err)
	}
	_, _, err = s.Publish(ctx, unit.ID, selection, preview.Token)
	if !errors.Is(err, catalog.ErrStalePreview) {
		t.Fatalf("stale: %v", err)
	}
	got, err = s.ReadPublished(ctx, published.PublicID)
	if err != nil || got.Unit.Name != "First" {
		t.Fatalf("draft leaked: %+v %v", got, err)
	}
	second, err := s.Preview(ctx, unit.ID, selection)
	if err != nil {
		t.Fatal(err)
	}
	next, created, err := s.Publish(ctx, unit.ID, selection, second.Token)
	if err != nil || created || next.PublicID != published.PublicID || next.Revision != 2 {
		t.Fatalf("republish %+v %v", next, err)
	}
	if _, err = s.ReadPublicMedia(ctx, published.PublicID, mediaID); !errors.Is(err, catalog.ErrNotFound) {
		t.Fatalf("stale media: %v", err)
	}
	missingID := "00000000-0000-4000-8000-000000000088"
	_, err = db.Pool.Exec(ctx, `INSERT INTO rental_units(id,property_id,unit_number,name) VALUES($1,$2,99,'unprovisioned')`, missingID, property.ID)
	if err != nil {
		t.Fatal(err)
	}
	failed, err := s.Preview(ctx, missingID, catalog.Selection{})
	if !errors.Is(err, catalog.ErrIdentityUnavailable) || failed.Token != "" {
		t.Fatalf("missing identity: %+v %v", failed, err)
	}
}
