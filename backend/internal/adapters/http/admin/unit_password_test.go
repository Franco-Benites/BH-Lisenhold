package admin

import (
	"context"
	"encoding/json"
	"errors"
	identityhttp "github.com/Franco-Benites/BH-Lisenhold/backend/internal/adapters/http"
	"github.com/Franco-Benites/BH-Lisenhold/backend/internal/identity/application"
	"github.com/Franco-Benites/BH-Lisenhold/backend/internal/identity/domain"
	"net/http"
	"net/http/httptest"
	"strconv"
	"strings"
	"testing"
	"time"
)

type revealStore struct{ err error }

func (s revealStore) WithCurrentPassword(_ context.Context, _ domain.AdministratorPrincipal, _ domain.UnitID, _ int, f func(domain.AccountID, application.EncryptedUnitPassword) error) error {
	if s.err != nil {
		return s.err
	}
	return f("account", []byte("cipher"))
}

type revealCipher struct{}

func (revealCipher) Encrypt(context.Context, domain.AccountID, int, []byte) (application.EncryptedUnitPassword, error) {
	panic("unexpected")
}
func (revealCipher) Decrypt(context.Context, domain.AccountID, int, application.EncryptedUnitPassword) ([]byte, error) {
	return []byte("current-secret"), nil
}

type selectedRevealStore struct {
	unit    domain.UnitID
	version int
}

func (s *selectedRevealStore) WithCurrentPassword(_ context.Context, _ domain.AdministratorPrincipal, unit domain.UnitID, version int, release func(domain.AccountID, application.EncryptedUnitPassword) error) error {
	s.unit, s.version = unit, version
	account := map[domain.UnitID]domain.AccountID{
		"00000000-0000-4000-8000-000000000101": "account-101",
		"00000000-0000-4000-8000-000000000102": "account-102",
	}[unit]
	if account == "" {
		return application.ErrUnitNotFound
	}
	return release(account, []byte("current-ciphertext"))
}

type selectedRevealCipher struct{}

func (selectedRevealCipher) Encrypt(context.Context, domain.AccountID, int, []byte) (application.EncryptedUnitPassword, error) {
	panic("unexpected")
}
func (selectedRevealCipher) Decrypt(_ context.Context, account domain.AccountID, version int, _ application.EncryptedUnitPassword) ([]byte, error) {
	return []byte(string(account) + "-version-" + strconv.Itoa(version)), nil
}

type failedRevealCipher struct{}

func (failedRevealCipher) Encrypt(context.Context, domain.AccountID, int, []byte) (application.EncryptedUnitPassword, error) {
	panic("unexpected")
}
func (failedRevealCipher) Decrypt(context.Context, domain.AccountID, int, application.EncryptedUnitPassword) ([]byte, error) {
	return nil, errors.New("wrong key revealed sensitive details")
}
func TestUnitPasswordReveal(t *testing.T) {
	guard, err := identityhttp.NewSessionGuard(identityhttp.GuardConfig{Origin: "https://leases.example.invalid", CSRFKey: make([]byte, 32), Clock: time.Now, Random: application.CryptoRandom}, testSessions{})
	if err != nil {
		t.Fatal(err)
	}
	for _, tc := range []struct {
		name, cookie, origin, body string
		failure                    error
		status                     int
		code                       string
	}{
		{"owner", "owner", "https://leases.example.invalid", `{"expected_version":1}`, nil, 200, `"password":"current-secret"`},
		{"visitor", "", "https://leases.example.invalid", `{"expected_version":1}`, nil, 401, "session_required"},
		{"unit", "unit", "https://leases.example.invalid", `{"expected_version":1}`, nil, 403, "forbidden"},
		{"csrf", "owner", "https://evil.invalid", `{"expected_version":1}`, nil, 403, "invalid_csrf"},
		{"missing version", "owner", "https://leases.example.invalid", `{}`, nil, 400, "invalid_request"},
		{"unset", "owner", "https://leases.example.invalid", `{"expected_version":0}`, application.ErrPasswordUnset, 409, "password_unset"},
		{"stale", "owner", "https://leases.example.invalid", `{"expected_version":1}`, application.ErrStaleCredential, 409, "stale_credential"},
		{"failure", "owner", "https://leases.example.invalid", `{"expected_version":1}`, errors.New("sensitive"), 503, "identity_unavailable"},
	} {
		t.Run(tc.name, func(t *testing.T) {
			h := UnitPasswordHandler{Guard: guard, Service: application.DisclosureService{Store: revealStore{tc.failure}, Cipher: revealCipher{}}}
			r := httptest.NewRequest("POST", "https://leases.example.invalid/api/v1/admin/units/01234567-89ab-4cde-8fab-0123456789ab/password/reveal", strings.NewReader(tc.body))
			if tc.cookie != "" {
				r.AddCookie(&http.Cookie{Name: identityhttp.SessionCookie, Value: tc.cookie})
			}
			r.Header.Set("Content-Type", "application/json")
			r.Header.Set("Origin", tc.origin)
			r.Header.Set("X-CSRF-Token", "csrf")
			w := httptest.NewRecorder()
			h.ServeHTTP(w, r)
			if w.Code != tc.status || !strings.Contains(w.Body.String(), tc.code) || w.Header().Get("Cache-Control") != "no-store" || (tc.status != 200 && (strings.Contains(w.Body.String(), "current-secret") || strings.Contains(w.Body.String(), "sensitive"))) {
				t.Fatalf("status=%d body=%s", w.Code, w.Body.String())
			}
		})
	}
}

