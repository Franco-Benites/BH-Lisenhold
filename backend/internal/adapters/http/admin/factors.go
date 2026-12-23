package admin

import (
	"context"
	"encoding/base64"
	"io"
	"net/http"
	"net/netip"
	"regexp"
	"strings"
	"time"

	identityhttp "github.com/Franco-Benites/BH-Lisenhold/backend/internal/adapters/http"
	"github.com/Franco-Benites/BH-Lisenhold/backend/internal/identity/application"
	"github.com/Franco-Benites/BH-Lisenhold/backend/internal/identity/domain"
)

type InitialSetup interface {
	Begin(context.Context, string) (application.SetupView, error)
	Confirm(context.Context, string, domain.EnrollmentID, string, netip.Addr) ([]string, error)
}

type Replacement interface {
	Status(context.Context, []byte) (application.FactorStatus, error)
	Begin(context.Context, []byte, string) (application.SetupView, error)
	Confirm(context.Context, []byte, string, domain.EnrollmentID, string, netip.Addr) (application.FactorIssuance, error)
	Cancel(context.Context, []byte, string, domain.EnrollmentID) error
}

type factorHandler struct {
	guard   *identityhttp.SessionGuard
	setup   InitialSetup
	replace Replacement
}

func NewFactorHandler(guard *identityhttp.SessionGuard, setup InitialSetup, replace Replacement) http.Handler {
	h := &factorHandler{guard: guard, setup: setup, replace: replace}
	mux := http.NewServeMux()
	mux.HandleFunc("POST /api/v1/auth/setup/enrollments", h.beginInitial)
	mux.HandleFunc("POST /api/v1/auth/setup/enrollments/{id}/confirm", h.confirmInitial)
	mux.HandleFunc("GET /api/v1/admin/authenticator", h.status)
	mux.HandleFunc("POST /api/v1/admin/authenticator/enrollments", h.beginReplacement)
	mux.HandleFunc("POST /api/v1/admin/authenticator/enrollments/{id}/confirm", h.confirmReplacement)
	mux.HandleFunc("DELETE /api/v1/admin/authenticator/enrollments/{id}", h.cancelReplacement)
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Cache-Control", "no-store")
		mux.ServeHTTP(w, r)
	})
}

var enrollmentID = regexp.MustCompile("^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$")

func readID(w http.ResponseWriter, r *http.Request) (domain.EnrollmentID, bool) {
	id := r.PathValue("id")
	if !enrollmentID.MatchString(id) || r.URL.RawQuery != "" {
		identityhttp.WriteIdentityFailure(w, application.ErrInvalidSignIn)
		return "", false
	}
	return domain.EnrollmentID(id), true
}

func pending(w http.ResponseWriter, status int, view application.SetupView, cookie string) {
	identityhttp.SetIdentityCookie(w, cookie, view.Context, domain.EnrollmentWindow)
	identityhttp.WriteIdentityJSON(w, status, struct {
		ID      domain.EnrollmentID `json:"enrollment_id"`
		Expires time.Time           `json:"expires_at"`
		QR      string              `json:"qr_image"`
	}{view.ID, view.Expires, "data:image/png;base64," + base64.StdEncoding.EncodeToString(view.QR)})
}

func issuance(w http.ResponseWriter, status int, generation int64, codes []string) {
	identityhttp.WriteIdentityJSON(w, status, struct {
		Generation int64    `json:"generation"`
		Codes      []string `json:"recovery_codes"`
	}{generation, codes})
}

func (h *factorHandler) beginInitial(w http.ResponseWriter, r *http.Request) {
	proofContext, err := h.guard.PreAuthentication(r)
	if err != nil {
		identityhttp.WriteIdentityFailure(w, err)
		return
	}
	if _, err := identityhttp.ReadIdentityJSON[struct{}](r); err != nil || r.URL.RawQuery != "" {
		identityhttp.WriteIdentityFailure(w, application.ErrInvalidSignIn)
		return
	}
	values := r.Header.Values("Authorization")
	var proof string
	if len(values) == 1 && strings.HasPrefix(values[0], "Setup ") {
		proof = strings.TrimPrefix(values[0], "Setup ")
	}
	if proof == "" || len(proof) > 16384 || strings.ContainsAny(proof, " \t\r\n") {
		identityhttp.WriteIdentityFailure(w, application.ErrInvalidOwnerSetup)
		return
	}
	view, err := h.setup.Begin(r.Context(), proof)
	if err != nil {
		identityhttp.WriteIdentityFailure(w, err)
		return
	}
	view.Context, err = h.guard.BindSetupContext(proofContext, view.Context)
	if err != nil {
		identityhttp.WriteIdentityFailure(w, err)
		return
	}
	h.guard.RefreshPreAuthentication(w, proofContext)
	pending(w, http.StatusCreated, view, identityhttp.SetupCookie)
}

