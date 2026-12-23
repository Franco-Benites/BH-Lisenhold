package postgres

import (
	"context"
	"errors"
	catalog "github.com/Franco-Benites/BH-Lisenhold/backend/internal/catalog/application"
	"github.com/jackc/pgx/v5"
)

func (r CatalogReader) ReadPublicMedia(ctx context.Context, publicID, mediaID string) (catalog.Media, error) {
	var m catalog.Media
	if r.Pool == nil {
		return m, catalog.ErrIdentityUnavailable
	}
	err := r.Pool.QueryRow(ctx, `SELECT a.content_type,a.content FROM catalog_listings l JOIN catalog_listing_media m ON m.listing_id=l.id AND m.revision=l.published_revision JOIN catalog_media_assets a ON a.id=m.asset_id WHERE l.public_id=$1 AND m.public_media_id::text=$2`, publicID, mediaID).Scan(&m.ContentType, &m.Content)
	if errors.Is(err, pgx.ErrNoRows) {
		return catalog.Media{}, catalog.ErrNotFound
	}
	if err != nil {
		return catalog.Media{}, catalog.ErrIdentityUnavailable
	}
	return m, nil
}

// ReadPrivateMedia must only be exposed behind the administrator guard.
func (r CatalogReader) ReadPrivateMedia(ctx context.Context, assetID string) (catalog.Media, error) {
	var m catalog.Media
	if r.Pool == nil {
		return m, catalog.ErrIdentityUnavailable
	}
	err := r.Pool.QueryRow(ctx, `SELECT content_type,content FROM catalog_media_assets WHERE id::text=$1`, assetID).Scan(&m.ContentType, &m.Content)
	if errors.Is(err, pgx.ErrNoRows) {
		return catalog.Media{}, catalog.ErrNotFound
	}
	if err != nil {
		return catalog.Media{}, catalog.ErrIdentityUnavailable
	}
	return m, nil
}
