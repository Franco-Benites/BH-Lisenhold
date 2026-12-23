package application

import (
	"context"
	"errors"
	"github.com/Franco-Benites/BH-Lisenhold/backend/internal/identity/domain"
)

// ReadUnitAccess resolves a unit from a caller-owned snapshot. Authorization is
// required at the private boundary before invoking this projection.
func ReadUnitAccess(ctx context.Context, reader UnitReader, unitID domain.UnitID, clock Clock) (domain.UnitState, error) {
	if reader == nil || clock == nil || unitID == "" {
		return domain.UnitState{}, ErrIdentityUnavailable
	}
	snapshot, err := reader.LoadUnit(ctx, unitID)
	if errors.Is(err, ErrUnitNotFound) {
		return domain.UnitState{}, ErrUnitNotFound
	}
	if err != nil || snapshot.Account.UnitID != unitID {
		return domain.UnitState{}, ErrIdentityUnavailable
	}
	state, err := domain.ResolveUnitState(snapshot.Account, snapshot.Stays, snapshot.Links, clock)
	if err != nil {
		return domain.UnitState{}, ErrIdentityUnavailable
	}
	return state, nil
}
