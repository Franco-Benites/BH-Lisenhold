package http

import (
	"context"
	"crypto/tls"
	"encoding/json"
	"fmt"
	"net/http"
	"net/http/httptest"
	"reflect"
	"strings"
	"testing"
	"time"
)

// Planned binding: NewAuthenticationHandler(service) returns an http.Handler.
// The service receives the operation and decoded fields; the handler owns HTTP
// routing, CSRF, response mapping and cookie attributes.
type contractService struct {
	calls      int
	operation  string
	fields     map[string]string
	status     int
	body       string
	retryAfter time.Duration
	responses  []contractReply
}

type contractReply struct {
	status     int
	body       string
	retryAfter time.Duration
}

func (s *contractService) Execute(_ context.Context, operation string, fields map[string]string) (int, string) {
	s.calls++
	s.operation = operation
	s.fields = fields
	if len(s.responses) > 0 {
		reply := s.responses[0]
		s.responses = s.responses[1:]
		s.status, s.body, s.retryAfter = reply.status, reply.body, reply.retryAfter
	}
	return s.status, s.body
}

func (s *contractService) RetryAfter() time.Duration { return s.retryAfter }

func TestAuthenticationRejectsWritesWithoutPreAuthenticationCSRF(t *testing.T) {
	for _, route := range []string{"/api/v1/auth/admin/sign-in", "/api/v1/auth/unit/sign-in", "/api/v1/auth/admin/factor"} {
		t.Run(route, func(t *testing.T) {
			svc := &contractService{}
			h := NewAuthenticationHandler(svc)
			r := httptest.NewRequest(http.MethodPost, route, strings.NewReader(`{}`))
			r.Header.Set("Content-Type", "application/json")
			w := httptest.NewRecorder()
			h.ServeHTTP(w, r)
			if w.Code != http.StatusForbidden || !strings.Contains(w.Body.String(), `"code":"invalid_csrf"`) {
				t.Fatalf("got %d %s", w.Code, w.Body.String())
			}
			if svc.calls != 0 {
				t.Fatal("called service before CSRF validation")
			}
		})
	}
}

func TestAuthenticationContextIsNotAuthenticatedSession(t *testing.T) {
	svc := &contractService{}
	h := NewAuthenticationHandler(svc)
	w := httptest.NewRecorder()
	h.ServeHTTP(w, httptest.NewRequest(http.MethodGet, "/api/v1/auth/context", nil))
	if w.Code != http.StatusOK || !strings.Contains(w.Body.String(), `"csrf_token"`) {
		t.Fatalf("got %d %s", w.Code, w.Body.String())
	}
	if w.Header().Get("Cache-Control") != "no-store" {
		t.Fatal("context must not be cached")
	}
	for _, c := range w.Result().Cookies() {
		if c.Name == "__Host-session" {
			t.Fatal("context issued an authenticated session")
		}
	}
}

func TestAuthenticationPrivateSessionRequiresProof(t *testing.T) {
	svc := &contractService{}
	h := NewAuthenticationHandler(svc)
	w := httptest.NewRecorder()
	h.ServeHTTP(w, httptest.NewRequest(http.MethodGet, "/api/v1/auth/session", nil))
	if w.Code != http.StatusUnauthorized || !strings.Contains(w.Body.String(), `"code":"session_required"`) {
		t.Fatalf("got %d %s", w.Code, w.Body.String())
	}
	if strings.Contains(w.Body.String(), "csrf_token") {
		t.Fatal("private session data disclosed")
	}
}

func TestPrivateAuthenticationRoutesRejectMissingSessionBeforeCSRF(t *testing.T) {
	for _, tc := range []struct{ method, path string }{
		{http.MethodPost, "/api/v1/auth/sign-out"},
		{http.MethodPost, "/api/v1/admin/authenticator/enrollments"},
		{http.MethodPost, "/api/v1/admin/authenticator/enrollments/enrollment-1/confirm"},
		{http.MethodDelete, "/api/v1/admin/authenticator/enrollments/enrollment-1"},
		{http.MethodGet, "/api/v1/admin/authenticator"},
		{http.MethodPost, "/api/v1/admin/session/activity"},
	} {
		t.Run(tc.method+" "+tc.path, func(t *testing.T) {
			svc := &contractService{}
			h := NewAuthenticationHandler(svc)
			r := httptest.NewRequest(tc.method, tc.path, strings.NewReader(`{}`))
			r.Header.Set("Content-Type", "application/json")
			w := httptest.NewRecorder()
			h.ServeHTTP(w, r)
			if w.Code != http.StatusUnauthorized || strings.TrimSpace(w.Body.String()) != `{"code":"session_required"}` {
				t.Fatalf("got %d %s", w.Code, w.Body.String())
			}
			if svc.calls != 0 {
				t.Fatal("private operation reached service without session")
			}
			if w.Header().Get("Cache-Control") != "no-store" {
				t.Fatal("private denial is cacheable")
			}
		})
	}
}

