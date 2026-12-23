package admin

import (
	"errors"
	identityhttp "github.com/Franco-Benites/BH-Lisenhold/backend/internal/adapters/http"
	"github.com/Franco-Benites/BH-Lisenhold/backend/internal/identity/application"
	"github.com/Franco-Benites/BH-Lisenhold/backend/internal/identity/domain"
	"net/http"
	"net/url"
)

type deviceHandler struct {
	guard   *identityhttp.SessionGuard
	service *application.DeviceAccessService
}

// NewUnitDevicesHandler handles only the four owner device and audit routes.
func NewUnitDevicesHandler(guard *identityhttp.SessionGuard, service *application.DeviceAccessService) http.Handler {
	h := &deviceHandler{guard, service}
	mux := http.NewServeMux()
	mux.HandleFunc("GET /api/v1/admin/units/{unit_id}/devices", h.devices)
	mux.HandleFunc("POST /api/v1/admin/units/{unit_id}/devices/{device_id}/sign-out", h.signOutOne)
	mux.HandleFunc("POST /api/v1/admin/units/{unit_id}/devices/sign-out", h.signOutAll)
	mux.HandleFunc("GET /api/v1/admin/units/{unit_id}/sign-in-events", h.events)
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Cache-Control", "no-store")
		mux.ServeHTTP(w, r)
	})
}
func (h *deviceHandler) authorized(w http.ResponseWriter, r *http.Request, write bool) bool {
	_, _, err := h.guard.Private(r, domain.RoleAdministrator, write)
	if err != nil {
		identityhttp.WriteIdentityFailure(w, err)
		return false
	}
	return true
}
func deviceFailure(w http.ResponseWriter, err error) {
	status, code := 0, ""
	switch {
	case errors.Is(err, application.ErrAccessUnitNotFound):
		status, code = 404, "unit_not_found"
	case errors.Is(err, application.ErrAccessDeviceNotFound):
		status, code = 404, "device_not_found"
	case errors.Is(err, application.ErrAccessStaleStay):
		status, code = 409, "stale_stay"
	}
	if status != 0 {
		identityhttp.WriteIdentityJSON(w, status, struct {
			Code string `json:"code"`
		}{code})
		return
	}
	identityhttp.WriteIdentityFailure(w, err)
}
func (h *deviceHandler) devices(w http.ResponseWriter, r *http.Request) {
	if !h.authorized(w, r, false) {
		return
	}
	if r.URL.RawQuery != "" {
		deviceFailure(w, application.ErrInvalidSignIn)
		return
	}
	v, err := h.service.Devices(r.Context(), r.PathValue("unit_id"))
	if err != nil {
		deviceFailure(w, err)
		return
	}
	identityhttp.WriteIdentityJSON(w, 200, struct {
		Devices []application.DeviceView `json:"devices"`
	}{v})
}
func (h *deviceHandler) signOutOne(w http.ResponseWriter, r *http.Request) {
	if !h.authorized(w, r, true) {
		return
	}
	if r.URL.RawQuery != "" {
		deviceFailure(w, application.ErrInvalidSignIn)
		return
	}
	form, err := identityhttp.ReadIdentityJSON[struct {
		Stay string `json:"expected_stay_id"`
	}](r)
	if err == nil {
		err = h.service.SignOut(r.Context(), r.PathValue("unit_id"), form.Stay, r.PathValue("device_id"), false)
	}
	if err != nil {
		deviceFailure(w, err)
		return
	}
	w.WriteHeader(204)
}
func (h *deviceHandler) signOutAll(w http.ResponseWriter, r *http.Request) {
	if !h.authorized(w, r, true) {
		return
	}
	if r.URL.RawQuery != "" {
		deviceFailure(w, application.ErrInvalidSignIn)
		return
	}
	form, err := identityhttp.ReadIdentityJSON[struct {
		Stay  string `json:"expected_stay_id"`
		Scope string `json:"scope"`
	}](r)
	if err == nil && form.Scope != "all" {
		err = application.ErrInvalidSignIn
	}
	if err == nil {
		err = h.service.SignOut(r.Context(), r.PathValue("unit_id"), form.Stay, "", true)
	}
	if err != nil {
		deviceFailure(w, err)
		return
	}
	w.WriteHeader(204)
}
func (h *deviceHandler) events(w http.ResponseWriter, r *http.Request) {
	if !h.authorized(w, r, false) {
		return
	}
	q, err := url.ParseQuery(r.URL.RawQuery)
	if err != nil {
		deviceFailure(w, application.ErrInvalidSignIn)
		return
	}
	for key, v := range q {
		if (key != "stay_id" && key != "cursor") || len(v) != 1 || v[0] == "" {
			deviceFailure(w, application.ErrInvalidSignIn)
			return
		}
	}
	page, err := h.service.Events(r.Context(), r.PathValue("unit_id"), q.Get("stay_id"), q.Get("cursor"))
	if err != nil {
		deviceFailure(w, err)
		return
	}
	identityhttp.WriteIdentityJSON(w, 200, page)
}
