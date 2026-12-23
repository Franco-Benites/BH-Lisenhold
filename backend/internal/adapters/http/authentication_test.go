package http_test

import (
	"context"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"net/netip"
	"strings"
	"testing"
	"time"

	identityhttp "github.com/Franco-Benites/BH-Lisenhold/backend/internal/adapters/http"
	"github.com/Franco-Benites/BH-Lisenhold/backend/internal/adapters/http/admin"
	"github.com/Franco-Benites/BH-Lisenhold/backend/internal/adapters/http/unit"
	"github.com/Franco-Benites/BH-Lisenhold/backend/internal/identity/application"
	"github.com/Franco-Benites/BH-Lisenhold/backend/internal/identity/domain"
)

const origin = "https://leases.example.invalid"
const testID = "01234567-89ab-4cde-8fab-0123456789ab"

type sessions struct {
	views      map[string]application.CurrentSession
	activities int
}

func (s *sessions) Current(_ context.Context, token string) (application.CurrentSession, error) {
	view, ok := s.views[token]
	if !ok {
		return application.CurrentSession{}, application.ErrSessionRequired
	}
	return view, nil
}
func (s *sessions) RecordAdministratorAction(ctx context.Context, token string) (application.CurrentSession, error) {
	view, err := s.Current(ctx, token)
	if err != nil {
		return view, err
	}
	if view.Role != domain.RoleAdministrator {
		return application.CurrentSession{}, application.ErrForbidden
	}
	s.activities++
	return view, nil
}
func (s *sessions) SignOut(ctx context.Context, token string) error {
	if _, err := s.Current(ctx, token); err != nil {
		return err
	}
	delete(s.views, token)
	return nil
}

type auth struct {
	calls           int
	err             error
	onStart         func()
	last            application.SignInRequest
	factor          application.FactorSubmission
	owner, occupant application.BrowserSession
}

func (a *auth) StartAdministrator(_ context.Context, req application.SignInRequest) (application.AdministratorChallenge, error) {
	a.calls++
	a.last = req
	if a.onStart != nil {
		a.onStart()
	}
	return application.AdministratorChallenge{AttemptID: testID, ExpiresAt: time.Unix(2000, 0).UTC()}, a.err
}
func (a *auth) CompleteAdministrator(_ context.Context, req application.FactorSubmission) (application.BrowserSession, error) {
	a.calls++
	a.factor = req
	return a.owner, a.err
}
func (a *auth) SignInUnit(_ context.Context, req application.UnitSignInRequest) (application.BrowserSession, error) {
	a.calls++
	a.last = req.SignInRequest
	return a.occupant, a.err
}

type factors struct {
	calls                      int
	pending                    bool
	setupProof, proof, context string
	err                        error
	onInitial                  func()
}

type initial struct{ *factors }

func (f initial) Begin(_ context.Context, proof string) (application.SetupView, error) {
	f.calls++
	f.setupProof = proof
	if f.onInitial != nil {
		f.onInitial()
	}
	if f.err != nil {
		return application.SetupView{}, f.err
	}
	f.pending = true
	return application.SetupView{ID: testID, Expires: time.Unix(2000, 0).UTC(), QR: []byte("image"), Context: "sealed-setup"}, nil
}
func (f initial) Confirm(_ context.Context, proof string, id domain.EnrollmentID, code string, _ netip.Addr) ([]string, error) {
	f.calls++
	if f.err != nil {
		return nil, f.err
	}
	if proof != "sealed-setup" || string(id) != testID || code != "123456" {
		return nil, application.ErrInvalidOwnerSetup
	}
	if !f.pending {
		return nil, application.ErrStaleReplacement
	}
	f.pending = false
	return []string{"one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten"}, nil
}

type replacement struct{ *factors }

