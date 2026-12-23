package admin

import (
	"bytes"
	"context"
	"errors"
	catalog "github.com/Franco-Benites/BH-Lisenhold/backend/internal/catalog/application"
	"io"
	"net/http"
)

type photoStore interface {
	StorePhoto(context.Context, string, string, io.Reader) (string, error)
}

// NewPhotoUploadHandler must be wrapped by the administrator guard.
func NewPhotoUploadHandler(store photoStore) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Cache-Control", "no-store")
		if r.Method != http.MethodPost {
			w.WriteHeader(405)
			return
		}
		r.Body = http.MaxBytesReader(w, r.Body, (10<<20)+65536)
		reader, err := r.MultipartReader()
		if err != nil {
			publicationError(w, catalog.ErrInvalidSelection)
			return
		}
		var data []byte
		var kind string
		seen := map[string]bool{}
		for {
			part, e := reader.NextPart()
			if errors.Is(e, io.EOF) {
				break
			}
			if e != nil {
				var limit *http.MaxBytesError
				if errors.As(e, &limit) {
					publicationJSON(w, 413, map[string]string{"code": "too_large"})
				} else {
					publicationError(w, catalog.ErrInvalidSelection)
				}
				return
			}
			name := part.FormName()
			if seen[name] || (name != "file" && name != "kind") {
				publicationError(w, catalog.ErrInvalidSelection)
				return
			}
			seen[name] = true
			value, e := io.ReadAll(part)
			_ = part.Close()
			if e != nil {
				var limit *http.MaxBytesError
				if errors.As(e, &limit) {
					publicationJSON(w, 413, map[string]string{"code": "too_large"})
				} else {
					publicationError(w, catalog.ErrInvalidSelection)
				}
				return
			}
			if name == "file" {
				data = value
			} else {
				kind = string(value)
			}
		}
		if kind != "photo" {
			publicationJSON(w, 415, map[string]string{"code": "unsupported_media"})
			return
		}
		if !seen["file"] {
			publicationError(w, catalog.ErrInvalidSelection)
			return
		}
		id, err := store.StorePhoto(r.Context(), r.PathValue("unit_id"), r.PathValue("property_id"), bytes.NewReader(data))
		if err != nil {
			publicationError(w, err)
			return
		}
		publicationJSON(w, 201, map[string]string{"asset_id": id, "kind": "photo", "state": "ready"})
	})
}