func TestInitialEnrollmentRequiresLocalSetupContext(t *testing.T) {
	for _, tc := range []struct{ method, path, body string }{
		{http.MethodPost, "/api/v1/auth/setup/enrollments", `{}`},
		{http.MethodPost, "/api/v1/auth/setup/enrollments/enrollment-1/confirm", `{"code":"123456"}`},
	} {
		t.Run(tc.method+" "+tc.path, func(t *testing.T) {
			svc := &contractService{}
			h := NewAuthenticationHandler(svc)
			req := newAuthenticationRequest(tc.method, tc.path, tc.body)
			w := httptest.NewRecorder()
			h.ServeHTTP(w, req)
			if w.Code == http.StatusCreated || w.Code == http.StatusOK || svc.calls != 0 {
				t.Fatalf("unauthorized enrollment status=%d service calls=%d body=%s", w.Code, svc.calls, w.Body.String())
			}
			if w.Header().Get("Cache-Control") != "no-store" || strings.Contains(w.Body.String(), "recovery_codes") || strings.Contains(w.Body.String(), "123456") {
				t.Fatalf("setup denial leaked data or was cacheable: %d %s", w.Code, w.Body.String())
			}
		})
	}
}

func TestUnitPrincipalCannotReadOwnerAuthenticator(t *testing.T) {
	svc := &contractService{status: http.StatusForbidden, body: `{"code":"forbidden"}`}
	h := NewAuthenticationHandler(svc)
	req := newAuthenticationRequest(http.MethodGet, "/api/v1/admin/authenticator", "")
	req.AddCookie(&http.Cookie{Name: "__Host-session", Value: "unit-session"})
	w := httptest.NewRecorder()
	h.ServeHTTP(w, req)
	if w.Code != http.StatusForbidden || strings.TrimSpace(w.Body.String()) != `{"code":"forbidden"}` || svc.calls != 1 {
		t.Fatalf("wrong-role owner request: status=%d calls=%d body=%s", w.Code, svc.calls, w.Body.String())
	}
	if w.Header().Get("Cache-Control") != "no-store" || strings.Contains(w.Body.String(), "generation") || strings.Contains(w.Body.String(), "recovery_codes") {
		t.Fatalf("owner-only factor data was exposed: %s", w.Body.String())
	}
}

