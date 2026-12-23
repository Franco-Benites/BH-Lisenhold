package public

import (
	"bytes"
	"errors"
	catalog "github.com/Franco-Benites/BH-Lisenhold/backend/internal/catalog/application"
	"net/http"
	"time"
)

func NewCatalogMediaHandler(reader catalog.MediaReader) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Cache-Control", "no-store")
		if r.Method != http.MethodGet && r.Method != http.MethodHead {
			w.WriteHeader(http.StatusMethodNotAllowed)
			return
		}
		media, err := reader.ReadPublicMedia(r.Context(), r.PathValue("public_id"), r.PathValue("media_id"))
		if err != nil {
			w.Header().Set("Content-Type", "application/json")
			status := http.StatusServiceUnavailable
			code := "identity_unavailable"
			if errors.Is(err, catalog.ErrNotFound) {
				status = http.StatusNotFound
				code = "not_found"
			}
			w.WriteHeader(status)
			_, _ = w.Write([]byte(`{"code":"` + code + `"}`))
			return
		}
		w.Header().Set("Content-Type", media.ContentType)
		w.Header().Set("X-Content-Type-Options", "nosniff")
		http.ServeContent(w, r, "", time.Time{}, bytes.NewReader(media.Content))
	})
}
