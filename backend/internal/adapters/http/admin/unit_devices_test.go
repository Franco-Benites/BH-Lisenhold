package admin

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
)

type accessSession struct {
	role    domain.Role
	missing bool
}

func (s accessSession) Current(context.Context, string) (application.CurrentSession, error) {
	if s.missing {
		return application.CurrentSession{}, application.ErrSessionRequired
	}
	return application.CurrentSession{Role: s.role, CSRF: "csrf"}, nil
}
func (s accessSession) RecordAdministratorAction(context.Context, string) (application.CurrentSession, error) {
	return application.CurrentSession{}, nil
}
func (s accessSession) SignOut(context.Context, string) error { return nil }

type accessProbe struct {
	calls int
	all   bool
	err   error
}

func (p *accessProbe) ListDevices(context.Context, string) ([]application.DeviceView, error) {
	p.calls++
	return []application.DeviceView{}, nil
}
func (p *accessProbe) SignOutDevices(_ context.Context, _, _, _ string, all bool) error {
	p.calls++
	p.all = all
	return p.err
}
func (p *accessProbe) ListSignInEvents(context.Context, string, string, string) (application.EventPage, error) {
	p.calls++
	return application.EventPage{Events: []application.SignInEventView{}}, nil
}

type eventScopeProbe struct {
	accessProbe
	unit, stay, cursor string
}

func (p *eventScopeProbe) ListSignInEvents(_ context.Context, unit, stay, cursor string) (application.EventPage, error) {
	p.calls++
	p.unit, p.stay, p.cursor = unit, stay, cursor
	if p.err != nil {
		return application.EventPage{}, p.err
	}
	return application.EventPage{Events: []application.SignInEventView{}}, nil
}

func TestUnitDevicesAuthorizationAndCommands(t *testing.T) {
	for _, tc := range []struct {
		name               string
		role               domain.Role
		missing            bool
		method, path, body string
		want, calls        int
		all                bool
	}{
		{"visitor before lookup", "", true, "GET", "/api/v1/admin/units/missing/devices", "", 401, 0, false},
		{"unit before lookup", domain.RoleUnit, false, "GET", "/api/v1/admin/units/missing/devices", "", 403, 0, false},
		{"unit cannot read events", domain.RoleUnit, false, "GET", "/api/v1/admin/units/missing/sign-in-events?stay_id=s&cursor=opaque", "", 403, 0, false},
		{"single", domain.RoleAdministrator, false, "POST", "/api/v1/admin/units/u/devices/d/sign-out", `{"expected_stay_id":"s"}`, 204, 1, false},
		{"all", domain.RoleAdministrator, false, "POST", "/api/v1/admin/units/u/devices/sign-out", `{"expected_stay_id":"s","scope":"all"}`, 204, 1, true},
		{"missing stay single", domain.RoleAdministrator, false, "POST", "/api/v1/admin/units/u/devices/d/sign-out", `{}`, 400, 0, false},
		{"missing stay all", domain.RoleAdministrator, false, "POST", "/api/v1/admin/units/u/devices/sign-out", `{"scope":"all"}`, 400, 0, false},
		{"unit cannot mutate", domain.RoleUnit, false, "POST", "/api/v1/admin/units/u/devices/d/sign-out", `{"expected_stay_id":"s"}`, 403, 0, false},
		{"duplicate filter", domain.RoleAdministrator, false, "GET", "/api/v1/admin/units/u/sign-in-events?stay_id=a&stay_id=b", "", 400, 0, false},
		{"missing scope", domain.RoleAdministrator, false, "POST", "/api/v1/admin/units/u/devices/sign-out", `{"expected_stay_id":"s"}`, 400, 0, false},
		{"wrong scope", domain.RoleAdministrator, false, "POST", "/api/v1/admin/units/u/devices/sign-out", `{"expected_stay_id":"s","scope":"other"}`, 400, 0, false},
		{"events unexpected filter", domain.RoleAdministrator, false, "GET", "/api/v1/admin/units/u/sign-in-events?unknown=x", "", 400, 0, false},
	} {
		t.Run(tc.name, func(t *testing.T) {
			p := &accessProbe{}
			guard, err := identityhttp.NewSessionGuard(identityhttp.GuardConfig{Origin: "https://example.test", CSRFKey: make([]byte, 32), Clock: time.Now, Random: func([]byte) error { return nil }}, accessSession{tc.role, tc.missing})
			if err != nil {
				t.Fatal(err)
			}
			h := NewUnitDevicesHandler(guard, application.NewDeviceAccessService(p))
			r := httptest.NewRequest(tc.method, "https://example.test"+tc.path, strings.NewReader(tc.body))
			r.Header.Set("Content-Type", "application/json")
			r.Header.Set("Origin", "https://example.test")
			r.Header.Set("X-CSRF-Token", "csrf")
			w := httptest.NewRecorder()
			h.ServeHTTP(w, r)
			if w.Code != tc.want || p.calls != tc.calls || p.all != tc.all {
				t.Fatalf("status %d calls %d all %v body %s", w.Code, p.calls, p.all, w.Body.String())
			}
			if w.Header().Get("Cache-Control") != "no-store" {
				t.Fatal("missing cache control")
			}
		})
	}
}

