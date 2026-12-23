package identity

import (
	"context"
	"errors"
	"testing"

	"github.com/Franco-Benites/BH-Lisenhold/backend/internal/identity/application"
	"github.com/Franco-Benites/BH-Lisenhold/backend/internal/identity/domain"
)

type principalSessions struct {
	admin domain.AdministratorPrincipal
	scope domain.UnitScope
}

func (s *principalSessions) RequireAdministrator(_ context.Context, token string) (domain.AdministratorPrincipal, error) {
	switch token {
	case "owner":
		return s.admin, nil
	case "unit":
		return domain.AdministratorPrincipal{}, application.ErrForbidden
	default:
		return domain.AdministratorPrincipal{}, application.ErrSessionRequired
	}
}
func (s *principalSessions) ResolveCurrentStay(_ context.Context, token string) (domain.UnitScope, error) {
	switch token {
	case "unit":
		return s.scope, nil
	case "owner":
		return domain.UnitScope{}, application.ErrForbidden
	default:
		return domain.UnitScope{}, application.ErrSessionRequired
	}
}

func TestPrincipalResolverUsesCurrentSessionScope(t *testing.T) {
	sessions := &principalSessions{admin: domain.AdministratorPrincipal{AdministratorID: "owner"},
		scope: domain.UnitScope{UnitID: "unit-101", AccountID: "account-101", StayID: "stay-1"}}
	resolver := NewPrincipalResolver(sessions)
	ctx := context.Background()
	if _, err := resolver.RequireAdministrator(ctx, "missing"); !errors.Is(err, application.ErrSessionRequired) {
		t.Fatal(err)
	}
	if _, err := resolver.RequireAdministrator(ctx, "unit"); !errors.Is(err, application.ErrForbidden) {
		t.Fatal(err)
	}
	if got, err := resolver.RequireAdministrator(ctx, "owner"); err != nil || got != sessions.admin {
		t.Fatal("owner resolution failed")
	}
	if _, err := resolver.ResolveCurrentStay(ctx, "owner"); !errors.Is(err, application.ErrForbidden) {
		t.Fatal(err)
	}
	if _, err := resolver.ResolveCurrentStay(ctx, "missing"); !errors.Is(err, application.ErrSessionRequired) {
		t.Fatal(err)
	}
	got, err := resolver.ResolveCurrentStay(ctx, "unit")
	if err != nil || got != sessions.scope {
		t.Fatal("incorrect unit scope")
	}
	sessions.scope.StayID = "stay-2"
	got, err = resolver.ResolveCurrentStay(ctx, "unit")
	if err != nil || got.StayID != "stay-2" {
		t.Fatal("scope was cached")
	}
}