func TestEnrollmentAndOwnerPrivateRouteResponseContracts(t *testing.T) {
	const initialIssuance = `{"generation":1,"recovery_codes":["recovery-01","recovery-02","recovery-03","recovery-04","recovery-05","recovery-06","recovery-07","recovery-08","recovery-09","recovery-10"]}`
	const replacementIssuance = `{"generation":2,"recovery_codes":["replacement-01","replacement-02","replacement-03","replacement-04","replacement-05","replacement-06","replacement-07","replacement-08","replacement-09","replacement-10"]}`
	const enrollment = `{"enrollment_id":"enrollment-1","expires_at":"2030-01-01T00:05:00Z","qr_image":"synthetic-pending-qr"}`
	for _, tc := range []struct {
		name, method, path, body, response string
		status                             int
		initialSetup                       bool
	}{
		{"initial enrollment", http.MethodPost, "/api/v1/auth/setup/enrollments", `{}`, enrollment, http.StatusCreated, true},
		{"initial confirmation", http.MethodPost, "/api/v1/auth/setup/enrollments/enrollment-1/confirm", `{"code":"123456"}`, initialIssuance, http.StatusCreated, true},
		{"replacement enrollment", http.MethodPost, "/api/v1/admin/authenticator/enrollments", `{}`, enrollment, http.StatusCreated, false},
		{"replacement confirmation", http.MethodPost, "/api/v1/admin/authenticator/enrollments/enrollment-1/confirm", `{"code":"654321"}`, replacementIssuance, http.StatusOK, false},
		{"replacement cancellation", http.MethodDelete, "/api/v1/admin/authenticator/enrollments/enrollment-1", "", "", http.StatusNoContent, false},
		{"factor status", http.MethodGet, "/api/v1/admin/authenticator", "", `{"generation":2,"remaining_codes":9}`, http.StatusOK, false},
		{"deliberate activity", http.MethodPost, "/api/v1/admin/session/activity", `{}`, `{"server_time":"2030-01-01T00:00:00Z","idle_expires_at":"2030-01-01T01:00:00Z"}`, http.StatusOK, false},
	} {
		t.Run(tc.name, func(t *testing.T) {
			wantResponse := tc.response
			if tc.status == http.StatusNoContent {
				wantResponse = ""
			}
			svc := &contractService{status: tc.status, body: tc.response}
			h := NewAuthenticationHandler(svc)
			req := newAuthenticationRequest(tc.method, tc.path, tc.body)
			if tc.initialSetup {
				req.AddCookie(&http.Cookie{Name: "__Host-setup", Value: "synthetic-local-setup-proof"})
				req.Header.Set("X-CSRF-Token", "setup-csrf")
			} else {
				req.AddCookie(&http.Cookie{Name: "__Host-session", Value: "synthetic-owner-session"})
				if tc.method != http.MethodGet {
					req.Header.Set("X-CSRF-Token", "owner-csrf")
				}
				if tc.path == "/api/v1/admin/authenticator/enrollments" {
					req.AddCookie(&http.Cookie{Name: "__Host-replacement-proof", Value: "synthetic-single-use-proof"})
				}
			}
			w := httptest.NewRecorder()
			h.ServeHTTP(w, req)
			if w.Code != tc.status || strings.TrimSpace(w.Body.String()) != wantResponse || svc.calls != 1 {
				t.Fatalf("status=%d calls=%d body=%s", w.Code, svc.calls, w.Body.String())
			}
			if w.Header().Get("Cache-Control") != "no-store" {
				t.Fatal("identity response is cacheable")
			}
			if strings.Contains(w.Body.String(), "synthetic-local-setup-proof") || strings.Contains(w.Body.String(), "synthetic-owner-session") ||
				strings.Contains(w.Body.String(), "synthetic-single-use-proof") {
				t.Fatal("request proof was echoed in the response")
			}
			if tc.name == "initial confirmation" || tc.name == "replacement confirmation" {
				var issuance struct {
					Generation    int      `json:"generation"`
					RecoveryCodes []string `json:"recovery_codes"`
				}
				if err := json.Unmarshal(w.Body.Bytes(), &issuance); err != nil || issuance.Generation == 0 || len(issuance.RecoveryCodes) != 10 {
					t.Fatalf("invalid one-time issuance view: %#v (%v)", issuance, err)
				}
				seen := make(map[string]bool, 10)
				for _, code := range issuance.RecoveryCodes {
					if code == "" || seen[code] {
						t.Fatalf("empty or repeated recovery code in issuance view: %#v", issuance.RecoveryCodes)
					}
					seen[code] = true
				}
			}
			if tc.name == "factor status" && (strings.Contains(w.Body.String(), "recovery_codes") || strings.Contains(w.Body.String(), "qr_image")) {
				t.Fatal("status view redisclosed one-time enrollment data")
			}
			for _, cookie := range w.Result().Cookies() {
				if tc.initialSetup && cookie.Name == "__Host-session" && cookie.Value != "" {
					t.Fatal("initial setup granted a private session")
				}
				if !tc.initialSetup && cookie.Name == "__Host-session" && cookie.Value != "synthetic-owner-session" {
					t.Fatal("private operation replaced or escalated the authenticated session")
				}
			}
		})
	}
}

// These cases exercise HTTP translation only. A service response is controlled
// here; authentication and rate-limit decisions require separate pipeline tests.
func TestSignInHTTPResponseMapping(t *testing.T) {
	for _, tc := range []struct {
		name, path, request, response string
		status                        int
		session                       bool
	}{
		{"administrator password", "/api/v1/auth/admin/sign-in", `{"email":"owner@example.test","password":"synthetic","turnstile_token":"widget"}`, `{"attempt_id":"attempt-1","expires_at":"2030-01-01T00:05:00Z","next":"second_factor"}`, 202, false},
		{"administrator factor", "/api/v1/auth/admin/factor", `{"attempt_id":"attempt-1","method":"totp","code":"123456"}`, `{"role":"administrator","csrf_token":"next","idle_expires_at":"2030-01-01T01:00:00Z","server_time":"2030-01-01T00:00:00Z"}`, 200, true},
		{"unit password", "/api/v1/auth/unit/sign-in", `{"username":"PROP001-DEP101","password":"synthetic","turnstile_token":"widget"}`, `{"role":"unit","csrf_token":"next","username":"PROP001-DEP101"}`, 200, true},
	} {
		t.Run(tc.name, func(t *testing.T) {
			svc := &contractService{status: tc.status, body: tc.response}
			h := NewAuthenticationHandler(svc)
			contextResponse := httptest.NewRecorder()
			h.ServeHTTP(contextResponse, httptest.NewRequest(http.MethodGet, "/api/v1/auth/context", nil))
			var contextBody struct {
				CSRF string `json:"csrf_token"`
			}
			if err := json.Unmarshal(contextResponse.Body.Bytes(), &contextBody); err != nil || contextBody.CSRF == "" {
				t.Fatalf("context: %s: %v", contextResponse.Body.String(), err)
			}
			r := newAuthenticationRequest(http.MethodPost, tc.path, tc.request)
			r.Header.Set("X-CSRF-Token", contextBody.CSRF)
			for _, cookie := range contextResponse.Result().Cookies() {
				r.AddCookie(cookie)
			}
			w := httptest.NewRecorder()
			h.ServeHTTP(w, r)
			if w.Code != tc.status || strings.TrimSpace(w.Body.String()) != tc.response {
				t.Fatalf("got %d %s", w.Code, w.Body.String())
			}
			if w.Header().Get("Cache-Control") != "no-store" {
				t.Fatal("response is cacheable")
			}
			found := false
			for _, cookie := range w.Result().Cookies() {
				if cookie.Name == "__Host-session" {
					found = true
					if !cookie.Secure || !cookie.HttpOnly || cookie.Path != "/" || cookie.Domain != "" || cookie.SameSite != http.SameSiteLaxMode {
						t.Fatalf("invalid session cookie: %#v", cookie)
					}
				}
			}
			if found != tc.session {
				t.Fatalf("session cookie present=%v want=%v", found, tc.session)
			}
		})
	}
}

