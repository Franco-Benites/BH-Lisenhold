package postgres

import (
	"context"
	"encoding/json"
	"errors"
	"time"

	"github.com/Franco-Benites/BH-Lisenhold/backend/internal/identity/application"
	"github.com/Franco-Benites/BH-Lisenhold/backend/internal/identity/domain"
	"github.com/jackc/pgx/v5"
)

// BoundUnitStore never commits or rolls back the supplied transaction.
type BoundUnitStore struct{ tx pgx.Tx }

func NewBoundUnitStore(tx pgx.Tx) *BoundUnitStore { return &BoundUnitStore{tx: tx} }
func (s *BoundUnitStore) InsertUnitAccount(ctx context.Context, a domain.UnitAccount) error {
	if s == nil || s.tx == nil {
		return application.ErrIdentityUnavailable
	}
	_, err := s.tx.Exec(ctx, `INSERT INTO unit_accounts (account_id,unit_id,username,credential_version,created_at) VALUES ($1,$2,$3,$4,$5)`, a.ID, a.UnitID, a.Username, a.CredentialVersion, time.Now().UTC())
	return err
}
func (s *BoundUnitStore) LoadUnit(ctx context.Context, id domain.UnitID) (application.UnitSnapshot, error) {
	if s == nil || s.tx == nil {
		return application.UnitSnapshot{}, application.ErrIdentityUnavailable
	}
	var result application.UnitSnapshot
	var staysJSON, linksJSON []byte
	err := s.tx.QueryRow(ctx, `SELECT a.account_id::text,a.unit_id::text,a.username,a.credential_version,
 COALESCE((SELECT json_agg(json_build_object('ID',s.stay_id,'AccountID',s.account_id,'StartVersion',s.start_version,'OccupantName',s.occupant_name,'MoveInDate',s.move_in_date,'MoveOutDate',COALESCE(s.move_out_date::text,''),'StartedAt',s.started_at,'ClosedAt',s.closed_at)) FROM stays s WHERE s.account_id=a.account_id),'[]'::json),
 COALESCE((SELECT json_agg(json_build_object('ID',d.device_link_id,'AccountID',d.account_id,'StayID',d.stay_id,'LinkedAt',d.linked_at,'UnlinkedAt',d.unlinked_at)) FROM device_links d WHERE d.account_id=a.account_id),'[]'::json)
 FROM unit_accounts a WHERE a.unit_id=$1`, id).Scan(&result.Account.ID, &result.Account.UnitID, &result.Account.Username, &result.Account.CredentialVersion, &staysJSON, &linksJSON)
	if errors.Is(err, pgx.ErrNoRows) {
		return application.UnitSnapshot{}, application.ErrUnitNotFound
	}
	if err != nil {
		return application.UnitSnapshot{}, err
	}
	if err = json.Unmarshal(staysJSON, &result.Stays); err != nil {
		return application.UnitSnapshot{}, err
	}
	if err = json.Unmarshal(linksJSON, &result.Links); err != nil {
		return application.UnitSnapshot{}, err
	}
	return result, nil
}
