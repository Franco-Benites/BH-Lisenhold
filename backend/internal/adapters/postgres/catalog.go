package postgres

import (
	"context"
	"encoding/json"
	"errors"

	catalog "github.com/Franco-Benites/BH-Lisenhold/backend/internal/catalog/application"
	identity "github.com/Franco-Benites/BH-Lisenhold/backend/internal/identity/application"
	"github.com/Franco-Benites/BH-Lisenhold/backend/internal/identity/domain"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
)

// CatalogReader resolves only the active revision and reads identity through the
// same repeatable-read snapshot. It has no dependency on sign-in providers.
type CatalogReader struct {
	Pool  *pgxpool.Pool
	Clock identity.Clock
}

func (r CatalogReader) ReadPublished(ctx context.Context, publicID string) (catalog.Listing, error) {
	if r.Pool == nil || r.Clock == nil {
		return catalog.Listing{}, catalog.ErrIdentityUnavailable
	}
	tx, err := r.Pool.BeginTx(ctx, pgx.TxOptions{IsoLevel: pgx.RepeatableRead, AccessMode: pgx.ReadOnly})
	if err != nil {
		return catalog.Listing{}, catalog.ErrIdentityUnavailable
	}
	defer tx.Rollback(ctx)
	var unitID string
	var raw []byte
	var result catalog.Listing
	err = tx.QueryRow(ctx, `SELECT l.unit_id::text,l.public_id,l.published_revision,r.public_fields FROM catalog_listings l JOIN catalog_listing_revisions r ON r.listing_id=l.id AND r.revision=l.published_revision WHERE l.public_id=$1`, publicID).Scan(&unitID, &result.PublicID, &result.Revision, &raw)
	if errors.Is(err, pgx.ErrNoRows) {
		return catalog.Listing{}, catalog.ErrNotFound
	}
	if err != nil {
		return catalog.Listing{}, catalog.ErrIdentityUnavailable
	}
	// Decode into an explicit allowlist; identity and unselected storage fields cannot escape.
	var projection struct {
		Property catalog.Property `json:"property"`
		Unit     catalog.Unit     `json:"unit"`
		Tags     []string         `json:"tags"`
	}
	if err = json.Unmarshal(raw, &projection); err != nil {
		return catalog.Listing{}, catalog.ErrIdentityUnavailable
	}
	occupied, err := identity.ReadOccupancy(ctx, NewBoundUnitStore(tx), domain.UnitID(unitID), r.Clock)
	if err != nil {
		return catalog.Listing{}, catalog.ErrIdentityUnavailable
	}
	result.Property = projection.Property
	result.Unit = projection.Unit
	result.Tags = projection.Tags
	result.Gallery = []catalog.GalleryItem{}
	rows, err := tx.Query(ctx, `SELECT a.kind,m.public_media_id::text FROM catalog_listing_media m JOIN catalog_listings l ON l.id=m.listing_id AND l.published_revision=m.revision JOIN catalog_media_assets a ON a.id=m.asset_id WHERE l.public_id=$1 ORDER BY m.position`, publicID)
	if err != nil {
		return catalog.Listing{}, catalog.ErrIdentityUnavailable
	}
	for rows.Next() {
		var kind, mediaID string
		if err = rows.Scan(&kind, &mediaID); err != nil {
			rows.Close()
			return catalog.Listing{}, catalog.ErrIdentityUnavailable
		}
		result.Gallery = append(result.Gallery, catalog.GalleryItem{Kind: kind, URL: "/api/v1/catalog/listings/" + publicID + "/media/" + mediaID})
	}
	err = rows.Err()
	rows.Close()
	if err != nil {
		return catalog.Listing{}, catalog.ErrIdentityUnavailable
	}
	result.RentalStatus = "vacant"
	if occupied {
		result.RentalStatus = "rented"
	}
	if err = tx.Commit(ctx); err != nil {
		return catalog.Listing{}, catalog.ErrIdentityUnavailable
	}
	return result, nil
}
