package admin

import (
	"bytes"
	"context"
	"encoding/json"
	"errors"
	catalog "github.com/Franco-Benites/BH-Lisenhold/backend/internal/catalog/application"
	"io"
	"net/http"
	"time"
)

type PublicationStore interface {
	Preview(context.Context, string, catalog.Selection) (catalog.Preview, error)
	Publish(context.Context, string, catalog.Selection, string) (catalog.Listing, bool, error)
	ReadPrivateMedia(context.Context, string) (catalog.Media, error)
}
type publicationCore interface {
	Preview(context.Context, string, catalog.Selection) (catalog.Preview, error)
	Publish(context.Context, string, catalog.Selection, string) (catalog.Listing, bool, error)
}
type PublicationHandler struct{ store publicationCore }

// Every handler must be wrapped with the administrator guard before routing.
func NewPublicationHandler(store publicationCore) *PublicationHandler {
	return &PublicationHandler{store: store}
}
func publicationError(w http.ResponseWriter, err error) {
	status, code := 503, "identity_unavailable"
	switch {
	case errors.Is(err, catalog.ErrNotFound):
		status, code = 404, "not_found"
	case errors.Is(err, catalog.ErrInvalidSelection):
		status, code = 422, "invalid_selection"
	case errors.Is(err, catalog.ErrPhotoRequired):
		status, code = 422, "photo_required"
	case errors.Is(err, catalog.ErrStalePreview):
		status, code = 409, "stale_preview"
	}
	publicationJSON(w, status, map[string]any{"code": code})
}
func publicationJSON(w http.ResponseWriter, status int, v any) {
	w.Header().Set("Cache-Control", "no-store")
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(status)
	_ = json.NewEncoder(w).Encode(v)
}
func decodePublication(r *http.Request, v any) error {
	d := json.NewDecoder(io.LimitReader(r.Body, 65537))
	d.DisallowUnknownFields()
	if err := d.Decode(v); err != nil {
		return err
	}
	var extra any
	if err := d.Decode(&extra); err != io.EOF {
		return errors.New("invalid body")
	}
	return nil
}
func (h *PublicationHandler) Preview(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodPost {
		w.WriteHeader(405)
		return
	}
	var s catalog.Selection
	if err := decodePublication(r, &s); err != nil {
		publicationError(w, catalog.ErrInvalidSelection)
		return
	}
	p, err := h.store.Preview(r.Context(), r.PathValue("unit_id"), s)
	if err != nil {
		publicationError(w, err)
		return
	}
	publicationJSON(w, 200, p)
}
func (h *PublicationHandler) Publish(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodPut {
		w.WriteHeader(405)
		return
	}
	var body struct {
		catalog.Selection
		Token string `json:"preview_token"`
	}
	if err := decodePublication(r, &body); err != nil {
		publicationError(w, catalog.ErrInvalidSelection)
		return
	}
	p, created, err := h.store.Publish(r.Context(), r.PathValue("unit_id"), body.Selection, body.Token)
	if err != nil {
		publicationError(w, err)
		return
	}
	status := 200
	if created {
		status = 201
	}
	publicationJSON(w, status, p)
}

type privateMediaReader interface {
	ReadPrivateMedia(context.Context, string) (catalog.Media, error)
}

// PrivateMedia must be wrapped by the administrator guard before routing.
func PrivateMedia(reader privateMediaReader) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Cache-Control", "no-store")
		if r.Method != http.MethodGet && r.Method != http.MethodHead {
			w.WriteHeader(405)
			return
		}
		m, err := reader.ReadPrivateMedia(r.Context(), r.PathValue("asset_id"))
		if err != nil {
			publicationError(w, err)
			return
		}
		w.Header().Set("Content-Type", m.ContentType)
		w.Header().Set("X-Content-Type-Options", "nosniff")
		http.ServeContent(w, r, "", time.Time{}, bytes.NewReader(m.Content))
	})
}
