//go:build integration

package postgres

import (
	"encoding/json"
	"errors"
	catalog "github.com/Franco-Benites/BH-Lisenhold/backend/internal/catalog/application"
	"io/fs"
	"strings"
	"testing"
	"time"
)

func TestCatalogSnapshotUsesRealIdentity(t *testing.T) {
	ctx, db := stayFixture(t)
	unitWrite(t, ctx, db, "CREATE TABLE properties (id uuid PRIMARY KEY)", "")
	migration, err := fs.ReadFile(db.migrations, "003_06_publication.sql")
	if err != nil {
		t.Fatal(err)
	}
	unitWrite(t, ctx, db, string(migration), "")
	t.Cleanup(func() {
		_, _ = db.Pool.Exec(ctx, `DROP TABLE catalog_listing_media, catalog_media_assets, catalog_listing_revisions, catalog_listings, properties CASCADE; DROP FUNCTION catalog_reject_revision_change()`)
	})
	unitWrite(t, ctx, db, `BEGIN;
 INSERT INTO catalog_listings VALUES ('00000000-0000-4000-8000-000000000091','00000000-0000-4000-8000-000000000101','public-opaque-id-1',1);
 INSERT INTO catalog_listing_revisions(listing_id,revision,public_fields) VALUES ('00000000-0000-4000-8000-000000000091',1,'{"unit":{"name":"Published","tenant":"SECRET"},"occupant":"SECRET","gallery":[]}'); COMMIT;`, "")
	reader := CatalogReader{Pool: db.Pool, Clock: time.Now}
	got, err := reader.ReadPublished(ctx, "public-opaque-id-1")
	if err != nil || got.RentalStatus != "vacant" || got.Unit.Name != "Published" {
		t.Fatalf("got %+v %v", got, err)
	}
	raw, _ := json.Marshal(got)
	if strings.Contains(string(raw), "SECRET") {
		t.Fatalf("private data escaped: %s", raw)
	}
	unitWrite(t, ctx, db, openStay, "")
	got, err = reader.ReadPublished(ctx, "public-opaque-id-1")
	if err != nil || got.RentalStatus != "rented" || got.Revision != 1 {
		t.Fatalf("got %+v %v", got, err)
	}
	_, err = reader.ReadPublished(ctx, "unknown")
	if !errors.Is(err, catalog.ErrNotFound) {
		t.Fatalf("missing listing: %v", err)
	}
}
