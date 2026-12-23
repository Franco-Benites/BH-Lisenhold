package application

import (
	"context"
	"github.com/Franco-Benites/BH-Lisenhold/backend/internal/identity/domain"
)

// HistoryReader must read one unit and its stays from a consistent snapshot,
// ordered by increasing start version. A missing unit is an error.
type HistoryReader interface {
	LoadUnitHistory(context.Context, domain.UnitID) ([]domain.Stay, error)
}
type StayHistory struct {
	StayID       domain.StayID `json:"stay_id"`
	OccupantName string        `json:"occupant_name"`
	MoveInDate   string        `json:"move_in_date"`
	MoveOutDate  *string       `json:"move_out_date"`
}

// ReadUnitHistory projects only the data the 003 consumer may join to records.
// The consumer must authorize the administrator before calling this function.
func ReadUnitHistory(ctx context.Context, reader HistoryReader, id domain.UnitID) ([]StayHistory, error) {
	if reader == nil || id == "" {
		return nil, ErrIdentityUnavailable
	}
	stays, err := reader.LoadUnitHistory(ctx, id)
	if err != nil {
		return nil, err
	}
	result := make([]StayHistory, 0, len(stays))
	version := 0
	var account domain.AccountID
	for _, stay := range stays {
		if stay.ID == "" || stay.AccountID == "" || stay.StartVersion <= version || (account != "" && account != stay.AccountID) {
			return nil, ErrIdentityUnavailable
		}
		version, account = stay.StartVersion, stay.AccountID
		var end *string
		if stay.MoveOutDate != "" {
			value := stay.MoveOutDate
			end = &value
		}
		result = append(result, StayHistory{StayID: stay.ID, OccupantName: stay.OccupantName, MoveInDate: stay.MoveInDate, MoveOutDate: end})
	}
	return result, nil
}
