package identity

import (
	"context"
	"github.com/Franco-Benites/BH-Lisenhold/backend/internal/identity/application"
	"github.com/Franco-Benites/BH-Lisenhold/backend/internal/identity/domain"
)

// UnitHistory authenticates each request before resolving the selected unit.
type UnitHistory struct {
	sessions PrincipalSessions
	reader   application.HistoryReader
}

func NewUnitHistory(sessions PrincipalSessions, reader application.HistoryReader) *UnitHistory {
	return &UnitHistory{sessions: sessions, reader: reader}
}
func (h *UnitHistory) ReadUnitHistory(ctx context.Context, token string, id domain.UnitID) ([]application.StayHistory, error) {
	if h == nil || h.sessions == nil {
		return nil, application.ErrIdentityUnavailable
	}
	if _, err := h.sessions.RequireAdministrator(ctx, token); err != nil {
		return nil, err
	}
	return application.ReadUnitHistory(ctx, h.reader, id)
}