func TestUnitPasswordRevealBoundary(t *testing.T) {
	guard, err := identityhttp.NewSessionGuard(identityhttp.GuardConfig{Origin: "https://leases.example.invalid", CSRFKey: make([]byte, 32), Clock: time.Now, Random: application.CryptoRandom}, testSessions{})
	if err != nil {
		t.Fatal(err)
	}
	h := UnitPasswordHandler{Guard: guard, Service: application.DisclosureService{Store: revealStore{}, Cipher: revealCipher{}}}
	for _, tc := range []struct {
		name, method, suffix, cookie, csrf string
		status                             int
	}{
		{"explicit reveal", "POST", "password/reveal", "owner", "csrf", 200},
		{"expired owner", "POST", "password/reveal", "expired", "csrf", 401},
		{"missing csrf", "POST", "password/reveal", "owner", "", 403},
		{"GET denied", "GET", "password/reveal", "owner", "csrf", 405},
		{"send endpoint absent", "POST", "password/send", "owner", "csrf", 404},
	} {
		t.Run(tc.name, func(t *testing.T) {
			r := httptest.NewRequest(tc.method, "https://leases.example.invalid/api/v1/admin/units/01234567-89ab-4cde-8fab-0123456789ab/"+tc.suffix, strings.NewReader(`{"expected_version":1}`))
			r.AddCookie(&http.Cookie{Name: identityhttp.SessionCookie, Value: tc.cookie})
			r.Header.Set("Content-Type", "application/json")
			r.Header.Set("Origin", "https://leases.example.invalid")
			if tc.csrf != "" {
				r.Header.Set("X-CSRF-Token", tc.csrf)
			}
			w := httptest.NewRecorder()
			h.ServeHTTP(w, r)
			if w.Code != tc.status {
				t.Fatalf("status=%d body=%s", w.Code, w.Body.String())
			}
			if tc.status == 200 {
				var body map[string]any
				if err := json.Unmarshal(w.Body.Bytes(), &body); err != nil || len(body) != 2 || body["unit_id"] != "01234567-89ab-4cde-8fab-0123456789ab" || body["password"] != "current-secret" {
					t.Fatalf("unexpected response: %s", w.Body.String())
				}
			} else if strings.Contains(w.Body.String(), "current-secret") {
				t.Fatal("secret leaked")
			}
			if tc.suffix == "password/reveal" && w.Header().Get("Cache-Control") != "no-store" {
				t.Fatal("missing no-store")
			}
		})
	}
}

func TestUnitPasswordRevealBindsSelectedUnitAndCurrentVersion(t *testing.T) {
	guard, err := identityhttp.NewSessionGuard(identityhttp.GuardConfig{Origin: "https://leases.example.invalid", CSRFKey: make([]byte, 32), Clock: time.Now, Random: application.CryptoRandom}, testSessions{})
	if err != nil {
		t.Fatal(err)
	}
	for _, tc := range []struct {
		unit, account string
		version       int
	}{
		{"00000000-0000-4000-8000-000000000101", "account-101", 3},
		{"00000000-0000-4000-8000-000000000102", "account-102", 2},
	} {
		t.Run(tc.account, func(t *testing.T) {
			store := &selectedRevealStore{}
			h := UnitPasswordHandler{Guard: guard, Service: application.DisclosureService{Store: store, Cipher: selectedRevealCipher{}}}
			r := httptest.NewRequest(http.MethodPost, "https://leases.example.invalid/api/v1/admin/units/"+tc.unit+"/password/reveal", strings.NewReader(`{"expected_version":`+strconv.Itoa(tc.version)+`}`))
			r.AddCookie(&http.Cookie{Name: identityhttp.SessionCookie, Value: "owner"})
			r.Header.Set("Content-Type", "application/json")
			r.Header.Set("Origin", "https://leases.example.invalid")
			r.Header.Set("X-CSRF-Token", "csrf")
			w := httptest.NewRecorder()
			h.ServeHTTP(w, r)
			var response map[string]string
			if w.Code != http.StatusOK || json.Unmarshal(w.Body.Bytes(), &response) != nil || len(response) != 2 || response["unit_id"] != tc.unit || response["password"] != tc.account+"-version-"+strconv.Itoa(tc.version) || store.unit != domain.UnitID(tc.unit) || store.version != tc.version || w.Header().Get("Cache-Control") != "no-store" {
				t.Fatalf("status=%d response=%s selected=%q version=%d", w.Code, w.Body.String(), store.unit, store.version)
			}
		})
	}
}

func TestUnitPasswordRevealWrongKeyIsRedacted(t *testing.T) {
	guard, err := identityhttp.NewSessionGuard(identityhttp.GuardConfig{Origin: "https://leases.example.invalid", CSRFKey: make([]byte, 32), Clock: time.Now, Random: application.CryptoRandom}, testSessions{})
	if err != nil {
		t.Fatal(err)
	}
	h := UnitPasswordHandler{Guard: guard, Service: application.DisclosureService{Store: revealStore{}, Cipher: failedRevealCipher{}}}
	r := httptest.NewRequest(http.MethodPost, "https://leases.example.invalid/api/v1/admin/units/01234567-89ab-4cde-8fab-0123456789ab/password/reveal", strings.NewReader(`{"expected_version":1}`))
	r.AddCookie(&http.Cookie{Name: identityhttp.SessionCookie, Value: "owner"})
	r.Header.Set("Content-Type", "application/json")
	r.Header.Set("Origin", "https://leases.example.invalid")
	r.Header.Set("X-CSRF-Token", "csrf")
	w := httptest.NewRecorder()
	h.ServeHTTP(w, r)
	if w.Code != http.StatusServiceUnavailable || !strings.Contains(w.Body.String(), "identity_unavailable") || strings.Contains(w.Body.String(), "wrong key") || strings.Contains(w.Body.String(), "current-secret") || w.Header().Get("Cache-Control") != "no-store" {
		t.Fatalf("status=%d body=%s", w.Code, w.Body.String())
	}
}