func (h *factorHandler) confirmInitial(w http.ResponseWriter, r *http.Request) {
	proof, err := h.guard.PreAuthentication(r)
	if err != nil {
		identityhttp.WriteIdentityFailure(w, err)
		return
	}
	id, ok := readID(w, r)
	if !ok {
		return
	}
	setupContext, err := h.guard.OpenSetupContext(proof, identityhttp.IdentityCookie(r, identityhttp.SetupCookie))
	if err != nil {
		identityhttp.WriteIdentityFailure(w, err)
		return
	}
	form, err := identityhttp.ReadIdentityJSON[struct {
		Code string `json:"code"`
	}](r)
	if err != nil {
		identityhttp.WriteIdentityFailure(w, err)
		return
	}
	source, err := h.guard.Source(r)
	if err != nil {
		identityhttp.WriteIdentityFailure(w, err)
		return
	}
	codes, err := h.setup.Confirm(r.Context(), setupContext, id, form.Code, source)
	if err != nil {
		identityhttp.WriteIdentityFailure(w, err)
		return
	}
	identityhttp.SetIdentityCookie(w, identityhttp.SetupCookie, "", -1)
	identityhttp.ClearPreAuthentication(w)
	issuance(w, http.StatusCreated, 1, codes)
}

func (h *factorHandler) owner(w http.ResponseWriter, r *http.Request, write bool) ([]byte, bool) {
	_, token, err := h.guard.Private(r, domain.RoleAdministrator, write)
	if err != nil {
		identityhttp.WriteIdentityFailure(w, err)
		return nil, false
	}
	if r.URL.RawQuery != "" {
		identityhttp.WriteIdentityFailure(w, application.ErrInvalidSignIn)
		return nil, false
	}
	digest, err := application.DigestOpaqueToken(token, "session")
	if err != nil {
		identityhttp.WriteIdentityFailure(w, application.ErrSessionRequired)
		return nil, false
	}
	return digest, true
}

func (h *factorHandler) status(w http.ResponseWriter, r *http.Request) {
	digest, ok := h.owner(w, r, false)
	if !ok {
		return
	}
	status, err := h.replace.Status(r.Context(), digest)
	if err != nil {
		identityhttp.WriteIdentityFailure(w, err)
		return
	}
	identityhttp.WriteIdentityJSON(w, http.StatusOK, struct {
		Generation int64 `json:"generation"`
		Remaining  int   `json:"remaining_codes"`
	}{status.Generation, status.RemainingCodes})
}

func (h *factorHandler) beginReplacement(w http.ResponseWriter, r *http.Request) {
	digest, ok := h.owner(w, r, true)
	if !ok {
		return
	}
	if _, err := identityhttp.ReadIdentityJSON[struct{}](r); err != nil {
		identityhttp.WriteIdentityFailure(w, err)
		return
	}
	view, err := h.replace.Begin(r.Context(), digest, identityhttp.IdentityCookie(r, identityhttp.ReplacementProofCookie))
	if err != nil {
		identityhttp.WriteIdentityFailure(w, err)
		return
	}
	identityhttp.SetIdentityCookie(w, identityhttp.ReplacementProofCookie, "", -1)
	pending(w, http.StatusCreated, view, identityhttp.EnrollmentCookie)
}

func (h *factorHandler) confirmReplacement(w http.ResponseWriter, r *http.Request) {
	digest, ok := h.owner(w, r, true)
	if !ok {
		return
	}
	id, ok := readID(w, r)
	if !ok {
		return
	}
	form, err := identityhttp.ReadIdentityJSON[struct {
		Code string `json:"code"`
	}](r)
	if err != nil {
		identityhttp.WriteIdentityFailure(w, err)
		return
	}
	source, err := h.guard.Source(r)
	if err != nil {
		identityhttp.WriteIdentityFailure(w, err)
		return
	}
	result, err := h.replace.Confirm(r.Context(), digest, identityhttp.IdentityCookie(r, identityhttp.EnrollmentCookie), id, form.Code, source)
	if err != nil {
		identityhttp.WriteIdentityFailure(w, err)
		return
	}
	issuance(w, http.StatusOK, result.Generation, result.RecoveryCodes)
}

func (h *factorHandler) cancelReplacement(w http.ResponseWriter, r *http.Request) {
	digest, ok := h.owner(w, r, true)
	if !ok {
		return
	}
	id, ok := readID(w, r)
	if !ok {
		return
	}
	if r.Body != nil {
		body, err := io.ReadAll(io.LimitReader(r.Body, 1))
		if err != nil || len(body) != 0 {
			identityhttp.WriteIdentityFailure(w, application.ErrInvalidSignIn)
			return
		}
	}
	if err := h.replace.Cancel(r.Context(), digest, identityhttp.IdentityCookie(r, identityhttp.EnrollmentCookie), id); err != nil {
		identityhttp.WriteIdentityFailure(w, err)
		return
	}
	identityhttp.WriteIdentityJSON(w, http.StatusNoContent, nil)
}
