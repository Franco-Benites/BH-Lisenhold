package main

import (
	"bytes"
	"context"
	"encoding/base64"
	"errors"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"

	"github.com/jackc/pgx/v5/pgxpool"

	identityhttp "github.com/Franco-Benites/BH-Lisenhold/backend/internal/adapters/http"
	"github.com/Franco-Benites/BH-Lisenhold/backend/internal/identity/application"
	"github.com/Franco-Benites/BH-Lisenhold/backend/internal/identity/domain"
)

func TestEnvironmentSecretReferences(t *testing.T) {
	t.Setenv("IDENTITY_TEST_SECRET", "synthetic-secret")
	t.Setenv("VITE_IDENTITY_TEST_SECRET", "synthetic-public")
	for _, ref := range []string{"IDENTITY_TEST_SECRET", "env:VITE_IDENTITY_TEST_SECRET", "env:missing", "env:../SECRET"} {
		if _, err := resolveEnvironmentSecret(ref); err == nil {
			t.Fatalf("accepted %q", ref)
		}
	}
	got, err := resolveEnvironmentSecret("env:IDENTITY_TEST_SECRET")
	if err != nil || string(got) != "synthetic-secret" {
		t.Fatal("server reference was not resolved")
	}
	clear(got)
}

func syntheticSecrets() (map[string]string, secretResolver) {
	keys := map[string]string{
		"synthetic/password/v1":  base64.StdEncoding.EncodeToString(bytes.Repeat([]byte{1}, 32)),
		"synthetic/seed/v1":      base64.StdEncoding.EncodeToString(bytes.Repeat([]byte{2}, 32)),
		"synthetic/turnstile/v1": "synthetic-provider-secret",
	}
	return keys, func(ref string) ([]byte, error) {
		value, ok := keys[ref]
		if !ok {
			return nil, errors.New("unavailable")
		}
		return []byte(value), nil
	}
}

func TestIdentityCompositionAndKeyIsolation(t *testing.T) {
	settings := identityTestSettings()
	cfg, err := loadIdentityConfig(func(k string) string { return settings[k] }, time.Now)
	if err != nil {
		t.Fatal(err)
	}
	keys, resolve := syntheticSecrets()
	// Construction and unauthenticated routing do not open a database connection.
	pool := &pgxpool.Pool{}
	identity, err := newIdentityRuntime(context.Background(), cfg, pool, resolve)
	if err != nil {
		t.Fatal(err)
	}
	account := domain.AccountID("01234567-89ab-4cde-8fab-0123456789ab")
	encrypted, err := identity.unitPasswords.Encrypt(context.Background(), account, 1, []byte("synthetic-password"))
	if err != nil {
		t.Fatal(err)
	}
	plain, err := identity.unitPasswords.Decrypt(context.Background(), account, 1, encrypted)
	if err != nil || string(plain) != "synthetic-password" {
		t.Fatal("key material was not retained by cipher")
	}
	clear(plain)
	handler := newServerHandler(nil, nil, identity)
	for path, status := range map[string]int{
		"/api/v1/auth/context": 200, "/api/v1/auth/session": 401,
		"/api/v1/admin/authenticator": 401, "/api/v1/unit/me": 401,
	} {
		w := httptest.NewRecorder()
		handler.ServeHTTP(w, httptest.NewRequest("GET", path, nil))
		if w.Code != status || w.Header().Get("Cache-Control") != "no-store" {
			t.Fatalf("%s: got %d", path, w.Code)
		}
	}
	keys["synthetic/seed/v1"] = keys["synthetic/password/v1"]
	if _, err := newIdentityRuntime(context.Background(), cfg, pool, resolve); err == nil {
		t.Fatal("shared encryption key accepted")
	}
	delete(keys, "synthetic/seed/v1")
	if _, err := newIdentityRuntime(context.Background(), cfg, pool, resolve); err == nil {
		t.Fatal("missing key accepted")
	}
}