func newAuthenticationRequest(method, path, body string) *http.Request {
	r := httptest.NewRequest(method, "https://leases.example.test"+path, strings.NewReader(body))
	r.TLS = &tls.ConnectionState{}
	r.Host = "leases.example.test"
	r.Header.Set("Origin", "https://leases.example.test")
	if body != "" {
		r.Header.Set("Content-Type", "application/json")
	}
	return r
}

func TestAuthenticationFormsKeepTheirOwnRequestFields(t *testing.T) {
	for _, tc := range []struct {
		name, path, body string
		status           int
		wantFields       map[string]string
	}{
		{
			name: "administrator password stage", path: "/api/v1/auth/admin/sign-in",
			body:       `{"email":"owner@example.test","password":"synthetic-owner-password","turnstile_token":"widget-proof"}`,
			status:     http.StatusAccepted,
			wantFields: map[string]string{"email": "owner@example.test", "password": "synthetic-owner-password", "turnstile_token": "widget-proof"},
		},
		{
			name: "unit password stage", path: "/api/v1/auth/unit/sign-in",
			body:       `{"username":"PROP001-DEP101","password":"synthetic-unit-password","turnstile_token":"widget-proof"}`,
			status:     http.StatusOK,
			wantFields: map[string]string{"username": "PROP001-DEP101", "password": "synthetic-unit-password", "turnstile_token": "widget-proof"},
		},
	} {
		t.Run(tc.name, func(t *testing.T) {
			svc := &contractService{status: tc.status, body: `{"accepted":true}`}
			h := NewAuthenticationHandler(svc)
			contextResponse := httptest.NewRecorder()
			h.ServeHTTP(contextResponse, newAuthenticationRequest(http.MethodGet, "/api/v1/auth/context", ""))
			var contextBody struct {
				CSRF string `json:"csrf_token"`
			}
			if err := json.Unmarshal(contextResponse.Body.Bytes(), &contextBody); err != nil || contextBody.CSRF == "" {
				t.Fatalf("context response %s: %v", contextResponse.Body.String(), err)
			}
			req := newAuthenticationRequest(http.MethodPost, tc.path, tc.body)
			req.Header.Set("X-CSRF-Token", contextBody.CSRF)
			for _, cookie := range contextResponse.Result().Cookies() {
				req.AddCookie(cookie)
			}
			w := httptest.NewRecorder()
			h.ServeHTTP(w, req)
			if w.Code != tc.status || svc.calls != 1 || !reflect.DeepEqual(svc.fields, tc.wantFields) {
				t.Fatalf("status=%d calls=%d fields=%#v", w.Code, svc.calls, svc.fields)
			}
			if w.Header().Get("Cache-Control") != "no-store" {
				t.Fatal("sign-in response is cacheable")
			}
			if tc.path == "/api/v1/auth/admin/sign-in" {
				for _, cookie := range w.Result().Cookies() {
					if cookie.Name == "__Host-session" {
						t.Fatal("administrator password stage issued an authenticated cookie")
					}
				}
			}
			if tc.path == "/api/v1/auth/unit/sign-in" {
				var sessionCookie *http.Cookie
				for _, cookie := range w.Result().Cookies() {
					if cookie.Name == "__Host-session" {
						sessionCookie = cookie
					}
				}
				if sessionCookie == nil || !sessionCookie.Secure || !sessionCookie.HttpOnly || sessionCookie.Path != "/" ||
					sessionCookie.Domain != "" || sessionCookie.SameSite != http.SameSiteLaxMode || sessionCookie.MaxAge != 400*24*60*60 {
					t.Fatalf("unit session cookie does not match the protected 400-day contract: %#v", sessionCookie)
				}
			}
		})
	}
}

