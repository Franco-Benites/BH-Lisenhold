package postgres

import (
	"context"
	"errors"
	"github.com/Franco-Benites/BH-Lisenhold/backend/internal/identity/application"
	"github.com/Franco-Benites/BH-Lisenhold/backend/internal/identity/domain"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
)

type DeviceAccessRepository struct {
	pool     *pgxpool.Pool
	sessions *SessionRepository
}

func NewDeviceAccessRepository(pool *pgxpool.Pool) (*DeviceAccessRepository, error) {
	s, err := NewSessionRepository(pool)
	if err != nil {
		return nil, err
	}
	return &DeviceAccessRepository{pool, s}, nil
}
func (r *DeviceAccessRepository) account(ctx context.Context, unit string) (domain.AccountID, *string, error) {
	if !uuidFormat.MatchString(unit) {
		return "", nil, application.ErrAccessUnitNotFound
	}
	var account string
	var stay *string
	err := r.pool.QueryRow(ctx, `SELECT a.account_id::text,s.stay_id::text FROM unit_accounts a LEFT JOIN stays s ON s.account_id=a.account_id AND s.closed_at IS NULL WHERE a.unit_id=$1`, unit).Scan(&account, &stay)
	if errors.Is(err, pgx.ErrNoRows) {
		return "", nil, application.ErrAccessUnitNotFound
	}
	return domain.AccountID(account), stay, err
}
func (r *DeviceAccessRepository) ListDevices(ctx context.Context, unit string) ([]application.DeviceView, error) {
	account, stay, err := r.account(ctx, unit)
	if err != nil {
		return nil, err
	}
	if stay == nil {
		return []application.DeviceView{}, nil
	}
	devices, err := r.sessions.ListSignedInDevices(ctx, account, domain.StayID(*stay))
	if err != nil {
		return nil, accessError(err)
	}
	out := make([]application.DeviceView, 0, len(devices))
	for _, d := range devices {
		out = append(out, application.DeviceView{DeviceID: string(d.DeviceLinkID), Label: d.Label, LinkedAt: d.LinkedAt})
	}
	return out, nil
}
func (r *DeviceAccessRepository) SignOutDevices(ctx context.Context, unit, stay, device string, all bool) error {
	if !uuidFormat.MatchString(stay) || (!all && !uuidFormat.MatchString(device)) {
		return application.ErrInvalidSignIn
	}
	account, _, err := r.account(ctx, unit)
	if err != nil {
		return err
	}
	if all {
		_, err = r.sessions.RevokeUnitSessions(ctx, RevokeUnitSessionsRequest{AccountID: account, ExpectedStayID: domain.StayID(stay), Reason: "owner_sign_out"})
	} else {
		_, err = r.sessions.RevokeDeviceSessions(ctx, RevokeDeviceSessionsRequest{AccountID: account, ExpectedStayID: domain.StayID(stay), DeviceLinkID: domain.DeviceLinkID(device), Reason: "owner_sign_out"})
	}
	return accessError(err)
}
func accessError(err error) error {
	switch {
	case errors.Is(err, ErrUnitAccountNotFound):
		return application.ErrAccessUnitNotFound
	case errors.Is(err, ErrDeviceLinkNotFound), errors.Is(err, domain.ErrDeviceIneligible):
		return application.ErrAccessDeviceNotFound
	case errors.Is(err, ErrUnitVacant), errors.Is(err, domain.ErrStayMismatch):
		return application.ErrAccessStaleStay
	default:
		return err
	}
}