func (f replacement) Status(_ context.Context, _ []byte) (application.FactorStatus, error) {
	f.calls++
	return application.FactorStatus{Generation: 2, RemainingCodes: 9}, f.err
}
func (f replacement) Begin(_ context.Context, digest []byte, proof string) (application.SetupView, error) {
	f.calls++
	f.proof = proof
	if len(digest) != 32 || f.err != nil {
		return application.SetupView{}, application.ErrInvalidReplacement
	}
	f.pending = true
	return application.SetupView{ID: testID, Expires: time.Unix(2000, 0).UTC(), QR: []byte("image"), Context: "bound-context"}, nil
}
func (f replacement) Confirm(_ context.Context, digest []byte, proof string, id domain.EnrollmentID, code string, _ netip.Addr) (application.FactorIssuance, error) {
	f.calls++
	if len(digest) != 32 || proof != "bound-context" || string(id) != testID || code != "123456" {
		return application.FactorIssuance{}, application.ErrInvalidReplacement
	}
	if !f.pending {
		return application.FactorIssuance{}, application.ErrStaleReplacement
	}
	f.pending = false
	return application.FactorIssuance{Generation: 3, RecoveryCodes: []string{"a", "b", "c", "d", "e", "f", "g", "h", "i", "j"}}, f.err
}
func (f replacement) Cancel(_ context.Context, _ []byte, proof string, id domain.EnrollmentID) error {
	f.calls++
	if !f.pending || proof != "bound-context" || string(id) != testID {
		return application.ErrStaleReplacement
	}
	f.pending = false
	return f.err
}

type fixture struct {
	t                     *testing.T
	now                   time.Time
	sessions              *sessions
	auth                  *auth
	factors               *factors
	guard                 *identityhttp.SessionGuard
	handler               http.Handler
	cookies               map[string]*http.Cookie
	csrf                  string
	ownerToken, unitToken string
}

