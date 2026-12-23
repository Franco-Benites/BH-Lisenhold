package identity

import (
	"context"

	"github.com/Franco-Benites/BH-Lisenhold/backend/internal/identity/domain"
)

// PrincipalSessions resolves the live session for each consumer request.
type PrincipalSessions interface {
	RequireAdministrator(context.Context, string) (domain.AdministratorPrincipal, error)
	ResolveCurrentStay(context.Context, string) (domain.UnitScope, error)
}

type PrincipalResolver struct{ sessions PrincipalSessions }

func NewPrincipalResolver(sessions PrincipalSessions) *PrincipalResolver {
	return &PrincipalResolver{sessions: sessions}
}

func (r *PrincipalResolver) RequireAdministrator(ctx context.Context, session string) (domain.AdministratorPrincipal, error) {
	return r.sessions.RequireAdministrator(ctx, session)
}

func (r *PrincipalResolver) ResolveCurrentStay(ctx context.Context, session string) (domain.UnitScope, error) {
	return r.sessions.ResolveCurrentStay(ctx, session)
}
