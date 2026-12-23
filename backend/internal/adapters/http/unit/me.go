package unit

import (
	"net/http"

	identityhttp "github.com/Franco-Benites/BH-Lisenhold/backend/internal/adapters/http"
	"github.com/Franco-Benites/BH-Lisenhold/backend/internal/identity/application"
	"github.com/Franco-Benites/BH-Lisenhold/backend/internal/identity/domain"
)

func NewMeHandler(guard *identityhttp.SessionGuard) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Cache-Control", "no-store")
		if r.Method != http.MethodGet {
			w.Header().Set("Allow", http.MethodGet)
			w.WriteHeader(http.StatusMethodNotAllowed)
			return
		}
		view, token, err := guard.Private(r, domain.RoleUnit, false)
		if err != nil {
			identityhttp.WriteIdentityFailure(w, err)
			return
		}
		if r.URL.RawQuery != "" {
			identityhttp.WriteIdentityFailure(w, application.ErrInvalidSignIn)
			return
		}
		unitView, err := application.CurrentUnitView(view)
		if err != nil {
			identityhttp.WriteIdentityFailure(w, err)
			return
		}
		guard.RenewUnitCookies(w, r, view, token)
		identityhttp.WriteIdentityJSON(w, http.StatusOK, struct {
			Username string `json:"username"`
			Greeting string `json:"greeting,omitempty"`
		}{unitView.Username, unitView.Greeting})
	})
}
