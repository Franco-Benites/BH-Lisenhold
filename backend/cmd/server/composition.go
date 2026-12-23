package main

import (
	"net/http"
	"time"

	"github.com/Franco-Benites/BH-Lisenhold/backend/internal/adapters/http/admin"
	publichttp "github.com/Franco-Benites/BH-Lisenhold/backend/internal/adapters/http/public"
	"github.com/Franco-Benites/BH-Lisenhold/backend/internal/adapters/postgres"
	water "github.com/Franco-Benites/BH-Lisenhold/backend/internal/water/adapters"
	"github.com/jackc/pgx/v5/pgxpool"
)

// newProductionHandler composes the public and administrator-owned feature routes.
func newProductionHandler(pool *pgxpool.Pool, identity *identityRuntime) http.Handler {
	clock := time.Now
	if identity != nil {
		clock = identity.clock
	}
	catalog := postgres.CatalogReader{Pool: pool, Clock: clock}
	public := http.NewServeMux()
	public.Handle("/api/v1/catalog/listings/{public_id}", publichttp.NewCatalogHandler(catalog))
	public.Handle("/api/v1/catalog/listings/{public_id}/media/{media_id}", publichttp.NewCatalogMediaHandler(catalog))
	owner := http.NewServeMux()
	if identity != nil {
		registry := postgres.NewRegistry(pool)
		h := admin.NewRegistryHandler(registry, identity.guard, identity.principals)
		publication := admin.NewPublicationHandler(catalog)
		upload := admin.NewPhotoUploadHandler(catalog)
		owner.HandleFunc("/api/v1/admin/properties", h.Properties)
		owner.HandleFunc("/api/v1/admin/properties/{property_id}", h.Property)
		owner.HandleFunc("/api/v1/admin/properties/{property_id}/units", h.Units)
		owner.HandleFunc("/api/v1/admin/units/{unit_id}", h.Unit)
		owner.HandleFunc("/api/v1/admin/units/{unit_id}/history", h.History)
		owner.Handle("/api/v1/admin/properties/{property_id}/media", upload)
		owner.Handle("/api/v1/admin/units/{unit_id}/media", upload)
		owner.Handle("/api/v1/admin/media/{asset_id}", admin.PrivateMedia(catalog))
		owner.HandleFunc("/api/v1/admin/units/{unit_id}/listing/preview", publication.Preview)
		owner.HandleFunc("/api/v1/admin/units/{unit_id}/listing", publication.Publish)
		owner.Handle("/api/v1/admin/water/preview", water.NewOwnerPreviewHandler(registry, identity.guard))
	}
	return newServerHandler(public, owner, identity)
}
