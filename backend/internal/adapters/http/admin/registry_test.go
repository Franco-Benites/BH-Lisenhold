package admin

import (
	identityhttp "github.com/Franco-Benites/BH-Lisenhold/backend/internal/adapters/http"
	"github.com/Franco-Benites/BH-Lisenhold/backend/internal/identity/application"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"
)

func TestRegistryAuthorizationPrecedesLookup(t *testing.T) {
	guard, err := identityhttp.NewSessionGuard(identityhttp.GuardConfig{Origin: "https://leases.example.invalid", CSRFKey: make([]byte, 32), Clock: time.Now, Random: application.CryptoRandom}, testSessions{})
	if err != nil {
		t.Fatal(err)
	}
	h := NewRegistryHandler(nil, guard, nil)
	for _, tc := range []struct {
		name, token string
		want        int
	}{{"visitor", "", 401}, {"unit", "unit", 403}} {
		t.Run(tc.name, func(t *testing.T) {
			r := httptest.NewRequest("GET", "https://leases.example.invalid/api/v1/admin/units/missing/history", nil)
			if tc.token != "" {
				r.AddCookie(&http.Cookie{Name: identityhttp.SessionCookie, Value: tc.token})
			}
			w := httptest.NewRecorder()
			h.History(w, r)
			if w.Code != tc.want || w.Header().Get("Cache-Control") != "no-store" {
				t.Fatalf("status=%d body=%s", w.Code, w.Body.String())
			}
		})
	}
	r := httptest.NewRequest("POST", "https://leases.example.invalid/api/v1/admin/properties", strings.NewReader(`{}`))
	r.AddCookie(&http.Cookie{Name: identityhttp.SessionCookie, Value: "owner"})
	w := httptest.NewRecorder()
	h.Properties(w, r)
	if w.Code != 403 {
		t.Fatalf("missing CSRF status=%d", w.Code)
	}
}

func TestRegistryJSONRejectsIdentityInjectionAndDuplicateFields(t *testing.T) {
	for _, body := range []string{`{"unit_number":4,"username":"override"}`, `{"unit_number":4,"unit_number":5}`, `{"Unit_Number":4}`, `{"unit_number":4,"password":"secret"}`} {
		t.Run(body, func(t *testing.T) {
			r := httptest.NewRequest("POST", "/", strings.NewReader(body))
			r.Header.Set("Content-Type", "application/json")
			var input struct {
				Number int `json:"unit_number"`
			}
			if err := decodeRegistry(r, &input); err == nil {
				t.Fatal("invalid registry request accepted")
			}
		})
	}
}

func TestRegistryMapAuthorizationPrecedesLookup(t *testing.T) {
	guard, err := identityhttp.NewSessionGuard(identityhttp.GuardConfig{Origin: "https://leases.example.invalid", CSRFKey: make([]byte, 32), Clock: time.Now, Random: application.CryptoRandom}, testSessions{})
	if err != nil {
		t.Fatal(err)
	}
	h := NewRegistryHandler(nil, guard, nil)
	for _, tc := range []struct {
		name, token string
		want        int
	}{{"visitor", "", 401}, {"unit", "unit", 403}} {
		t.Run(tc.name, func(t *testing.T) {
			r := httptest.NewRequest("GET", "https://leases.example.invalid/api/v1/admin/properties/missing", nil)
			if tc.token != "" {
				r.AddCookie(&http.Cookie{Name: identityhttp.SessionCookie, Value: tc.token})
			}
			w := httptest.NewRecorder()
			h.Property(w, r)
			if w.Code != tc.want || w.Header().Get("Cache-Control") != "no-store" {
				t.Fatalf("status=%d body=%s", w.Code, w.Body.String())
			}
		})
	}
}