func TestAuthenticationSessionReadAndSignOutUseCurrentSessionCSRF(t *testing.T) {
	svc := &contractService{status: http.StatusOK, body: `{"role":"administrator","csrf_token":"session-csrf","idle_expires_at":"2030-01-01T01:00:00Z","server_time":"2030-01-01T00:00:00Z"}`}
	h := NewAuthenticationHandler(svc)
	read := newAuthenticationRequest(http.MethodGet, "/api/v1/auth/session", "")
	read.AddCookie(&http.Cookie{Name: "__Host-session", Value: "synthetic-session"})
	w := httptest.NewRecorder()
	h.ServeHTTP(w, read)
	if w.Code != http.StatusOK || strings.Contains(w.Body.String(), "session_token") || strings.Contains(w.Body.String(), "synthetic-session") {
		t.Fatalf("unsafe session view %d %s", w.Code, w.Body.String())
	}
	if len(w.Result().Cookies()) != 0 {
		t.Fatal("session read changed the administrator activity or cookie")
	}

	svc.status = http.StatusNoContent
	svc.body = ""
	signOut := newAuthenticationRequest(http.MethodPost, "/api/v1/auth/sign-out", `{}`)
	signOut.AddCookie(&http.Cookie{Name: "__Host-session", Value: "synthetic-session"})
	signOut.Header.Set("X-CSRF-Token", "session-csrf")
	w = httptest.NewRecorder()
	h.ServeHTTP(w, signOut)
	if w.Code != http.StatusNoContent || w.Body.Len() != 0 || svc.calls != 2 {
		t.Fatalf("sign-out status=%d calls=%d body=%q", w.Code, svc.calls, w.Body.String())
	}
	cleared := false
	for _, cookie := range w.Result().Cookies() {
		if cookie.Name == "__Host-session" && cookie.MaxAge < 0 && cookie.Value == "" && cookie.Path == "/" {
			cleared = true
		}
	}
	if !cleared {
		t.Fatal("sign-out did not expire the host-only session cookie")
	}
}

func TestAuthenticationRejectsUnexpectedFieldsBeforeCallingService(t *testing.T) {
	svc := &contractService{}
	h := NewAuthenticationHandler(svc)
	contextResponse := httptest.NewRecorder()
	h.ServeHTTP(contextResponse, newAuthenticationRequest(http.MethodGet, "/api/v1/auth/context", ""))
	var contextBody struct {
		CSRF string `json:"csrf_token"`
	}
	if err := json.Unmarshal(contextResponse.Body.Bytes(), &contextBody); err != nil || contextBody.CSRF == "" {
		t.Fatalf("context response %s: %v", contextResponse.Body.String(), err)
	}
	req := newAuthenticationRequest(http.MethodPost, "/api/v1/auth/admin/sign-in", `{"email":"owner@example.test","password":"synthetic","turnstile_token":"proof","role":"administrator"}`)
	req.Header.Set("X-CSRF-Token", contextBody.CSRF)
	for _, cookie := range contextResponse.Result().Cookies() {
		req.AddCookie(cookie)
	}
	w := httptest.NewRecorder()
	h.ServeHTTP(w, req)
	if w.Code != http.StatusBadRequest || strings.TrimSpace(w.Body.String()) != `{"code":"invalid_request"}` || svc.calls != 0 {
		t.Fatalf("status=%d calls=%d body=%s", w.Code, svc.calls, w.Body.String())
	}
}

func TestAuthenticationFailureEnvelopesWithholdPrivateData(t *testing.T) {
	for _, tc := range []struct {
		name   string
		status int
		code   string
	}{
		{"invalid credentials", http.StatusUnauthorized, "invalid_credentials"},
		{"invalid factor", http.StatusUnauthorized, "invalid_factor"},
		{"expired attempt", http.StatusUnauthorized, "attempt_expired"},
		{"invalid csrf", http.StatusForbidden, "invalid_csrf"},
		{"widget rejection", http.StatusForbidden, "verification_failed"},
		{"vacant unit", http.StatusForbidden, "unit_vacant"},
		{"stale enrollment", http.StatusConflict, "stale_enrollment"},
		{"throttled", http.StatusTooManyRequests, "try_later"},
		{"verification outage", http.StatusServiceUnavailable, "verification_unavailable"},
		{"identity outage", http.StatusServiceUnavailable, "identity_unavailable"},
	} {
		t.Run(tc.name, func(t *testing.T) {
			svc := &contractService{status: tc.status, body: `{"code":"` + tc.code + `"}`}
			h := NewAuthenticationHandler(svc)
			contextResponse := httptest.NewRecorder()
			h.ServeHTTP(contextResponse, newAuthenticationRequest(http.MethodGet, "/api/v1/auth/context", ""))
			var contextBody struct {
				CSRF string `json:"csrf_token"`
			}
			if err := json.Unmarshal(contextResponse.Body.Bytes(), &contextBody); err != nil || contextBody.CSRF == "" {
				t.Fatalf("context response %s: %v", contextResponse.Body.String(), err)
			}
			req := newAuthenticationRequest(http.MethodPost, "/api/v1/auth/unit/sign-in", `{"username":"PROP001-DEP101","password":"synthetic-secret","turnstile_token":"widget-proof"}`)
			req.Header.Set("X-CSRF-Token", contextBody.CSRF)
			for _, cookie := range contextResponse.Result().Cookies() {
				req.AddCookie(cookie)
			}
			w := httptest.NewRecorder()
			h.ServeHTTP(w, req)
			if w.Code != tc.status || strings.TrimSpace(w.Body.String()) != `{"code":"`+tc.code+`"}` {
				t.Fatalf("status=%d body=%s", w.Code, w.Body.String())
			}
			if w.Header().Get("Cache-Control") != "no-store" || strings.Contains(w.Body.String(), "synthetic-secret") ||
				strings.Contains(w.Body.String(), "widget-proof") {
				t.Fatalf("denial cached or disclosed private state: headers=%v body=%s", w.Header(), w.Body.String())
			}
			for _, cookie := range w.Result().Cookies() {
				if cookie.Name == "__Host-session" && cookie.Value != "" {
					t.Fatal("denial set an authenticated session")
				}
			}
		})
	}
}

