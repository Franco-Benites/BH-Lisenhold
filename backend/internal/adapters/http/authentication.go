package http

import (
	"context"
	"net/http"
	"time"

	"github.com/Franco-Benites/BH-Lisenhold/backend/internal/identity/application"
	"github.com/Franco-Benites/BH-Lisenhold/backend/internal/identity/domain"
)

type Authenticator interface {
	StartAdministrator(context.Context, application.SignInRequest) (application.AdministratorChallenge, error)
	CompleteAdministrator(context.Context, application.FactorSubmission) (application.BrowserSession, error)
	SignInUnit(context.Context, application.UnitSignInRequest) (application.BrowserSession, error)
}

type authenticationHandler struct {
	auth  Authenticator
	guard *SessionGuard
}

func NewAuthenticationHandler(auth Authenticator, guard *SessionGuard) http.Handler {
	h := &authenticationHandler{auth: auth, guard: guard}
	mux := http.NewServeMux()
	mux.HandleFunc("GET /api/v1/auth/context", h.context)
	mux.HandleFunc("POST /api/v1/auth/admin/sign-in", h.adminSignIn)
	mux.HandleFunc("POST /api/v1/auth/admin/factor", h.adminFactor)
	mux.HandleFunc("POST /api/v1/auth/unit/sign-in", h.unitSignIn)
	mux.HandleFunc("GET /api/v1/auth/session", h.session)
	mux.HandleFunc("POST /api/v1/auth/sign-out", h.signOut)
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Cache-Control", "no-store")
		mux.ServeHTTP(w, r)
	})
}

type adminPasswordForm struct {
	Email     string `json:"email"`
	Password  string `json:"password"`
	Turnstile string `json:"turnstile_token,omitempty"`
}
type unitPasswordForm struct {
	Username  string `json:"username"`
	Password  string `json:"password"`
	Turnstile string `json:"turnstile_token,omitempty"`
}
type factorForm struct {
	Attempt identityID `json:"attempt_id"`
	Method  string     `json:"method,omitempty"`
	Code    string     `json:"code,omitempty"`
}

func (h *authenticationHandler) context(w http.ResponseWriter, r *http.Request) {
	if r.URL.RawQuery != "" {
		WriteIdentityFailure(w, application.ErrInvalidSignIn)
		return
	}
	csrf, err := h.guard.PreAuthenticationContext(w, r)
	if err != nil {
		WriteIdentityFailure(w, err)
		return
	}
	WriteIdentityJSON(w, http.StatusOK, struct {
		CSRF string `json:"csrf_token"`
	}{csrf})
}

func (h *authenticationHandler) preAuth(w http.ResponseWriter, r *http.Request) (PreAuthenticationProof, bool) {
	proof, err := h.guard.PreAuthentication(r)
	if err != nil {
		WriteIdentityFailure(w, err)
		return PreAuthenticationProof{}, false
	}
	if r.URL.RawQuery != "" {
		WriteIdentityFailure(w, application.ErrInvalidSignIn)
		return PreAuthenticationProof{}, false
	}
	return proof, true
}

func (h *authenticationHandler) adminSignIn(w http.ResponseWriter, r *http.Request) {
	proof, ok := h.preAuth(w, r)
	if !ok {
		return
	}
	form, err := ReadIdentityJSON[adminPasswordForm](r)
	if err != nil {
		WriteIdentityFailure(w, err)
		return
	}
	source, err := h.guard.Source(r)
	if err != nil {
		WriteIdentityFailure(w, err)
		return
	}
	password := []byte(form.Password)
	defer clear(password)
	challenge, err := h.auth.StartAdministrator(r.Context(), application.SignInRequest{
		Identifier: form.Email, Password: password, WidgetToken: form.Turnstile, ContextBinding: proof.Binding(), Source: source,
	})
	if err != nil {
		WriteIdentityFailure(w, err)
		return
	}
	h.guard.RefreshPreAuthentication(w, proof)
	WriteIdentityJSON(w, http.StatusAccepted, struct {
		Attempt domain.AttemptID `json:"attempt_id"`
		Expires time.Time        `json:"expires_at"`
		Next    string           `json:"next"`
	}{challenge.AttemptID, challenge.ExpiresAt, "second_factor"})
}