func TestUnitDevicesEventsPreserveUnitStayAndCursorScope(t *testing.T) {
	p := &eventScopeProbe{}
	guard, err := identityhttp.NewSessionGuard(identityhttp.GuardConfig{Origin: "https://example.test", CSRFKey: make([]byte, 32), Clock: time.Now, Random: func([]byte) error { return nil }}, accessSession{role: domain.RoleAdministrator})
	if err != nil {
		t.Fatal(err)
	}
	r := httptest.NewRequest("GET", "https://example.test/api/v1/admin/units/unit-102/sign-in-events?stay_id=stay-102&cursor=opaque-cursor-from-unit-101", nil)
	r.Header.Set("Origin", "https://example.test")
	r.Header.Set("X-CSRF-Token", "csrf")
	w := httptest.NewRecorder()
	NewUnitDevicesHandler(guard, application.NewDeviceAccessService(p)).ServeHTTP(w, r)
	if w.Code != http.StatusOK || p.calls != 1 || p.unit != "unit-102" || p.stay != "stay-102" || p.cursor != "opaque-cursor-from-unit-101" {
		t.Fatalf("status %d, calls %d, selection %q/%q, cursor %q, body %s", w.Code, p.calls, p.unit, p.stay, p.cursor, w.Body.String())
	}
	p.err = application.ErrInvalidSignIn
	r = httptest.NewRequest("GET", "https://example.test/api/v1/admin/units/unit-102/sign-in-events?stay_id=stay-102&cursor=opaque-cursor-from-unit-101", nil)
	r.Header.Set("Origin", "https://example.test")
	r.Header.Set("X-CSRF-Token", "csrf")
	w = httptest.NewRecorder()
	NewUnitDevicesHandler(guard, application.NewDeviceAccessService(p)).ServeHTTP(w, r)
	if w.Code != http.StatusBadRequest || !strings.Contains(w.Body.String(), `"code":"invalid_request"`) || strings.Contains(w.Body.String(), "opaque-cursor-from-unit-101") {
		t.Fatalf("foreign cursor response status %d, body %s", w.Code, w.Body.String())
	}
}

func TestUnitDevicesContractErrors(t *testing.T) {
	for _, tc := range []struct {
		name string
		err  error
		want int
		code string
	}{
		{"missing unit", application.ErrAccessUnitNotFound, 404, "unit_not_found"},
		{"foreign device", application.ErrAccessDeviceNotFound, 404, "device_not_found"},
		{"stale stay", application.ErrAccessStaleStay, 409, "stale_stay"},
		{"storage error is redacted", errors.New("private storage connection detail"), 503, "identity_unavailable"},
	} {
		t.Run(tc.name, func(t *testing.T) {
			p := &accessProbe{err: tc.err}
			guard, err := identityhttp.NewSessionGuard(identityhttp.GuardConfig{Origin: "https://example.test", CSRFKey: make([]byte, 32), Clock: time.Now, Random: func([]byte) error { return nil }}, accessSession{role: domain.RoleAdministrator})
			if err != nil {
				t.Fatal(err)
			}
			r := httptest.NewRequest("POST", "https://example.test/api/v1/admin/units/u/devices/d/sign-out", strings.NewReader(`{"expected_stay_id":"s"}`))
			r.Header.Set("Content-Type", "application/json")
			r.Header.Set("Origin", "https://example.test")
			r.Header.Set("X-CSRF-Token", "csrf")
			w := httptest.NewRecorder()
			NewUnitDevicesHandler(guard, application.NewDeviceAccessService(p)).ServeHTTP(w, r)
			if w.Code != tc.want || !strings.Contains(w.Body.String(), `"code":"`+tc.code+`"`) || p.calls != 1 {
				t.Fatalf("status %d, calls %d, body %s", w.Code, p.calls, w.Body.String())
			}
			if strings.Contains(w.Body.String(), "private storage connection detail") {
				t.Fatal("storage error details leaked in the response")
			}
		})
	}
}
