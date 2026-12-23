package admin

import (
	"context"
	catalog "github.com/Franco-Benites/BH-Lisenhold/backend/internal/catalog/application"
	"net/http/httptest"
	"strings"
	"testing"
)

type publicationStub struct{ err error }

func (s publicationStub) Preview(context.Context, string, catalog.Selection) (catalog.Preview, error) {
	return catalog.Preview{}, s.err
}
func (s publicationStub) Publish(context.Context, string, catalog.Selection, string) (catalog.Listing, bool, error) {
	return catalog.Listing{}, false, s.err
}
func TestPreviewUnavailableHasNoToken(t *testing.T) {
	w := httptest.NewRecorder()
	r := httptest.NewRequest("POST", "/", strings.NewReader(`{"gallery":[]}`))
	r.SetPathValue("unit_id", "unit")
	NewPublicationHandler(publicationStub{err: catalog.ErrIdentityUnavailable}).Preview(w, r)
	if w.Code != 503 || strings.Contains(w.Body.String(), "preview_token") {
		t.Fatalf("got %d %s", w.Code, w.Body.String())
	}
}