// Scripted application outcomes keep this adapter test focused on HTTP status,
// envelopes, cookies and Retry-After translation. Rolling-window state itself
// is proved against the application and PostgreSQL implementations later.
func TestAuthenticationFactorThrottleResponsesPreserveDecreasingRetryAfter(t *testing.T) {
	responses := make([]contractReply, 0, 18)
	for i := 0; i < 5; i++ {
		responses = append(responses,
			contractReply{status: http.StatusAccepted, body: fmt.Sprintf(`{"attempt_id":"attempt-%d","expires_at":"2030-01-01T00:05:00Z","next":"second_factor"}`, i)},
			contractReply{status: http.StatusUnauthorized, body: `{"code":"invalid_factor"}`},
		)
	}
	responses = append(responses,
		contractReply{status: http.StatusAccepted, body: `{"attempt_id":"attempt-5","expires_at":"2030-01-01T00:05:00Z","next":"second_factor"}`},
		contractReply{status: http.StatusTooManyRequests, body: `{"code":"try_later"}`, retryAfter: 15 * time.Minute},
		contractReply{status: http.StatusAccepted, body: `{"attempt_id":"attempt-6","expires_at":"2030-01-01T00:05:00Z","next":"second_factor"}`},
		contractReply{status: http.StatusTooManyRequests, body: `{"code":"try_later"}`, retryAfter: 7 * time.Second},
		contractReply{status: http.StatusAccepted, body: `{"attempt_id":"attempt-7","expires_at":"2030-01-01T00:05:00Z","next":"second_factor"}`},
		contractReply{status: http.StatusTooManyRequests, body: `{"code":"try_later"}`},
		contractReply{status: http.StatusAccepted, body: `{"attempt_id":"attempt-8","expires_at":"2030-01-01T00:05:00Z","next":"second_factor"}`},
		contractReply{status: http.StatusOK, body: `{"role":"administrator","csrf_token":"session-csrf","idle_expires_at":"2030-01-01T01:00:00Z","server_time":"2030-01-01T00:00:00Z"}`},
	)
	svc := &contractService{responses: responses}
	h := NewAuthenticationHandler(svc)
	for i := 0; i < 9; i++ {
		contextResponse := httptest.NewRecorder()
		h.ServeHTTP(contextResponse, newAuthenticationRequest(http.MethodGet, "/api/v1/auth/context", ""))
		var contextBody struct {
			CSRF string `json:"csrf_token"`
		}
		if err := json.Unmarshal(contextResponse.Body.Bytes(), &contextBody); err != nil || contextBody.CSRF == "" {
			t.Fatalf("context response %s: %v", contextResponse.Body.String(), err)
		}
		preAuthenticationCookies := contextResponse.Result().Cookies()

		signIn := newAuthenticationRequest(http.MethodPost, "/api/v1/auth/admin/sign-in", `{"email":"owner@example.test","password":"synthetic","turnstile_token":"widget-proof"}`)
		signIn.Header.Set("X-CSRF-Token", contextBody.CSRF)
		for _, cookie := range preAuthenticationCookies {
			signIn.AddCookie(cookie)
		}
		passwordResponse := httptest.NewRecorder()
		h.ServeHTTP(passwordResponse, signIn)
		if passwordResponse.Code != http.StatusAccepted || strings.Contains(passwordResponse.Body.String(), "session") {
			t.Fatalf("password stage %d: status=%d body=%s", i+1, passwordResponse.Code, passwordResponse.Body.String())
		}
		var attempt struct {
			ID string `json:"attempt_id"`
		}
		if err := json.Unmarshal(passwordResponse.Body.Bytes(), &attempt); err != nil || attempt.ID != fmt.Sprintf("attempt-%d", i) {
			t.Fatalf("password stage %d returned wrong challenge: %s (%v)", i+1, passwordResponse.Body.String(), err)
		}

		body := `{"attempt_id":"` + attempt.ID + `","method":"totp","code":"000000"}`
		req := newAuthenticationRequest(http.MethodPost, "/api/v1/auth/admin/factor", body)
		req.Header.Set("X-CSRF-Token", contextBody.CSRF)
		for _, cookie := range preAuthenticationCookies {
			req.AddCookie(cookie)
		}
		w := httptest.NewRecorder()
		h.ServeHTTP(w, req)
		if i < 5 {
			if w.Code != http.StatusUnauthorized || strings.TrimSpace(w.Body.String()) != `{"code":"invalid_factor"}` {
				t.Fatalf("wrong factor %d: status=%d body=%s", i+1, w.Code, w.Body.String())
			}
			continue
		}
		if i < 8 {
			if w.Code != http.StatusTooManyRequests || strings.TrimSpace(w.Body.String()) != `{"code":"try_later"}` {
				t.Fatalf("throttled factor %d: status=%d body=%s", i+1, w.Code, w.Body.String())
			}
			want := []string{"900", "7", "0"}[i-5]
			if got := w.Header().Get("Retry-After"); got != want {
				t.Fatalf("factor %d Retry-After=%q, want %q", i+1, got, want)
			}
			for _, cookie := range w.Result().Cookies() {
				if cookie.Name == "__Host-session" && cookie.Value != "" {
					t.Fatal("throttled factor set an authenticated session")
				}
			}
		} else if w.Code != http.StatusOK {
			t.Fatalf("factor after release: status=%d body=%s", w.Code, w.Body.String())
		}
	}
	if svc.calls != 18 {
		t.Fatalf("service calls=%d, want nine challenges and nine factor submissions", svc.calls)
	}
}

