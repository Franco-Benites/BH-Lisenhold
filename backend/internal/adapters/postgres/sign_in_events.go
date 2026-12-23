package postgres

import (
	"context"
	"errors"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgconn"

	"github.com/Franco-Benites/BH-Lisenhold/backend/internal/identity/application"
	"github.com/Franco-Benites/BH-Lisenhold/backend/internal/identity/domain"
)

var (
	ErrInvalidSignInEvent  = errors.New("invalid unit sign-in event")
	ErrSignInEventConflict = errors.New("unit sign-in attempt already has a different outcome")
)

// RecordUnitSignInDecision attributes a denial to the stay current at the
// decision, under the same account lock used by stay changes.
func (r *UnitIdentityRepository) RecordUnitSignInDecision(ctx context.Context, event application.UnitSignInEvent) error {
	if event.Outcome == application.UnitSignInSuccess || !uuidFormat.MatchString(string(event.AccountID)) {
		return ErrInvalidSignInEvent
	}
	return withinTx(ctx, r.pool, pgx.ReadWrite, func(tx pgx.Tx) error {
		account, err := lockUnitAccountTx(ctx, tx, event.AccountID)
		if err != nil {
			return err
		}
		var existing *string
		err = tx.QueryRow(ctx, "SELECT stay_id::text FROM unit_sign_in_events WHERE attempt_id = $1",
			string(event.AttemptID)).Scan(&existing)
		if err == nil {
			if existing != nil {
				id := domain.StayID(*existing)
				event.StayID = &id
			}
			return recordUnitSignIn(ctx, tx, event, false)
		}
		if !errors.Is(err, pgx.ErrNoRows) {
			return err
		}
		event.StayID = nil
		stay, err := lockOpenStayTx(ctx, tx, event.AccountID)
		if err != nil && !errors.Is(err, ErrUnitVacant) {
			return err
		}
		if event.Outcome == application.UnitSignInVacant {
			if account.CredentialVersion != event.CredentialVersion || err == nil {
				return domain.ErrCredentialMismatch
			}
		} else if err == nil {
			event.StayID = &stay.ID
		}
		event.OccurredAt = r.clock().UTC()
		return recordUnitSignIn(ctx, tx, event, false)
	})
}

type signInEventWriter interface {
	Exec(context.Context, string, ...any) (pgconn.CommandTag, error)
	QueryRow(context.Context, string, ...any) pgx.Row
}

// RecordUnitSignIn records a terminal denial independently of a session transaction.
func (r *UnitIdentityRepository) RecordUnitSignIn(ctx context.Context, event application.UnitSignInEvent) error {
	if event.Outcome == application.UnitSignInSuccess {
		return ErrInvalidSignInEvent
	}
	return recordUnitSignIn(ctx, r.pool, event, false)
}

// RecordUnitSignInTx joins a successful sign-in to the caller's session transaction.
func (r *UnitIdentityRepository) RecordUnitSignInTx(ctx context.Context, tx pgx.Tx, event application.UnitSignInEvent) error {
	if tx == nil || event.Outcome != application.UnitSignInSuccess {
		return ErrInvalidSignInEvent
	}
	return recordUnitSignIn(ctx, tx, event, true)
}

func recordUnitSignIn(ctx context.Context, writer signInEventWriter, event application.UnitSignInEvent, requireNew bool) error {
	if !uuidFormat.MatchString(event.ID) || !uuidFormat.MatchString(string(event.AttemptID)) ||
		!uuidFormat.MatchString(string(event.AccountID)) || event.OccurredAt.IsZero() ||
		!event.SourceIP.IsValid() || event.SourceIP.Zone() != "" {
		return ErrInvalidSignInEvent
	}
	var stay any
	if event.StayID != nil {
		if !uuidFormat.MatchString(string(*event.StayID)) {
			return ErrInvalidSignInEvent
		}
		stay = string(*event.StayID)
	}
	switch event.Outcome {
	case application.UnitSignInSuccess:
		if stay == nil {
			return ErrInvalidSignInEvent
		}
	case application.UnitSignInVacant:
		if stay != nil {
			return ErrInvalidSignInEvent
		}
	case application.UnitSignInDenied, application.UnitSignInVerificationFailed,
		application.UnitSignInVerificationUnavailable, application.UnitSignInOverloaded, application.UnitSignInThrottled:
	default:
		return ErrInvalidSignInEvent
	}
	ip := event.SourceIP.Unmap().String()
	tag, err := writer.Exec(ctx, `INSERT INTO unit_sign_in_events
		(event_id, attempt_id, account_id, stay_id, occurred_at, source_ip, outcome)
		VALUES ($1, $2, $3, $4, $5, $6::inet, $7) ON CONFLICT (attempt_id) DO NOTHING`,
		event.ID, string(event.AttemptID), string(event.AccountID), stay, toPGTime(event.OccurredAt), ip, string(event.Outcome))
	if err != nil || tag.RowsAffected() == 1 {
		return err
	}
	// A second session must not be committed for an already completed attempt.
	if requireNew {
		return ErrSignInEventConflict
	}
	// A retry may reuse the attempt ID. Preserve the original event and reject
	// a conflicting attribution or outcome for that same attempt.
	var matches bool
	err = writer.QueryRow(ctx, `SELECT account_id = $2 AND stay_id IS NOT DISTINCT FROM $3::uuid
		AND source_ip = $4::inet AND outcome = $5 FROM unit_sign_in_events WHERE attempt_id = $1`,
		string(event.AttemptID), string(event.AccountID), stay, ip, string(event.Outcome)).Scan(&matches)
	if err != nil {
		return err
	}
	if !matches {
		return ErrSignInEventConflict
	}
	return nil
}