func (h *authenticationHandler) adminFactor(w http.ResponseWriter, r *http.Request) {
	proof, ok := h.preAuth(w, r)
	if !ok {
		return
	}
	form, err := ReadIdentityJSON[factorForm](r)
	if err != nil {
		WriteIdentityFailure(w, err)
		return
	}
	source, err := h.guard.Source(r)
	if err != nil {
		WriteIdentityFailure(w, err)
		return
	}
	session, err := h.auth.CompleteAdministrator(r.Context(), application.FactorSubmission{
		AttemptID: domain.AttemptID(form.Attempt), ContextBinding: proof.Binding(), Method: form.Method, Code: form.Code, Source: source,
	})
	if err != nil {
		WriteIdentityFailure(w, err)
		return
	}
	writeBrowserSession(w, session)
}

func (h *authenticationHandler) unitSignIn(w http.ResponseWriter, r *http.Request) {
	proof, ok := h.preAuth(w, r)
	if !ok {
		return
	}
	form, err := ReadIdentityJSON[unitPasswordForm](r)
	if err != nil {
		WriteIdentityFailure(w, err)
		return
	}
	source, err := h.guard.Source(r)
	if err != nil {
		WriteIdentityFailure(w, err)
		return
	}
	password := []byte(form.Password)
	defer clear(password)
	session, err := h.auth.SignInUnit(r.Context(), application.UnitSignInRequest{
		SignInRequest: application.SignInRequest{Identifier: form.Username, Password: password, WidgetToken: form.Turnstile,
			ContextBinding: proof.Binding(), Source: source},
		ClientHandle: IdentityCookie(r, ClientCookie), DeviceLabel: "Browser",
	})
	if err != nil {
		WriteIdentityFailure(w, err)
		return
	}
	writeBrowserSession(w, session)
}

type sessionResponse struct {
	Role          string     `json:"role"`
	CSRF          string     `json:"csrf_token"`
	IdleExpiresAt *time.Time `json:"idle_expires_at,omitempty"`
	ServerTime    *time.Time `json:"server_time,omitempty"`
	Username      string     `json:"username,omitempty"`
	Greeting      string     `json:"greeting,omitempty"`
}

func responseFor(role domain.Role, csrf string, idle *time.Time, server time.Time, unit application.UnitIdentityView) sessionResponse {
	if role == domain.RoleAdministrator {
		return sessionResponse{Role: "administrator", CSRF: csrf, IdleExpiresAt: idle, ServerTime: &server}
	}
	return sessionResponse{Role: "unit", CSRF: csrf, Username: unit.Username, Greeting: unit.Greeting}
}

func writeBrowserSession(w http.ResponseWriter, session application.BrowserSession) {
	age := time.Duration(0)
	if session.Role == domain.RoleUnit {
		age = UnitCookieAge
	}
	SetIdentityCookie(w, SessionCookie, session.Token, age)
	if session.ClientHandle != "" {
		SetIdentityCookie(w, ClientCookie, session.ClientHandle, UnitCookieAge)
	}
	if session.ReplacementProof != "" {
		SetIdentityCookie(w, ReplacementProofCookie, session.ReplacementProof, 5*time.Minute)
	}
	ClearPreAuthentication(w)
	WriteIdentityJSON(w, http.StatusOK, responseFor(session.Role, session.CSRF, session.IdleExpiresAt, session.ServerTime, session.Unit))
}

func (h *authenticationHandler) session(w http.ResponseWriter, r *http.Request) {
	view, token, err := h.guard.Private(r, "", false)
	if err != nil {
		WriteIdentityFailure(w, err)
		return
	}
	if r.URL.RawQuery != "" {
		WriteIdentityFailure(w, application.ErrInvalidSignIn)
		return
	}
	h.guard.RenewUnitCookies(w, r, view, token)
	WriteIdentityJSON(w, http.StatusOK, responseFor(view.Role, view.CSRF, view.IdleExpiresAt, view.ServerTime, view.Unit))
}

func (h *authenticationHandler) signOut(w http.ResponseWriter, r *http.Request) {
	_, token, err := h.guard.Private(r, "", true)
	if err != nil {
		WriteIdentityFailure(w, err)
		return
	}
	if r.URL.RawQuery != "" {
		WriteIdentityFailure(w, application.ErrInvalidSignIn)
		return
	}
	if _, err := ReadIdentityJSON[struct{}](r); err != nil {
		WriteIdentityFailure(w, err)
		return
	}
	if err := h.guard.Sessions().SignOut(r.Context(), token); err != nil {
		WriteIdentityFailure(w, err)
		return
	}
	for _, name := range []string{SessionCookie, ReplacementProofCookie, EnrollmentCookie, SetupCookie} {
		SetIdentityCookie(w, name, "", -1)
	}
	ClearPreAuthentication(w)
	WriteIdentityJSON(w, http.StatusNoContent, nil)
}