func TestAuthenticationVerificationOutageKeepsExistingAndPeerSessionsAvailable(t *testing.T) {
	svc := &contractService{responses: []contractReply{
		{status: http.StatusOK, body: `{"role":"administrator","csrf_token":"owner-csrf","idle_expires_at":"2030-01-01T01:00:00Z","server_time":"2030-01-01T00:00:00Z"}`},
		{status: http.StatusServiceUnavailable, body: `{"code":"verification_unavailable"}`},
		{status: http.StatusOK, body: `{"role":"administrator","csrf_token":"owner-csrf","idle_expires_at":"2030-01-01T01:00:00Z","server_time":"2030-01-01T00:00:00Z"}`},
		{status: http.StatusOK, body: `{"role":"unit","csrf_token":"unit-csrf","username":"PROP001-DEP102"}`},
	}}
	h := NewAuthenticationHandler(svc)

	owner := newAuthenticationRequest(http.MethodGet, "/api/v1/auth/session", "")
	owner.AddCookie(&http.Cookie{Name: "__Host-session", Value: "owner-session"})
	ownerResponse := httptest.NewRecorder()
	h.ServeHTTP(ownerResponse, owner)
	if ownerResponse.Code != http.StatusOK || !strings.Contains(ownerResponse.Body.String(), `"role":"administrator"`) {
		t.Fatalf("existing owner session failed before outage: %d %s", ownerResponse.Code, ownerResponse.Body.String())
	}

	contextResponse := httptest.NewRecorder()
	h.ServeHTTP(contextResponse, newAuthenticationRequest(http.MethodGet, "/api/v1/auth/context", ""))
	var contextBody struct {
		CSRF string `json:"csrf_token"`
	}
	if err := json.Unmarshal(contextResponse.Body.Bytes(), &contextBody); err != nil || contextBody.CSRF == "" {
		t.Fatalf("context response %s: %v", contextResponse.Body.String(), err)
	}
	unitSignIn := func() *httptest.ResponseRecorder {
		req := newAuthenticationRequest(http.MethodPost, "/api/v1/auth/unit/sign-in", `{"username":"PROP001-DEP102","password":"synthetic","turnstile_token":"fresh-proof"}`)
		req.Header.Set("X-CSRF-Token", contextBody.CSRF)
		for _, cookie := range contextResponse.Result().Cookies() {
			req.AddCookie(cookie)
		}
		w := httptest.NewRecorder()
		h.ServeHTTP(w, req)
		return w
	}

	if denied := unitSignIn(); denied.Code != http.StatusServiceUnavailable || strings.TrimSpace(denied.Body.String()) != `{"code":"verification_unavailable"}` {
		t.Fatalf("provider outage response = %d %s", denied.Code, denied.Body.String())
	}
	owner = newAuthenticationRequest(http.MethodGet, "/api/v1/auth/session", "")
	owner.AddCookie(&http.Cookie{Name: "__Host-session", Value: "owner-session"})
	ownerResponse = httptest.NewRecorder()
	h.ServeHTTP(ownerResponse, owner)
	if ownerResponse.Code != http.StatusOK || !strings.Contains(ownerResponse.Body.String(), `"role":"administrator"`) {
		t.Fatalf("provider outage disrupted existing owner session: %d %s", ownerResponse.Code, ownerResponse.Body.String())
	}
	if accepted := unitSignIn(); accepted.Code != http.StatusOK || !strings.Contains(accepted.Body.String(), `"username":"PROP001-DEP102"`) {
		t.Fatalf("peer sign-in after provider recovery = %d %s", accepted.Code, accepted.Body.String())
	}
}

