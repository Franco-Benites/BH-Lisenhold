package unit

import (
	"context"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"testing"
	"time"

	identityhttp "github.com/Franco-Benites/BH-Lisenhold/backend/internal/adapters/http"
	"github.com/Franco-Benites/BH-Lisenhold/backend/internal/identity/application"
	"github.com/Franco-Benites/BH-Lisenhold/backend/internal/identity/domain"
)

type currentSessionStub struct{}

func (currentSessionStub) Current(context.Context, string) (application.CurrentSession, error) {
	return application.CurrentSession{Role: domain.RoleUnit, Unit: application.UnitIdentityView{Username: "PROP001-DEP101", Greeting: "Sam"}, CSRF: "private-csrf"}, nil
}
func (s currentSessionStub) RecordAdministratorAction(ctx context.Context, token string) (application.CurrentSession, error) {
	return s.Current(ctx, token)
}
func (currentSessionStub) SignOut(context.Context, string) error { return nil }

func TestMeRejectsClientSelectedHistoryAndReturnsOnlyCurrentIdentity(t *testing.T) {
	guard, err := identityhttp.NewSessionGuard(identityhttp.GuardConfig{Origin: "https://example.test", CSRFKey: make([]byte, 32), Clock: time.Now, Random: application.CryptoRandom}, currentSessionStub{})
	if err != nil {
		t.Fatal(err)
	}
	handler := NewMeHandler(guard)
	for _, query := range []string{"?stay_id=stay-a", "?unit_id=unit-2", "?history=stay-a"} {
		t.Run(query, func(t *testing.T) {
			w := httptest.NewRecorder()
			handler.ServeHTTP(w, httptest.NewRequest(http.MethodGet, "/api/v1/unit/me"+query, nil))
			if w.Code != http.StatusBadRequest {
				t.Fatalf("status = %d, body = %s", w.Code, w.Body.String())
			}
		})
	}
	w := httptest.NewRecorder()
	handler.ServeHTTP(w, httptest.NewRequest(http.MethodGet, "/api/v1/unit/me", nil))
	var got map[string]any
	if err := json.Unmarshal(w.Body.Bytes(), &got); err != nil {
		t.Fatal(err)
	}
	if w.Code != http.StatusOK || len(got) != 2 || got["username"] != "PROP001-DEP101" || got["greeting"] != "Sam" {
		t.Fatalf("current view: status %d, body %s", w.Code, w.Body.String())
	}
}
