package public

import (
	"context"
	catalog "github.com/Franco-Benites/BH-Lisenhold/backend/internal/catalog/application"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
)

type stubCatalog struct {
	result catalog.Listing
	err    error
}

func (s stubCatalog) ReadPublished(context.Context, string) (catalog.Listing, error) {
	return s.result, s.err
}
func TestListingReadBoundary(t *testing.T) {
	for _, tc := range []struct {
		name   string
		stub   stubCatalog
		status int
		code   string
	}{
		{"unpublished", stubCatalog{err: catalog.ErrNotFound}, 404, "not_found"},
		{"unavailable identity", stubCatalog{err: catalog.ErrIdentityUnavailable}, 503, "identity_unavailable"},
		{"published", stubCatalog{result: catalog.Listing{PublicID: "test", RentalStatus: "vacant"}}, 200, "vacant"},
	} {
		t.Run(tc.name, func(t *testing.T) {
			w := httptest.NewRecorder()
			r := httptest.NewRequest(http.MethodGet, "/api/v1/catalog/listings/test", nil)
			r.SetPathValue("public_id", "test")
			NewCatalogHandler(tc.stub).ServeHTTP(w, r)
			if w.Code != tc.status || !strings.Contains(w.Body.String(), tc.code) || w.Header().Get("Cache-Control") != "no-store" {
				t.Fatalf("got %d %s", w.Code, w.Body.String())
			}
		})
	}
}