func TestSourceLimitResponseDoesNotPreventPeerAccessAcrossBothForms(t *testing.T) {
	responses := make([]contractReply, 0, 63)
	for i := 0; i < 60; i++ {
		if i%2 == 1 {
			responses = append(responses, contractReply{status: http.StatusOK, body: `{"role":"unit","csrf_token":"unit-csrf","username":"PROP001-DEP101"}`})
		} else {
			responses = append(responses, contractReply{status: http.StatusAccepted, body: fmt.Sprintf(`{"attempt_id":"attempt-%d","expires_at":"2030-01-01T00:05:00Z","next":"second_factor"}`, i)})
		}
	}
	responses = append(responses,
		contractReply{status: http.StatusTooManyRequests, body: `{"code":"try_later"}`, retryAfter: 60 * time.Second},
		contractReply{status: http.StatusOK, body: `{"role":"unit","csrf_token":"unit-csrf","username":"PROP001-DEP102"}`},
		contractReply{status: http.StatusOK, body: `{"role":"unit","csrf_token":"unit-csrf","username":"PROP001-DEP101"}`},
	)
	svc := &contractService{responses: responses}
	h := NewAuthenticationHandler(svc)
	contextResponse := httptest.NewRecorder()
	h.ServeHTTP(contextResponse, newAuthenticationRequest(http.MethodGet, "/api/v1/auth/context", ""))
	var contextBody struct {
		CSRF string `json:"csrf_token"`
	}
	if err := json.Unmarshal(contextResponse.Body.Bytes(), &contextBody); err != nil || contextBody.CSRF == "" {
		t.Fatalf("context response %s: %v", contextResponse.Body.String(), err)
	}
	preAuthenticationCookies := contextResponse.Result().Cookies()

	postSignIn := func(path string, source string) *httptest.ResponseRecorder {
		body := `{"email":"owner@example.test","password":"synthetic","turnstile_token":"fresh-proof"}`
		if strings.HasSuffix(path, "/unit/sign-in") {
			body = `{"username":"PROP001-DEP101","password":"synthetic","turnstile_token":"fresh-proof"}`
		}
		req := newAuthenticationRequest(http.MethodPost, path, body)
		req.Header.Set("X-CSRF-Token", contextBody.CSRF)
		req.RemoteAddr = source + ":41000"
		for _, cookie := range preAuthenticationCookies {
			req.AddCookie(cookie)
		}
		w := httptest.NewRecorder()
		h.ServeHTTP(w, req)
		return w
	}
	for i := 0; i < 60; i++ {
		path := "/api/v1/auth/admin/sign-in"
		if i%2 == 1 {
			path = "/api/v1/auth/unit/sign-in"
		}
		wantStatus := http.StatusAccepted
		if path == "/api/v1/auth/unit/sign-in" {
			wantStatus = http.StatusOK
		}
		if w := postSignIn(path, "192.0.2.44"); w.Code != wantStatus {
			t.Fatalf("source submission %d status=%d body=%s", i+1, w.Code, w.Body.String())
		}
	}
	if w := postSignIn("/api/v1/auth/unit/sign-in", "192.0.2.44"); w.Code != http.StatusTooManyRequests ||
		w.Header().Get("Retry-After") != "60" || strings.TrimSpace(w.Body.String()) != `{"code":"try_later"}` {
		t.Fatalf("source submission 61 status=%d Retry-After=%q body=%s", w.Code, w.Header().Get("Retry-After"), w.Body.String())
	}
	if w := postSignIn("/api/v1/auth/unit/sign-in", "192.0.2.45"); w.Code != http.StatusOK {
		t.Fatalf("peer source was blocked status=%d body=%s", w.Code, w.Body.String())
	}
	if w := postSignIn("/api/v1/auth/unit/sign-in", "192.0.2.44"); w.Code != http.StatusOK {
		t.Fatalf("source was blocked at the scripted release time status=%d body=%s", w.Code, w.Body.String())
	}
	if svc.calls != 63 {
		t.Fatalf("service calls=%d, want 63 scripted source outcomes", svc.calls)
	}
}
