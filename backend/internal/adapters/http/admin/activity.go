package admin

import (
	"net/http"
	"time"

	identityhttp "github.com/Franco-Benites/BH-Lisenhold/backend/internal/adapters/http"
	"github.com/Franco-Benites/BH-Lisenhold/backend/internal/identity/domain"
)

func NewActivityHandler(guard *identityhttp.SessionGuard) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Cache-Control", "no-store")
		if r.Method != http.MethodPost {
			w.Header().Set("Allow", http.MethodPost)
			w.WriteHeader(http.StatusMethodNotAllowed)
			return
		}
		_, token, err := guard.Private(r, domain.RoleAdministrator, true)
		if err != nil {
			identityhttp.WriteIdentityFailure(w, err)
			return
		}
		if _, err := identityhttp.ReadIdentityJSON[struct{}](r); err != nil {
			identityhttp.WriteIdentityFailure(w, err)
			return
		}
		view, err := guard.Sessions().RecordAdministratorAction(r.Context(), token)
		if err != nil {
			identityhttp.WriteIdentityFailure(w, err)
			return
		}
		if view.IdleExpiresAt == nil {
			identityhttp.WriteIdentityFailure(w, nil)
			return
		}
		identityhttp.WriteIdentityJSON(w, http.StatusOK, struct {
			ServerTime    time.Time `json:"server_time"`
			IdleExpiresAt time.Time `json:"idle_expires_at"`
		}{view.ServerTime, *view.IdleExpiresAt})
	})
}
