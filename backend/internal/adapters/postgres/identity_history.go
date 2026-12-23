package postgres

import (
	"context"
	"github.com/Franco-Benites/BH-Lisenhold/backend/internal/identity/application"
	"github.com/Franco-Benites/BH-Lisenhold/backend/internal/identity/domain"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
)

type historyQuerier interface {
	Query(context.Context, string, ...any) (pgx.Rows, error)
}
type UnitHistoryRepository struct{ db historyQuerier }

func NewUnitHistoryRepository(pool *pgxpool.Pool) *UnitHistoryRepository {
	if pool == nil {
		return nil
	}
	return &UnitHistoryRepository{db: pool}
}

// NewBoundUnitHistoryRepository allows a 003 read to share its transaction snapshot.
func NewBoundUnitHistoryRepository(tx pgx.Tx) *UnitHistoryRepository {
	if tx == nil {
		return nil
	}
	return &UnitHistoryRepository{db: tx}
}
func (r *UnitHistoryRepository) LoadUnitHistory(ctx context.Context, id domain.UnitID) ([]domain.Stay, error) {
	if r == nil || r.db == nil || !uuidFormat.MatchString(string(id)) {
		return nil, application.ErrIdentityUnavailable
	}
	rows, err := r.db.Query(ctx, `SELECT a.account_id::text, s.stay_id::text, s.start_version, s.occupant_name, s.move_in_date::text, s.move_out_date::text
 FROM unit_accounts a LEFT JOIN stays s ON s.account_id=a.account_id WHERE a.unit_id=$1 ORDER BY s.start_version`, string(id))
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	stays := []domain.Stay{}
	found := false
	for rows.Next() {
		found = true
		var account string
		var id, name, start, end *string
		var version *int
		if err := rows.Scan(&account, &id, &version, &name, &start, &end); err != nil {
			return nil, err
		}
		if id == nil {
			continue
		}
		if version == nil || name == nil || start == nil {
			return nil, application.ErrIdentityUnavailable
		}
		stay := domain.Stay{ID: domain.StayID(*id), AccountID: domain.AccountID(account), StartVersion: *version, OccupantName: *name, MoveInDate: *start}
		if end != nil {
			stay.MoveOutDate = *end
		}
		stays = append(stays, stay)
	}
	if err := rows.Err(); err != nil {
		return nil, err
	}
	if !found {
		return nil, ErrUnitAccountNotFound
	}
	return stays, nil
}