func newFixture(t *testing.T) *fixture {
	t.Helper()
	f := &fixture{t: t, now: time.Unix(1000, 0).UTC(), sessions: &sessions{views: map[string]application.CurrentSession{}},
		auth: &auth{}, factors: &factors{}, cookies: map[string]*http.Cookie{}}
	makeSession := func(role domain.Role) (string, application.BrowserSession) {
		token, _, err := application.NewOpaqueToken(application.CryptoRandom, "session")
		if err != nil {
			t.Fatal(err)
		}
		csrf, _, err := application.SessionCSRF(token)
		if err != nil {
			t.Fatal(err)
		}
		deadline := f.now.Add(15 * time.Minute)
		view := application.CurrentSession{Role: role, CSRF: csrf, ServerTime: f.now, IdleExpiresAt: &deadline}
		browser := application.BrowserSession{Role: role, Token: token, CSRF: csrf, ServerTime: f.now, IdleExpiresAt: &deadline}
		if role == domain.RoleUnit {
			view.Unit = application.UnitIdentityView{Username: "PROP001-DEP04", Greeting: "Sample"}
			browser.Unit = view.Unit
			browser.ClientHandle, _, err = application.NewOpaqueToken(application.CryptoRandom, "client")
			if err != nil {
				t.Fatal(err)
			}
		} else {
			browser.ReplacementProof, _, err = application.NewOpaqueToken(application.CryptoRandom, "replacement")
			if err != nil {
				t.Fatal(err)
			}
		}
		f.sessions.views[token] = view
		return token, browser
	}
	f.ownerToken, f.auth.owner = makeSession(domain.RoleAdministrator)
	f.unitToken, f.auth.occupant = makeSession(domain.RoleUnit)
	var err error
	f.guard, err = identityhttp.NewSessionGuard(identityhttp.GuardConfig{Origin: origin, CSRFKey: []byte(strings.Repeat("k", 32)),
		Clock: func() time.Time { return f.now }, Random: application.CryptoRandom}, f.sessions)
	if err != nil {
		t.Fatal(err)
	}
	mux := http.NewServeMux()
	mux.Handle("/api/v1/auth/", identityhttp.NewAuthenticationHandler(f.auth, f.guard))
	factorHandler := admin.NewFactorHandler(f.guard, initial{f.factors}, replacement{f.factors})
	mux.Handle("/api/v1/auth/setup/", factorHandler)
	mux.Handle("/api/v1/admin/authenticator", factorHandler)
	mux.Handle("/api/v1/admin/authenticator/", factorHandler)
	mux.Handle("/api/v1/admin/session/activity", admin.NewActivityHandler(f.guard))
	mux.Handle("/api/v1/unit/me", unit.NewMeHandler(f.guard))
	f.handler = mux
	return f
}
func (f *fixture) request(method, path, body string, customize func(*http.Request)) *httptest.ResponseRecorder {
	f.t.Helper()
	r := httptest.NewRequest(method, origin+path, strings.NewReader(body))
	if body != "" {
		r.Header.Set("Content-Type", "application/json")
	}
	if method != http.MethodGet {
		r.Header.Set("Origin", origin)
		r.Header.Set("X-CSRF-Token", f.csrf)
	}
	for _, c := range f.cookies {
		r.AddCookie(c)
	}
	if customize != nil {
		customize(r)
	}
	w := httptest.NewRecorder()
	f.handler.ServeHTTP(w, r)
	for _, c := range w.Result().Cookies() {
		if c.MaxAge < 0 {
			delete(f.cookies, c.Name)
		} else {
			f.cookies[c.Name] = c
		}
	}
	return w
}
func (f *fixture) preauth() {
	f.t.Helper()
	w := f.request("GET", "/api/v1/auth/context", "", nil)
	var body struct {
		CSRF string `json:"csrf_token"`
	}
	if w.Code != 200 || json.Unmarshal(w.Body.Bytes(), &body) != nil || body.CSRF == "" {
		f.t.Fatalf("context: %d %s", w.Code, w.Body.String())
	}
	f.csrf = body.CSRF
}
func (f *fixture) use(token string) {
	f.t.Helper()
	f.cookies[identityhttp.SessionCookie] = &http.Cookie{Name: identityhttp.SessionCookie, Value: token}
	f.csrf = f.sessions.views[token].CSRF
}
func expect(t *testing.T, w *httptest.ResponseRecorder, status int, contains string) {
	t.Helper()
	if w.Code != status || !strings.Contains(w.Body.String(), contains) || w.Header().Get("Cache-Control") != "no-store" {
		t.Fatalf("got %d %s, cache %s", w.Code, w.Body.String(), w.Header().Get("Cache-Control"))
	}
}
func TestPreAuthenticationAndRequestProtection(t *testing.T) {
	f := newFixture(t)
	for _, path := range []string{"/api/v1/auth/admin/sign-in", "/api/v1/auth/unit/sign-in", "/api/v1/auth/admin/factor"} {
		expect(t, f.request("POST", path, "{}", nil), 403, "invalid_csrf")
	}
	f.preauth()
	if f.cookies[identityhttp.SessionCookie] != nil {
		t.Fatal("anonymous context issued a session")
	}
	c := f.cookies["__Host-preauth"]
	if c == nil || !c.Secure || !c.HttpOnly || c.Path != "/" || c.Domain != "" || c.SameSite != http.SameSiteLaxMode {
		t.Fatal("pre-authentication cookie is not protected")
	}
	for _, change := range []func(*http.Request){
		func(r *http.Request) { r.Header.Set("Origin", origin+".attacker.invalid") },
		func(r *http.Request) { r.Header.Add("Origin", origin) },
		func(r *http.Request) { r.Header.Set("X-CSRF-Token", "wrong") },
		func(r *http.Request) { r.Header.Add("X-CSRF-Token", f.csrf) },
	} {
		expect(t, f.request("POST", "/api/v1/auth/admin/sign-in", `{"email":"a@example.invalid","password":"secret","turnstile_token":"widget"}`, change), 403, "invalid_csrf")
	}
	for _, body := range []string{
		`{"email":"a","password":"b","unexpected":"x"}`,
		`{"email":"a","email":"b","password":"c"}`,
		`{"Email":"a","password":"b"}`,
		`{"email":null,"password":"b"}`,
	} {
		expect(t, f.request("POST", "/api/v1/auth/admin/sign-in", body, nil), 400, "invalid_request")
	}
	if f.auth.calls != 0 {
		t.Fatal("invalid requests reached authentication")
	}
	expect(t, f.request("POST", "/api/v1/auth/admin/sign-in?role=owner", `{"email":"a","password":"b"}`, nil), 400, "invalid_request")
	expect(t, f.request("GET", "/api/v1/auth/session?unit_id=other", "", nil), 401, "session_required")
	f.use(f.ownerToken)
	expect(t, f.request("GET", "/api/v1/auth/session?unit_id=other", "", nil), 400, "invalid_request")
	delete(f.cookies, identityhttp.SessionCookie)
	f.now = f.now.Add(5 * time.Minute)
	f.preauth()
	f.now = f.now.Add(5 * time.Minute)
	expect(t, f.request("POST", "/api/v1/auth/admin/sign-in", `{"email":"a","password":"b"}`, nil), 403, "invalid_csrf")
}
func TestSignInAndSessionLifecycle(t *testing.T) {
	f := newFixture(t)
	f.preauth()
	pre := f.csrf
	w := f.request("POST", "/api/v1/auth/admin/sign-in", `{"email":"a@example.invalid","password":"secret","turnstile_token":"widget"}`, nil)
	expect(t, w, 202, "second_factor")
	if f.cookies[identityhttp.SessionCookie] != nil || f.auth.last.Identifier != "a@example.invalid" || len(f.auth.last.ContextBinding) != 32 {
		t.Fatal("password step must only create a bound challenge")
	}
	f.preauth()
	if f.csrf != pre {
		t.Fatal("challenge refresh changed the browser binding")
	}
	f.auth.err = application.ErrFactorRejected
	expect(t, f.request("POST", "/api/v1/auth/admin/factor", `{"attempt_id":"`+testID+`","method":"totp","code":"000000"}`, nil), 401, "invalid_factor")
	if f.cookies[identityhttp.SessionCookie] != nil {
		t.Fatal("rejected factor issued a session")
	}
	f.auth.err = nil
	expect(t, f.request("POST", "/api/v1/auth/admin/sign-in", `{"email":"a@example.invalid","password":"secret","turnstile_token":"fresh"}`, nil), 202, "second_factor")
	w = f.request("POST", "/api/v1/auth/admin/factor", `{"attempt_id":"`+testID+`","method":"recovery","code":"proof"}`, nil)
	expect(t, w, 200, "administrator")
	if f.cookies[identityhttp.SessionCookie] == nil || f.cookies[identityhttp.ReplacementProofCookie] == nil ||
		strings.Contains(w.Body.String(), f.ownerToken) {
		t.Fatal("incorrect owner session exposure")
	}
	f.use(f.ownerToken)
	expect(t, f.request("GET", "/api/v1/auth/session", "", nil), 200, "administrator")
	if f.sessions.activities != 0 {
		t.Fatal("session read extended activity")
	}
	expect(t, f.request("POST", "/api/v1/auth/sign-out", "{}", func(r *http.Request) { r.Header.Set("X-CSRF-Token", pre) }), 403, "invalid_csrf")
	expect(t, f.request("POST", "/api/v1/auth/sign-out", "{}", nil), 204, "")
	if _, ok := f.sessions.views[f.ownerToken]; ok {
		t.Fatal("signed-out token remains valid")
	}
	expect(t, f.request("GET", "/api/v1/auth/session", "", nil), 401, "session_required")
}
func TestUnitSessionAndFailureMapping(t *testing.T) {
	f := newFixture(t)
	f.preauth()
	form := `{"username":"PROP001-DEP04","password":"secret","turnstile_token":"widget"}`
	for _, tc := range []struct {
		err    error
		status int
		code   string
	}{
		{application.ErrInvalidCredentials, 401, "invalid_credentials"},
		{application.ErrVerificationFailed, 403, "verification_failed"},
		{application.ErrVerificationUnavailable, 503, "verification_unavailable"},
		{application.ErrIdentityUnavailable, 503, "identity_unavailable"},
		{application.ErrUnitVacant, 403, "unit_vacant"},
		{&application.SignInLimitError{RetryAfter: 1500 * time.Millisecond}, 429, "try_later"},
	} {
		f.auth.err = tc.err
		w := f.request("POST", "/api/v1/auth/unit/sign-in", form, nil)
		expect(t, w, tc.status, tc.code)
		if f.cookies[identityhttp.SessionCookie] != nil || strings.Contains(w.Body.String(), "secret") {
			t.Fatal("failure exposed private data")
		}
		if tc.status == 429 && w.Header().Get("Retry-After") != "2" {
			t.Fatal("retry delay not rounded up")
		}
	}
	f.auth.err = nil
	w := f.request("POST", "/api/v1/auth/unit/sign-in", form, nil)
	expect(t, w, 200, "PROP001-DEP04")
	for _, name := range []string{identityhttp.SessionCookie, identityhttp.ClientCookie} {
		c := f.cookies[name]
		if c == nil || !c.Secure || !c.HttpOnly || c.Domain != "" || c.Path != "/" || c.SameSite != http.SameSiteLaxMode ||
			c.MaxAge != int(identityhttp.UnitCookieAge/time.Second) {
			t.Fatalf("invalid %s cookie", name)
		}
	}
	f.use(f.unitToken)
	w = f.request("GET", "/api/v1/unit/me", "", nil)
	expect(t, w, 200, "Sample")
	if strings.Contains(w.Body.String(), "csrf") || strings.Contains(w.Body.String(), "role") {
		t.Fatal("unit view leaked session fields")
	}
	if w.Result().Cookies()[0].MaxAge != int(identityhttp.UnitCookieAge/time.Second) {
		t.Fatal("unit cookie was not renewed")
	}
	expect(t, f.request("GET", "/api/v1/unit/me?unit_id=other", "", nil), 400, "invalid_request")
	expect(t, f.request("GET", "/api/v1/admin/authenticator", "", nil), 403, "forbidden")
	expect(t, f.request("POST", "/api/v1/admin/session/activity", "{}", func(r *http.Request) { r.Header.Del("X-CSRF-Token") }), 403, "forbidden")
}
func TestFactorAndActivityContracts(t *testing.T) {
	f := newFixture(t)
	for _, path := range []string{"/api/v1/admin/authenticator/enrollments", "/api/v1/admin/session/activity"} {
		expect(t, f.request("POST", path, "{}", nil), 401, "session_required")
	}
	f.preauth()
	expect(t, f.request("POST", "/api/v1/auth/setup/enrollments", "{}", nil), 403, "forbidden")
	w := f.request("POST", "/api/v1/auth/setup/enrollments", "{}", func(r *http.Request) { r.Header.Set("Authorization", "Setup local-proof") })
	expect(t, w, 201, "data:image/png;base64,")
	if f.factors.setupProof != "local-proof" || strings.Contains(w.Body.String(), "sealed-setup") {
		t.Fatal("setup context leaked")
	}
	old := *f.cookies[identityhttp.SetupCookie]
	oldPre := *f.cookies["__Host-preauth"]
	oldCSRF := f.csrf
	w = f.request("POST", "/api/v1/auth/setup/enrollments/"+testID+"/confirm", `{"code":"123456"}`, nil)
	expect(t, w, 201, "recovery_codes")
	if f.cookies[identityhttp.SetupCookie] != nil {
		t.Fatal("setup context was not cleared")
	}
	f.preauth()
	f.cookies[identityhttp.SetupCookie] = &old
	calls := f.factors.calls
	expect(t, f.request("POST", "/api/v1/auth/setup/enrollments/"+testID+"/confirm", `{"code":"123456"}`, nil), 403, "forbidden")
	if f.factors.calls != calls {
		t.Fatal("setup context accepted a different browser binding")
	}
	f.cookies["__Host-preauth"] = &oldPre
	f.csrf = oldCSRF
	expect(t, f.request("POST", "/api/v1/auth/setup/enrollments/"+testID+"/confirm", `{"code":"123456"}`, nil), 409, "stale_enrollment")
	f.use(f.ownerToken)
	w = f.request("GET", "/api/v1/admin/authenticator", "", nil)
	expect(t, w, 200, "remaining_codes")
	if strings.Contains(w.Body.String(), "recovery_codes") || strings.Contains(w.Body.String(), "qr") {
		t.Fatal("status disclosed secrets")
	}
	f.cookies[identityhttp.ReplacementProofCookie] = &http.Cookie{Name: identityhttp.ReplacementProofCookie, Value: "fresh-proof"}
	w = f.request("POST", "/api/v1/admin/authenticator/enrollments", "{}", nil)
	expect(t, w, 201, "qr_image")
	if f.factors.proof != "fresh-proof" || f.cookies[identityhttp.ReplacementProofCookie] != nil {
		t.Fatal("replacement proof not consumed")
	}
	w = f.request("POST", "/api/v1/admin/authenticator/enrollments/"+testID+"/confirm", `{"code":"123456"}`, nil)
	expect(t, w, 200, "recovery_codes")
	if f.cookies[identityhttp.EnrollmentCookie] == nil {
		t.Fatal("protected replay binding was cleared")
	}
	expect(t, f.request("POST", "/api/v1/admin/authenticator/enrollments/"+testID+"/confirm", `{"code":"123456"}`, nil), 409, "stale_enrollment")
	f.factors.pending = true
	f.cookies[identityhttp.EnrollmentCookie] = &http.Cookie{Name: identityhttp.EnrollmentCookie, Value: "bound-context"}
	expect(t, f.request("DELETE", "/api/v1/admin/authenticator/enrollments/"+testID, "", nil), 204, "")
	expect(t, f.request("POST", "/api/v1/admin/session/activity", "{}", nil), 200, "idle_expires_at")
	if f.sessions.activities != 1 {
		t.Fatal("activity was not recorded exactly once")
	}
}

func TestAdmittedPreAuthenticationSurvivesSlowStep(t *testing.T) {
	for _, setup := range []bool{false, true} {
		f := newFixture(t)
		f.preauth()
		csrf := f.csrf
		advance := func() { f.now = f.now.Add(5*time.Minute + time.Second) }
		if setup {
			f.factors.onInitial = advance
			expect(t, f.request("POST", "/api/v1/auth/setup/enrollments", "{}", func(r *http.Request) { r.Header.Set("Authorization", "Setup local-proof") }), 201, "enrollment_id")
			expect(t, f.request("POST", "/api/v1/auth/setup/enrollments/"+testID+"/confirm", `{"code":"123456"}`, nil), 201, "recovery_codes")
		} else {
			f.auth.onStart = advance
			expect(t, f.request("POST", "/api/v1/auth/admin/sign-in", `{"email":"a","password":"b","turnstile_token":"c"}`, nil), 202, "second_factor")
			expect(t, f.request("POST", "/api/v1/auth/admin/factor", `{"attempt_id":"`+testID+`","method":"totp","code":"123456"}`, nil), 200, "administrator")
		}
		if f.csrf != csrf {
			t.Fatal("renewal changed the admitted browser binding")
		}
	}
}
