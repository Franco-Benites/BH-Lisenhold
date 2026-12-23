package public

import (
	"encoding/json"
	"errors"
	"net/http"

	catalog "github.com/Franco-Benites/BH-Lisenhold/backend/internal/catalog/application"
)

// NewCatalogHandler handles only anonymous current-listing reads. Route the
// more specific media paths separately and never wrap this in a provider check.
func NewCatalogHandler(reader catalog.PublishedReader) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Cache-Control", "no-store")
		w.Header().Set("Content-Type", "application/json")
		if r.Method != http.MethodGet {
			w.WriteHeader(http.StatusMethodNotAllowed)
			return
		}
		listing, err := catalog.ReadPublished(r.Context(), reader, r.PathValue("public_id"))
		if err != nil {
			code := "identity_unavailable"
			status := http.StatusServiceUnavailable
			if errors.Is(err, catalog.ErrNotFound) {
				code = "not_found"
				status = http.StatusNotFound
			}
			w.WriteHeader(status)
			_ = json.NewEncoder(w).Encode(map[string]string{"code": code})
			return
		}
		_ = json.NewEncoder(w).Encode(listing)
	})
}
