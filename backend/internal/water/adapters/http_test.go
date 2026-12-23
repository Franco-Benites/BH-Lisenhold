package adapters

import (
	"context"
	"errors"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"

	identityhttp "github.com/Franco-Benites/BH-Lisenhold/backend/internal/adapters/http"
	"github.com/Franco-Benites/BH-Lisenhold/backend/internal/identity/application"
	"github.com/Franco-Benites/BH-Lisenhold/backend/internal/identity/domain"
	waterapp "github.com/Franco-Benites/BH-Lisenhold/backend/internal/water/application"
)

type previewSessions struct{}

func (previewSessions) Current(_ context.Context, token string) (application.CurrentSession, error) {
	switch token {
	case "owner":
		return application.CurrentSession{Role: domain.RoleAdministrator, Administrator: domain.AdministratorPrincipal{AdministratorID: "owner"}, CSRF: "csrf"}, nil
	case "unit":
		return application.CurrentSession{Role: domain.RoleUnit}, nil
	default:
		return application.CurrentSession{}, application.ErrSessionRequired
	}
}
func (previewSessions) RecordAdministratorAction(context.Context, string) (application.CurrentSession, error) {
	return application.CurrentSession{}, nil
}
func (previewSessions) SignOut(context.Context, string) error { return nil }

type previewRegistry struct {
	ids   []string
	err   error
	calls int
}

func (r *previewRegistry) UnitIDs(context.Context, string) ([]string, error) {
	r.calls++
	return r.ids, r.err
}

func testPreviewGuard(t *testing.T) *identityhttp.SessionGuard {
	t.Helper()
	guard, err := identityhttp.NewSessionGuard(identityhttp.GuardConfig{
		Origin: "https://leases.example.invalid", CSRFKey: make([]byte, 32),
		Clock: time.Now, Random: application.CryptoRandom,
	}, previewSessions{})
	if err != nil {
		t.Fatal(err)
	}
	return guard
}

func TestOwnerWaterPreviewBoundaryAndPropertyMembership(t *testing.T) {
	registry := &previewRegistry{ids: []string{"unit-101", "unit-102"}}
	handler := NewOwnerPreviewHandler(registry, testPreviewGuard(t))
	request := func(token, body string) *httptest.ResponseRecorder {
		r := httptest.NewRequest(http.MethodPost, "https://leases.example.invalid/api/v1/admin/water/preview", strings.NewReader(body))
		if token != "" {
			r.AddCookie(&http.Cookie{Name: identityhttp.SessionCookie, Value: token})
		}
		r.Header.Set("Origin", "https://leases.example.invalid")
		r.Header.Set("Content-Type", "application/json")
		r.Header.Set("X-CSRF-Token", "csrf")
		w := httptest.NewRecorder()
		handler.ServeHTTP(w, r)
		return w
	}
	valid := `{"property_id":"property-a","period":"2026-12","total_minor":12000,"unit_ids":["unit-101","unit-102"]}`
	for _, tc := range []struct {
		name   string
		token  string
		body   string
		status int
	}{
		{"visitor", "", valid, http.StatusUnauthorized},
		{"unit", "unit", valid, http.StatusForbidden},
		{"invalid JSON", "owner", `{"property_id":`, http.StatusBadRequest},
		{"empty selection", "owner", `{"property_id":"property-a","period":"2026-12","total_minor":12000,"unit_ids":[]}`, http.StatusUnprocessableEntity},
		{"foreign unit", "owner", `{"property_id":"property-a","period":"2026-12","total_minor":12000,"unit_ids":["unit-999"]}`, http.StatusUnprocessableEntity},
		{"unknown field", "owner", `{"property_id":"property-a","period":"2026-12","total_minor":12000,"unit_ids":["unit-101"],"occupant_name":"private"}`, http.StatusBadRequest},
	} {
		t.Run(tc.name, func(t *testing.T) {
			before := registry.calls
			w := request(tc.token, tc.body)
			if w.Code != tc.status {
				t.Fatalf("status=%d body=%s, want %d", w.Code, w.Body.String(), tc.status)
			}
			if (tc.token != "owner" || tc.name == "invalid JSON" || tc.name == "unknown field") && registry.calls != before {
				t.Fatal("registry accessed before authentication or request validation")
			}
		})
	}
	response := request("owner", valid)
	if response.Code != http.StatusOK || !strings.Contains(response.Body.String(), `"unit_id":"unit-101"`) ||
		!strings.Contains(response.Body.String(), `"share_minor":6000`) || !strings.Contains(response.Header().Get("Cache-Control"), "no-store") {
		t.Fatalf("unexpected preview response: status=%d headers=%v body=%s", response.Code, response.Header(), response.Body.String())
	}
}

func TestOwnerWaterPreviewMapsUnavailableRegistryWithoutPartialResult(t *testing.T) {
	registry := &previewRegistry{err: errors.New("synthetic unavailable")}
	handler := NewOwnerPreviewHandler(registry, testPreviewGuard(t))
	r := httptest.NewRequest(http.MethodPost, "https://leases.example.invalid/api/v1/admin/water/preview",
		strings.NewReader(`{"property_id":"property-a","period":"2026-12","total_minor":12000,"unit_ids":["unit-101"]}`))
	r.AddCookie(&http.Cookie{Name: identityhttp.SessionCookie, Value: "owner"})
	r.Header.Set("Origin", "https://leases.example.invalid")
	r.Header.Set("Content-Type", "application/json")
	r.Header.Set("X-CSRF-Token", "csrf")
	w := httptest.NewRecorder()
	handler.ServeHTTP(w, r)
	if w.Code != http.StatusServiceUnavailable || strings.Contains(w.Body.String(), "shares") ||
		!strings.Contains(w.Header().Get("Cache-Control"), "no-store") {
		t.Fatalf("status=%d body=%s", w.Code, w.Body.String())
	}
}

var _ waterapp.UnitRegistry = (*previewRegistry)(nil)
