// Package adapters connects the owner-only water preview to the identity and
// property registry boundaries.
package adapters

import (
	"encoding/json"
	"errors"
	"io"
	"net/http"

	identityhttp "github.com/Franco-Benites/BH-Lisenhold/backend/internal/adapters/http"
	"github.com/Franco-Benites/BH-Lisenhold/backend/internal/water/application"
	"github.com/Franco-Benites/BH-Lisenhold/backend/internal/water/domain"
)

type waterPreviewRequest struct {
	PropertyID string   `json:"property_id"`
	Period     string   `json:"period"`
	TotalMinor int64    `json:"total_minor"`
	UnitIDs    []string `json:"unit_ids"`
}

type waterShareResponse struct {
	UnitID     string `json:"unit_id"`
	ShareMinor int64  `json:"share_minor"`
}

type waterPreviewResponse struct {
	PropertyID string               `json:"property_id"`
	Period     string               `json:"period"`
	TotalMinor int64                `json:"total_minor"`
	Shares     []waterShareResponse `json:"shares"`
}

type OwnerPreviewHandler struct {
	registry application.UnitRegistry
	guard    *identityhttp.SessionGuard
}

func NewOwnerPreviewHandler(registry application.UnitRegistry, guard *identityhttp.SessionGuard) *OwnerPreviewHandler {
	return &OwnerPreviewHandler{registry: registry, guard: guard}
}

func (h *OwnerPreviewHandler) ServeHTTP(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Cache-Control", "no-store")
	if r.Method != http.MethodPost {
		w.Header().Set("Allow", http.MethodPost)
		w.WriteHeader(http.StatusMethodNotAllowed)
		return
	}
	if h == nil || h.guard == nil {
		writeWaterPreviewFailure(w, http.StatusServiceUnavailable, "preview_unavailable")
		return
	}
	h.guard.RequireAdministrator(http.HandlerFunc(h.preview), true).ServeHTTP(w, r)
}

func (h *OwnerPreviewHandler) preview(w http.ResponseWriter, r *http.Request) {
	r.Body = http.MaxBytesReader(w, r.Body, 16<<10)
	decoder := json.NewDecoder(r.Body)
	decoder.DisallowUnknownFields()
	var body waterPreviewRequest
	if err := decoder.Decode(&body); err != nil {
		writeWaterPreviewFailure(w, http.StatusBadRequest, "invalid_request")
		return
	}
	var trailing any
	if err := decoder.Decode(&trailing); !errors.Is(err, io.EOF) {
		writeWaterPreviewFailure(w, http.StatusBadRequest, "invalid_request")
		return
	}
	if h.registry == nil {
		writeWaterPreviewFailure(w, http.StatusServiceUnavailable, "registry_unavailable")
		return
	}
	result, err := application.PreviewBill(r.Context(), h.registry, application.Request{
		PropertyID: body.PropertyID, Period: body.Period, TotalMinor: body.TotalMinor, UnitIDs: body.UnitIDs,
	})
	if err != nil {
		switch {
		case errors.Is(err, application.ErrMissingProperty), errors.Is(err, application.ErrMissingPeriod),
			errors.Is(err, application.ErrUnitOutsideProperty), errors.Is(err, domain.ErrNoParticipants),
			errors.Is(err, domain.ErrInvalidUnit), errors.Is(err, domain.ErrNegativeBill):
			writeWaterPreviewFailure(w, http.StatusUnprocessableEntity, "invalid_preview")
		case errors.As(err, new(*domain.RemainderError)):
			writeWaterPreviewFailure(w, http.StatusUnprocessableEntity, "unresolved_remainder")
		default:
			writeWaterPreviewFailure(w, http.StatusServiceUnavailable, "registry_unavailable")
		}
		return
	}
	response := waterPreviewResponse{
		PropertyID: result.PropertyID, Period: result.Period, TotalMinor: result.TotalMinor,
		Shares: make([]waterShareResponse, len(result.Shares)),
	}
	for i, share := range result.Shares {
		response.Shares[i] = waterShareResponse{UnitID: share.UnitID, ShareMinor: share.AmountMinor}
	}
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(http.StatusOK)
	_ = json.NewEncoder(w).Encode(response)
}

func writeWaterPreviewFailure(w http.ResponseWriter, status int, code string) {
	w.Header().Set("Cache-Control", "no-store")
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(status)
	_ = json.NewEncoder(w).Encode(map[string]string{"code": code})
}