func TestKeyringRetainsExplicitPreviousVersions(t *testing.T) {
	keys, resolve := syntheticSecrets()
	keys["synthetic/password/v0"] = base64.StdEncoding.EncodeToString(bytes.Repeat([]byte{3}, 32))
	current, ring, err := loadKeyring(resolve, "synthetic/password/v1", []string{"synthetic/password/v0"})
	if err != nil || current != keyVersion("synthetic/password/v1") || len(ring) != 2 {
		t.Fatal("keyring incomplete")
	}
	for _, key := range ring {
		defer clear(key)
	}
	if _, _, err := loadKeyring(resolve, "synthetic/password/v1", []string{"synthetic/password/v1"}); err == nil {
		t.Fatal("duplicate key accepted")
	}
	keys["synthetic/password/v1"] = "invalid-key"
	if _, _, err := loadKeyring(resolve, "synthetic/password/v1", nil); err == nil {
		t.Fatal("invalid key accepted")
	}
}

type routeSessions struct{}

func (routeSessions) Current(_ context.Context, token string) (application.CurrentSession, error) {
	switch token {
	case "owner":
		return application.CurrentSession{Role: domain.RoleAdministrator, CSRF: "owner-csrf"}, nil
	case "unit":
		return application.CurrentSession{Role: domain.RoleUnit, CSRF: "unit-csrf"}, nil
	default:
		return application.CurrentSession{}, application.ErrSessionRequired
	}
}
func (routeSessions) RecordAdministratorAction(context.Context, string) (application.CurrentSession, error) {
	return application.CurrentSession{}, application.ErrForbidden
}
func (routeSessions) SignOut(context.Context, string) error { return nil }

func TestCatalogAndOwnerBoundaries(t *testing.T) {
	guard, err := identityhttp.NewSessionGuard(identityhttp.GuardConfig{Origin: "https://leases.example.invalid",
		CSRFKey: bytes.Repeat([]byte{1}, 32), Clock: time.Now, Random: application.CryptoRandom}, routeSessions{})
	if err != nil {
		t.Fatal(err)
	}
	catalog := http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) { _, _ = w.Write([]byte("public")) })
	owner := http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) { _, _ = w.Write([]byte("private")) })
	stub := http.NotFoundHandler()
	identity := &identityRuntime{guard: guard, auth: stub, factors: stub, activity: stub, me: stub}
	for _, tc := range []struct {
		name                        string
		runtime                     *identityRuntime
		method, path, session, csrf string
		status                      int
		body                        string
	}{
		{"catalog without identity", nil, "GET", "/api/v1/catalog/listings/sample", "", "", 200, "public"},
		{"identity unavailable", nil, "GET", "/api/v1/auth/session", "", "", 503, "identity_unavailable"},
		{"owner without identity", nil, "GET", "/api/v1/admin/properties", "", "", 503, "identity_unavailable"},
		{"visitor", identity, "GET", "/api/v1/admin/properties", "", "", 401, "session_required"},
		{"unit", identity, "GET", "/api/v1/admin/properties", "unit", "", 403, "forbidden"},
		{"owner read", identity, "GET", "/api/v1/admin/properties", "owner", "", 200, "private"},
		{"owner write without csrf", identity, "POST", "/api/v1/admin/properties", "owner", "", 403, "invalid_csrf"},
		{"owner write", identity, "POST", "/api/v1/admin/properties", "owner", "owner-csrf", 200, "private"},
		{"catalog with identity", identity, "GET", "/api/v1/catalog/listings/sample", "", "", 200, "public"},
	} {
		t.Run(tc.name, func(t *testing.T) {
			r := httptest.NewRequest(tc.method, tc.path, nil)
			if tc.session != "" {
				r.AddCookie(&http.Cookie{Name: identityhttp.SessionCookie, Value: tc.session})
			}
			if tc.csrf != "" {
				r.Header.Set("Origin", "https://leases.example.invalid")
				r.Header.Set("X-CSRF-Token", tc.csrf)
			}
			w := httptest.NewRecorder()
			newServerHandler(catalog, owner, tc.runtime).ServeHTTP(w, r)
			if w.Code != tc.status || !strings.Contains(w.Body.String(), tc.body) {
				t.Fatalf("got %d %s", w.Code, w.Body.String())
			}
		})
	}
}
