package identity

import (
	"context"
	"encoding/json"
	"errors"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"

	"github.com/Franco-Benites/BH-Lisenhold/backend/internal/identity/domain"
)

// Planned binding: NewPrincipalResolver accepts a verified-session lookup;
// RequireAdministrator and ResolveCurrentStay accept context and session proof.
// Lookup errors represent absent, expired or revoked sessions.
type verifiedSessions struct {
	admin *domain.AdministratorPrincipal
	unit  *domain.UnitPrincipal
	calls int
}

func (s *verifiedSessions) Lookup(_ context.Context, proof string) (*domain.AdministratorPrincipal, *domain.UnitPrincipal, error) {
	s.calls++
	if proof == "missing" {
		return nil, nil, errors.New("session unavailable")
	}
	return s.admin, s.unit, nil
}

func TestRequireAdministratorRejectsVisitorAndUnit(t *testing.T) {
	for _, tc := range []struct {
		name, proof string
		unit        *domain.UnitPrincipal
		want        int
	}{
		{"visitor", "missing", nil, 401},
		{"unit", "unit-session", &domain.UnitPrincipal{}, 403},
	} {
		t.Run(tc.name, func(t *testing.T) {
			sessions := &verifiedSessions{unit: tc.unit}
			resolver := NewPrincipalResolver(sessions)
			_, status := resolver.RequireAdministrator(context.Background(), tc.proof)
			if status != tc.want {
				t.Fatalf("status = %d, want %d", status, tc.want)
			}
		})
	}
}

func TestResolveCurrentStayUsesVerifiedScope(t *testing.T) {
	scope := domain.UnitScope{UnitID: "unit-101", AccountID: "account-101", StayID: "current-stay"}
	sessions := &verifiedSessions{unit: &domain.UnitPrincipal{Scope: scope}}
	resolver := NewPrincipalResolver(sessions)
	got, status := resolver.ResolveCurrentStay(context.Background(), "unit-session")
	if status != 200 || got != scope {
		t.Fatalf("got scope %#v status %d", got, status)
	}
}

func TestResolveCurrentStayRejectsVisitorAndAdministrator(t *testing.T) {
	for _, tc := range []struct {
		name, proof string
		admin       *domain.AdministratorPrincipal
		want        int
	}{
		{"visitor", "missing", nil, 401},
		{"administrator", "owner-session", &domain.AdministratorPrincipal{}, 403},
	} {
		t.Run(tc.name, func(t *testing.T) {
			resolver := NewPrincipalResolver(&verifiedSessions{admin: tc.admin})
			_, status := resolver.ResolveCurrentStay(context.Background(), tc.proof)
			if status != tc.want {
				t.Fatalf("status = %d, want %d", status, tc.want)
			}
		})
	}
}

// Planned HTTP binding: NewUnitViewsHandler(resolver, reader) implements unit/me.
// The reader accepts only the scope resolved from a verified session; the
// handler, not the reader, enforces authorization and rejects target selectors.
type unitViewsReader struct {
	calls int
	scope domain.UnitScope
}

func (r *unitViewsReader) ReadCurrent(_ context.Context, scope domain.UnitScope) (string, string, error) {
	r.calls++
	r.scope = scope
	return "PROP001-DEP101", "Current occupant", nil
}

func TestUnitMeRejectsVisitorAndOwnerBeforeLookup(t *testing.T) {
	for _, tc := range []struct {
		name, proof string
		admin       *domain.AdministratorPrincipal
		want        int
	}{
		{"visitor", "missing", nil, 401},
		{"owner", "owner-session", &domain.AdministratorPrincipal{}, 403},
	} {
		t.Run(tc.name, func(t *testing.T) {
			reader := &unitViewsReader{}
			h := NewUnitViewsHandler(NewPrincipalResolver(&verifiedSessions{admin: tc.admin}), reader)
			req := httptest.NewRequest(http.MethodGet, "/api/v1/unit/me", nil)
			req.AddCookie(&http.Cookie{Name: "__Host-session", Value: tc.proof})
			w := httptest.NewRecorder()
			h.ServeHTTP(w, req)
			if w.Code != tc.want || reader.calls != 0 {
				t.Fatalf("status=%d lookups=%d", w.Code, reader.calls)
			}
		})
	}
}

func TestUnitMeUsesCurrentScopeAndRejectsClientSelectors(t *testing.T) {
	scope := domain.UnitScope{UnitID: "unit-101", AccountID: "account-101", StayID: "current-stay"}
	for _, query := range []string{"?unit_id=unit-102", "?stay_id=prior-stay"} {
		t.Run(query, func(t *testing.T) {
			reader := &unitViewsReader{}
			h := NewUnitViewsHandler(NewPrincipalResolver(&verifiedSessions{unit: &domain.UnitPrincipal{Scope: scope}}), reader)
			req := httptest.NewRequest(http.MethodGet, "/api/v1/unit/me"+query, nil)
			req.AddCookie(&http.Cookie{Name: "__Host-session", Value: "unit-session"})
			w := httptest.NewRecorder()
			h.ServeHTTP(w, req)
			if w.Code != http.StatusBadRequest || strings.TrimSpace(w.Body.String()) != `{"code":"invalid_request"}` || reader.calls != 0 {
				t.Fatalf("status=%d lookups=%d body=%s", w.Code, reader.calls, w.Body.String())
			}
		})
	}
	reader := &unitViewsReader{}
	sessions := &verifiedSessions{unit: &domain.UnitPrincipal{Scope: scope}}
	h := NewUnitViewsHandler(NewPrincipalResolver(sessions), reader)
	req := httptest.NewRequest(http.MethodGet, "/api/v1/unit/me", nil)
	req.AddCookie(&http.Cookie{Name: "__Host-session", Value: "unit-session"})
	w := httptest.NewRecorder()
	h.ServeHTTP(w, req)
	if w.Code != http.StatusOK || reader.calls != 1 || sessions.calls != 1 || reader.scope != scope || !strings.Contains(w.Body.String(), `"username":"PROP001-DEP101"`) {
		t.Fatalf("status=%d session lookups=%d data lookups=%d scope=%#v body=%s", w.Code, sessions.calls, reader.calls, reader.scope, w.Body.String())
	}
	if w.Header().Get("Cache-Control") != "no-store" {
		t.Fatal("current-stay view is cacheable")
	}
	var view map[string]any
	if err := json.Unmarshal(w.Body.Bytes(), &view); err != nil || view["username"] != "PROP001-DEP101" || view["greeting"] != "Current occupant" || len(view) != 2 {
		t.Fatalf("unexpected private projection %#v, error %v", view, err)
	}
}
