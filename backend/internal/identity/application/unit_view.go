package application

import (
	"github.com/Franco-Benites/BH-Lisenhold/backend/internal/identity/domain"
	"strings"
)

// CurrentUnitView projects only the identity resolved from the verified session.
// The session store derives its greeting from the active, scoped stay.
func CurrentUnitView(session CurrentSession) (UnitIdentityView, error) {
	if session.Role != domain.RoleUnit {
		return UnitIdentityView{}, ErrForbidden
	}
	if strings.TrimSpace(session.Unit.Username) == "" {
		return UnitIdentityView{}, ErrIdentityUnavailable
	}
	return UnitIdentityView{Username: session.Unit.Username, Greeting: session.Unit.Greeting}, nil
}
