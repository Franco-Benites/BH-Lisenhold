package http_test

import (
	"net/http"
	"net/http/httptest"
	"testing"
	"time"

	identityhttp "github.com/Franco-Benites/BH-Lisenhold/backend/internal/adapters/http"
	"github.com/Franco-Benites/BH-Lisenhold/backend/internal/identity/application"
)

func TestIdentityFailurePreservesRetryAfter(t *testing.T) {
	for _, tc := range []struct {
		wait time.Duration
		want string
	}{{15 * time.Minute, "900"}, {7 * time.Second, "7"}, {0, "0"}, {1500 * time.Millisecond, "2"}} {
		w := httptest.NewRecorder()
		identityhttp.WriteIdentityFailure(w, &application.SignInLimitError{RetryAfter: tc.wait})
		if w.Code != http.StatusTooManyRequests || w.Header().Get("Retry-After") != tc.want {
			t.Errorf("wait %v: status %d, Retry-After %q", tc.wait, w.Code, w.Header().Get("Retry-After"))
		}
	}
}
