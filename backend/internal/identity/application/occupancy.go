package application

import (
	"context"
	"github.com/Franco-Benites/BH-Lisenhold/backend/internal/identity/domain"
)

// ReadOccupancy exposes only presence from the caller's transaction or snapshot.
func ReadOccupancy(ctx context.Context, reader UnitReader, unitID domain.UnitID, clock Clock) (bool, error) {
	state, err := ReadUnitAccess(ctx, reader, unitID, clock)
	if err != nil {
		return false, err
	}
	return state.ActiveStayID != "", nil
}
