package postgres

import (
	"context"
	"errors"
	"github.com/Franco-Benites/BH-Lisenhold/backend/internal/identity/application"
	"github.com/Franco-Benites/BH-Lisenhold/backend/internal/identity/domain"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
	"time"
)

type DisclosureStore struct {
	Pool  *pgxpool.Pool
	Clock application.Clock
}

func (s DisclosureStore) WithCurrentPassword(ctx context.Context, actor domain.AdministratorPrincipal, unit domain.UnitID, version int, release func(domain.AccountID, application.EncryptedUnitPassword) error) error {
	if s.Pool == nil || s.Clock == nil || release == nil {
		return application.ErrIdentityUnavailable
	}
	return withinTx(ctx, s.Pool, pgx.ReadWrite, func(tx pgx.Tx) error {
		if err := lockOwnerSingleton(ctx, tx); err != nil {
			return application.ErrIdentityUnavailable
		}
		owner, err := loadOwnerRow(ctx, tx, true)
		if err != nil || owner.ID != actor.AdministratorID {
			return application.ErrSessionRequired
		}
		var last time.Time
		var revoked *time.Time
		err = tx.QueryRow(ctx, `SELECT last_action_at,revoked_at FROM sessions WHERE session_id=$1 AND admin_id=$2 AND role='admin' FOR UPDATE`, actor.SessionID, actor.AdministratorID).Scan(&last, &revoked)
		valid := func() bool {
			now := s.Clock().UTC()
			return revoked == nil && !now.Before(last) && now.Before(last.Add(domain.AdministratorIdleTimeout))
		}
		if err != nil || !valid() {
			return application.ErrSessionRequired
		}
		var accountID string
		var actual int
		err = tx.QueryRow(ctx, `SELECT account_id::text,credential_version FROM unit_accounts WHERE unit_id=$1 FOR UPDATE`, unit).Scan(&accountID, &actual)
		if errors.Is(err, pgx.ErrNoRows) {
			return application.ErrUnitNotFound
		}
		if err != nil {
			return application.ErrIdentityUnavailable
		}
		if actual != version {
			return application.ErrStaleCredential
		}
		if actual == 0 {
			return application.ErrPasswordUnset
		}
		var cipher []byte
		err = tx.QueryRow(ctx, `SELECT encrypted_password FROM unit_credentials WHERE account_id=$1 AND version=$2`, accountID, actual).Scan(&cipher)
		if err != nil || len(cipher) == 0 {
			return application.ErrIdentityUnavailable
		}
		if err = release(domain.AccountID(accountID), cipher); err != nil {
			return err
		}
		if !valid() {
			return application.ErrSessionRequired
		}
		return nil
	})
}
