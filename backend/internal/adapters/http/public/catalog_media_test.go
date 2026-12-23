package public

import (
	"context"
	catalog "github.com/Franco-Benites/BH-Lisenhold/backend/internal/catalog/application"
	"net/http/httptest"
	"testing"
)

type fakeMedia struct {
	data []byte
	err  error
}

func (s fakeMedia) ReadPublicMedia(context.Context, string, string) (catalog.Media, error) {
	return catalog.Media{Content: s.data, ContentType: "video/mp4"}, s.err
}
func TestMediaMembershipBeforeRange(t *testing.T) {
	for _, tc := range []struct {
		name   string
		store  fakeMedia
		status int
	}{{"private", fakeMedia{err: catalog.ErrNotFound}, 404}, {"selected range", fakeMedia{data: []byte("abcdef")}, 206}} {
		t.Run(tc.name, func(t *testing.T) {
			w := httptest.NewRecorder()
			r := httptest.NewRequest("GET", "/", nil)
			r.SetPathValue("public_id", "listing")
			r.SetPathValue("media_id", "media")
			r.Header.Set("Range", "bytes=0-1")
			NewCatalogMediaHandler(tc.store).ServeHTTP(w, r)
			if w.Code != tc.status {
				t.Fatalf("got %d: %s", w.Code, w.Body.String())
			}
		})
	}
}
