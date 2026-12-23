package admin

import (
	"context"
	"encoding/json"
	"errors"
	"net/http"
	"regexp"
	"strings"
	"time"

	identityhttp "github.com/Franco-Benites/BH-Lisenhold/backend/internal/adapters/http"
	"github.com/Franco-Benites/BH-Lisenhold/backend/internal/identity/application"
	"github.com/Franco-Benites/BH-Lisenhold/backend/internal/identity/domain"
)

type UnitCredentialsHandler struct {
	Guard     *identityhttp.SessionGuard
	Service   application.CredentialService
	Snapshots application.SnapshotReader
	Clock     application.Clock
	Fallback  http.Handler
}

var unitUUID = regexp.MustCompile(`^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$`)

type accessView struct {
	UnitID            domain.UnitID  `json:"unit_id"`
	Username          string         `json:"username"`
	HasPassword       bool           `json:"has_password"`
	CredentialVersion int            `json:"credential_version"`
	OccupancyStatus   string         `json:"occupancy_status"`
	ActiveStayID      *domain.StayID `json:"active_stay_id"`
	Today             string         `json:"today"`
}

func (h UnitCredentialsHandler) read(ctx context.Context, id domain.UnitID) (accessView, error) {
	var state domain.UnitState
	err := h.Snapshots.WithinSnapshot(ctx, func(r application.UnitReader) error {
		var e error
		state, e = application.ReadUnitAccess(ctx, r, id, h.Clock)
		return e
	})
	if err != nil {
		return accessView{}, err
	}
	v := accessView{UnitID: state.UnitID, Username: state.Username, HasPassword: state.HasCredential, CredentialVersion: state.CredentialVersion, OccupancyStatus: "vacant", Today: h.Clock().In(time.FixedZone("Lima", -5*60*60)).Format(time.DateOnly)}
	if state.ActiveStayID != "" {
		v.OccupancyStatus = "occupied"
		v.ActiveStayID = &state.ActiveStayID
	}
	return v, nil
}
func unitFailure(w http.ResponseWriter, err error) {
	status, code := http.StatusServiceUnavailable, "identity_unavailable"
	switch {
	case errors.Is(err, application.ErrUnitNotFound):
		status, code = 404, "unit_not_found"
	case errors.Is(err, application.ErrStaleCredential):
		status, code = 409, "stale_credential"
	case errors.Is(err, application.ErrStaleStay):
		status, code = 409, "stale_stay"
	case errors.Is(err, application.ErrClosureRequired):
		status, code = 409, "closure_required"
	case errors.Is(err, application.ErrPasswordRequired):
		status, code = 422, "password_required"
	case errors.Is(err, application.ErrPasswordUnchanged):
		status, code = 422, "password_unchanged"
	case errors.Is(err, application.ErrPasswordReused):
		status, code = 422, "password_reused"
	case errors.Is(err, domain.ErrInvalidStayDate):
		status, code = 422, "invalid_stay_date"
	case errors.Is(err, domain.ErrClosureConfirmation):
		status, code = 422, "confirmation_required"
	case errors.Is(err, application.ErrSessionRequired):
		status, code = 401, "session_required"
	}
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(status)
	_ = json.NewEncoder(w).Encode(struct {
		Code string `json:"code"`
	}{code})
}
func unitCommandFailure(w http.ResponseWriter, status int, code string) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(status)
	_ = json.NewEncoder(w).Encode(struct {
		Code string `json:"code"`
	}{code})
}
func (h UnitCredentialsHandler) ServeHTTP(w http.ResponseWriter, r *http.Request) {
	parts := strings.Split(strings.TrimPrefix(r.URL.Path, "/api/v1/admin/units/"), "/")
	kind := ""
	if len(parts) == 2 && (parts[1] == "access" || parts[1] == "password") {
		kind = parts[1]
	} else if len(parts) == 4 && parts[1] == "stays" && parts[3] == "close" {
		kind = "close"
	}
	if kind == "" {
		if h.Fallback != nil {
			h.Fallback.ServeHTTP(w, r)
		} else {
			http.NotFound(w, r)
		}
		return
	}
	w.Header().Set("Cache-Control", "no-store")
	view, _, err := h.Guard.Private(r, domain.RoleAdministrator, kind != "access")
	if err != nil {
		identityhttp.WriteIdentityFailure(w, err)
		return
	}
	if !unitUUID.MatchString(parts[0]) {
		unitFailure(w, application.ErrUnitNotFound)
		return
	}
	id := domain.UnitID(parts[0])
	if kind == "access" {
		if r.Method != http.MethodGet {
			w.WriteHeader(http.StatusMethodNotAllowed)
			return
		}
		v, e := h.read(r.Context(), id)
		if e != nil {
			unitFailure(w, e)
			return
		}
		identityhttp.WriteIdentityJSON(w, http.StatusOK, v)
		return
	}
	if r.Method != http.MethodPost {
		w.WriteHeader(http.StatusMethodNotAllowed)
		return
	}
	cmd := application.CredentialCommand{Actor: view.Administrator, UnitID: id}
	body, e := identityhttp.ReadIdentityJSON[struct {
		ExpectedVersion int     `json:"expected_version"`
		NewPassword     string  `json:"new_password"`
		OccupantName    *string `json:"occupant_name,omitempty"`
		MoveInDate      *string `json:"move_in_date,omitempty"`
		ConfirmEnd      *bool   `json:"confirm_end,omitempty"`
		MoveOutDate     *string `json:"move_out_date,omitempty"`
	}](r)
	if e != nil {
		identityhttp.WriteIdentityFailure(w, e)
		return
	}
	cmd.ExpectedVersion = body.ExpectedVersion
	cmd.NewPassword = []byte(body.NewPassword)
	if kind == "password" {
		if body.ConfirmEnd != nil || body.MoveOutDate != nil {
			unitCommandFailure(w, 422, "combined_handover")
			return
		}
		if body.OccupantName != nil {
			cmd.OccupantName = *body.OccupantName
		}
		if body.MoveInDate != nil {
			cmd.MoveInDate = *body.MoveInDate
		}
	} else {
		if !unitUUID.MatchString(parts[2]) {
			unitFailure(w, application.ErrStaleStay)
			return
		}
		if body.OccupantName != nil || body.MoveInDate != nil {
			unitCommandFailure(w, 422, "combined_handover")
			return
		}
		if body.ConfirmEnd == nil || !*body.ConfirmEnd {
			unitFailure(w, domain.ErrClosureConfirmation)
			return
		}
		cmd.ConfirmEnd = true
		cmd.StayID = domain.StayID(parts[2])
		if body.MoveOutDate != nil {
			cmd.MoveOutDate = *body.MoveOutDate
		}
	}
	defer clear(cmd.NewPassword)
	if err = h.Service.Change(r.Context(), cmd); err != nil {
		unitFailure(w, err)
		return
	}
	v, err := h.read(r.Context(), id)
	if err != nil {
		unitFailure(w, err)
		return
	}
	identityhttp.WriteIdentityJSON(w, http.StatusOK, v)
}
