package admin

import (
	"errors"
	"net/http"
	"strings"

	identityhttp "github.com/Franco-Benites/BH-Lisenhold/backend/internal/adapters/http"
	"github.com/Franco-Benites/BH-Lisenhold/backend/internal/identity/application"
	"github.com/Franco-Benites/BH-Lisenhold/backend/internal/identity/domain"
)

type UnitPasswordHandler struct {
	Guard    *identityhttp.SessionGuard
	Service  application.DisclosureService
	Fallback http.Handler
}

func (h UnitPasswordHandler) ServeHTTP(w http.ResponseWriter, r *http.Request) {
	parts := strings.Split(strings.TrimPrefix(r.URL.Path, "/api/v1/admin/units/"), "/")
	if len(parts) != 3 || parts[1] != "password" || parts[2] != "reveal" {
		if h.Fallback != nil {
			h.Fallback.ServeHTTP(w, r)
		} else {
			http.NotFound(w, r)
		}
		return
	}
	w.Header().Set("Cache-Control", "no-store")
	if h.Guard == nil {
		identityhttp.WriteIdentityFailure(w, application.ErrSessionRequired)
		return
	}
	view, _, err := h.Guard.Private(r, domain.RoleAdministrator, true)
	if err != nil {
		identityhttp.WriteIdentityFailure(w, err)
		return
	}
	if !unitUUID.MatchString(parts[0]) {
		unitFailure(w, application.ErrUnitNotFound)
		return
	}
	if r.Method != http.MethodPost {
		w.WriteHeader(http.StatusMethodNotAllowed)
		return
	}
	body, err := identityhttp.ReadIdentityJSON[struct {
		ExpectedVersion *int `json:"expected_version"`
	}](r)
	if err != nil || body.ExpectedVersion == nil || *body.ExpectedVersion < 0 {
		unitCommandFailure(w, http.StatusBadRequest, "invalid_request")
		return
	}
	secret, err := h.Service.Reveal(r.Context(), view.Administrator, domain.UnitID(parts[0]), *body.ExpectedVersion)
	if err != nil {
		if errors.Is(err, application.ErrPasswordUnset) {
			unitCommandFailure(w, http.StatusConflict, "password_unset")
		} else {
			unitFailure(w, err)
		}
		return
	}
	defer clear(secret)
	identityhttp.WriteIdentityJSON(w, http.StatusOK, struct {
		UnitID   string `json:"unit_id"`
		Password string `json:"password"`
	}{parts[0], string(secret)})
}
