package postgres

import (
	"context"
	"errors"
	"time"

	"github.com/Franco-Benites/BH-Lisenhold/backend/internal/identity/application"
	"github.com/Franco-Benites/BH-Lisenhold/backend/internal/identity/domain"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
)

type CredentialStore struct {
	Pool  *pgxpool.Pool
	Clock application.Clock
}

func (s CredentialStore) LoadCredentials(ctx context.Context, id domain.UnitID) (application.CredentialSnapshot, error) {
	var result application.CredentialSnapshot
	if s.Pool == nil {
		return result, application.ErrIdentityUnavailable
	}
	err := pgx.BeginTxFunc(ctx, s.Pool, pgx.TxOptions{IsoLevel: pgx.RepeatableRead, AccessMode: pgx.ReadOnly}, func(tx pgx.Tx) error {
		view, err := NewBoundUnitStore(tx).LoadUnit(ctx, id)
		if errors.Is(err, application.ErrUnitNotFound) {
			return application.ErrUnitNotFound
		}
		if err != nil {
			return err
		}
		result.Account = view.Account
		result.Stays = view.Stays
		var current *string
		if err = tx.QueryRow(ctx, `SELECT password_verifier FROM unit_credentials WHERE account_id=$1`, view.Account.ID).Scan(&current); err != nil && !errors.Is(err, pgx.ErrNoRows) {
			return err
		}
		if current != nil {
			result.Current = []byte(*current)
		}
		rows, err := tx.Query(ctx, `SELECT version,password_verifier FROM retired_unit_verifiers WHERE account_id=$1 ORDER BY version`, view.Account.ID)
		if err != nil {
			return err
		}
		defer rows.Close()
		for rows.Next() {
			var v string
			var version int
			if err = rows.Scan(&version, &v); err != nil {
				return err
			}
			if version != len(result.Retired)+1 {
				return application.ErrIdentityUnavailable
			}
			result.Retired = append(result.Retired, []byte(v))
		}
		return rows.Err()
	})
	if err != nil {
		return application.CredentialSnapshot{}, err
	}
	return result, nil
}
func (s CredentialStore) CommitCredentials(ctx context.Context, c application.CredentialChange) error {
	if s.Pool == nil || s.Clock == nil {
		return application.ErrIdentityUnavailable
	}
	return withinTx(ctx, s.Pool, pgx.ReadWrite, func(tx pgx.Tx) error {
		if err := lockOwnerSingleton(ctx, tx); err != nil {
			return err
		}
		owner, err := loadOwnerRow(ctx, tx, true)
		if err != nil || owner.ID != c.Command.Actor.AdministratorID {
			return application.ErrSessionRequired
		}
		var lastAction time.Time
		var revokedAt *time.Time
		err = tx.QueryRow(ctx, `SELECT last_action_at, revoked_at FROM sessions WHERE session_id=$1 AND admin_id=$2 AND role='admin' FOR UPDATE`, c.Command.Actor.SessionID, c.Command.Actor.AdministratorID).Scan(&lastAction, &revokedAt)
		if err != nil || revokedAt != nil {
			return application.ErrSessionRequired
		}
		account, err := lockUnitAccountTx(ctx, tx, c.AccountID)
		if err != nil {
			return err
		}
		if account.UnitID != c.Command.UnitID || account.CredentialVersion != c.Command.ExpectedVersion {
			return application.ErrStaleCredential
		}
		var previousAssignment time.Time
		if account.CredentialVersion > 0 {
			err = tx.QueryRow(ctx, `SELECT assigned_at FROM unit_credentials WHERE account_id=$1 AND version=$2 FOR UPDATE`, account.ID, account.CredentialVersion).Scan(&previousAssignment)
			if err != nil {
				return application.ErrIdentityUnavailable
			}
		}
		var stayID *string
		var arrival *time.Time
		err = tx.QueryRow(ctx, `SELECT stay_id::text,move_in_date FROM stays WHERE account_id=$1 AND closed_at IS NULL FOR UPDATE`, account.ID).Scan(&stayID, &arrival)
		if err != nil && !errors.Is(err, pgx.ErrNoRows) {
			return err
		}
		if (stayID == nil && c.Command.StayID != "") || (stayID != nil && *stayID != string(c.Command.StayID)) {
			return application.ErrStaleStay
		}
		now := toPGTime(s.Clock())
		assignedAt := now
		if account.CredentialVersion > 0 {
			previousAssignment = toPGTime(previousAssignment)
			if !assignedAt.After(previousAssignment) {
				assignedAt = previousAssignment.Add(time.Microsecond)
			}
		}
		if now.Before(lastAction) || !now.Before(lastAction.Add(domain.AdministratorIdleTimeout)) {
			return application.ErrSessionRequired
		}
		today := now.In(time.FixedZone("Lima", -5*60*60)).Format(time.DateOnly)
		if stayID != nil {
			if !c.Command.ConfirmEnd || arrival == nil {
				return application.ErrClosureRequired
			}
			date, e := domain.DepartureProposal(true, c.Command.MoveOutDate, arrival.Format(time.DateOnly), today)
			if e != nil || date != c.Date {
				return domain.ErrInvalidStayDate
			}
			if _, e = revokeMatchingUnitSessionsTx(ctx, tx, account.ID, domain.StayID(*stayID), nil, "credential_changed", now); e != nil {
				return e
			}
			if _, e = tx.Exec(ctx, `UPDATE device_links SET unlinked_at=$2 WHERE account_id=$1 AND unlinked_at IS NULL`, account.ID, now); e != nil {
				return e
			}
			if _, e = tx.Exec(ctx, `UPDATE stays SET move_out_date=$2,closed_at=$3 WHERE stay_id=$1`, *stayID, c.Date, now); e != nil {
				return e
			}
		} else {
			var last *time.Time
			if e := tx.QueryRow(ctx, `SELECT max(move_out_date) FROM stays WHERE account_id=$1`, account.ID).Scan(&last); e != nil {
				return e
			}
			lower := ""
			if last != nil {
				lower = last.Format(time.DateOnly)
			}
			name, date, e := domain.ArrivalProposal(c.Command.OccupantName, c.Command.MoveInDate, lower, today)
			if e != nil || name != c.OccupantName || date != c.Date {
				return domain.ErrInvalidStayDate
			}
		}
		if account.CredentialVersion > 0 {
			tag, e := tx.Exec(ctx, `INSERT INTO retired_unit_verifiers(account_id,version,password_verifier) SELECT account_id,version,password_verifier FROM unit_credentials WHERE account_id=$1 AND version=$2`, account.ID, account.CredentialVersion)
			if e != nil {
				return e
			}
			if tag.RowsAffected() != 1 {
				return application.ErrIdentityUnavailable
			}
		}
		if _, err = tx.Exec(ctx, `UPDATE unit_accounts SET credential_version=credential_version+1 WHERE account_id=$1`, account.ID); err != nil {
			return err
		}
		_, err = tx.Exec(ctx, `INSERT INTO unit_credentials(account_id,version,password_verifier,encrypted_password,assigned_at) VALUES($1,$2,$3,$4,$5) ON CONFLICT(account_id) DO UPDATE SET version=EXCLUDED.version,password_verifier=EXCLUDED.password_verifier,encrypted_password=EXCLUDED.encrypted_password,assigned_at=EXCLUDED.assigned_at`, account.ID, account.CredentialVersion+1, string(c.NewVerifier), c.Ciphertext, assignedAt)
		if err != nil {
			return err
		}
		if c.NewStayID != "" {
			_, err = tx.Exec(ctx, `INSERT INTO stays(stay_id,account_id,start_version,occupant_name,move_in_date,started_at) VALUES($1,$2,$3,$4,$5,$6)`, c.NewStayID, account.ID, account.CredentialVersion+1, c.OccupantName, c.Date, now)
			if err != nil {
				return err
			}
		}
		finalNow := toPGTime(s.Clock())
		if finalNow.Before(now) || !finalNow.Before(lastAction.Add(domain.AdministratorIdleTimeout)) {
			return application.ErrSessionRequired
		}
		if finalNow.In(time.FixedZone("Lima", -5*60*60)).Format(time.DateOnly) != today {
			return domain.ErrInvalidStayDate
		}
		if _, err = tx.Exec(ctx, `UPDATE sessions SET last_action_at=$2 WHERE session_id=$1`, c.Command.Actor.SessionID, finalNow); err != nil {
			return err
		}
		return nil
	})
}
