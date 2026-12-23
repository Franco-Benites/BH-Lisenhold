//go:build integration

package postgres

import (
	"errors"
	"net/netip"
	"testing"
	"time"

	"github.com/jackc/pgx/v5"

	"github.com/Franco-Benites/BH-Lisenhold/backend/internal/identity/application"
	"github.com/Franco-Benites/BH-Lisenhold/backend/internal/identity/domain"
)

func TestUnitIdentityRepositoryReadsCurrentAccountAndStay(t *testing.T) {
	start := time.Date(2026, 12, 16, 9, 0, 0, 0, time.UTC)
	ctx, db, _, _ := sessionFixture(t, start)
	seedSessionUnitsAndOwner(t, ctx, db, start)
	repo, err := NewUnitIdentityRepository(db.Pool)
	mustNoErr(t, err)

	current, found, err := repo.FindUnitByUsername(ctx, "PROP001-DEP101")
	mustNoErr(t, err)
	if !found || current.Account.ID != sessionTestAccount101 || current.Credential == nil ||
		current.Credential.Version != 1 || current.Stay == nil || current.Stay.ID != sessionTestStay101A {
		t.Fatal("current account, credential and stay were not returned together")
	}
	byID, found, err := repo.FindUnitByID(ctx, sessionTestAccount101)
	mustNoErr(t, err)
	if !found || byID.Account != current.Account || byID.Stay == nil || byID.Stay.ID != current.Stay.ID {
		t.Fatal("account lookup by ID differs from username lookup")
	}
	if _, found, err := repo.FindUnitByUsername(ctx, "UNKNOWN"); err != nil || found {
		t.Fatalf("unknown account found=%t err=%v", found, err)
	}

	unitID, accountID := syntheticUUID(t), domain.AccountID(syntheticUUID(t))
	_, err = db.Pool.Exec(ctx, "INSERT INTO rental_units (id) VALUES ($1)", unitID)
	mustNoErr(t, err)
	_, err = db.Pool.Exec(ctx, `INSERT INTO unit_accounts (account_id, unit_id, username, credential_version, created_at)
		VALUES ($1, $2, 'PROP001-DEP103', 0, $3)`, string(accountID), unitID, start)
	mustNoErr(t, err)
	vacant, found, err := repo.FindUnitByID(ctx, accountID)
	mustNoErr(t, err)
	if !found || vacant.Account.ID != accountID || vacant.Credential != nil || vacant.Stay != nil {
		t.Fatal("unassigned account must remain identifiable without a credential or stay")
	}
	mustNoErr(t, db.WithinTx(ctx, func(tx pgx.Tx) error {
		closeStayForTestTx(t, ctx, tx, sessionTestAccount101, sessionTestStay101A, 1, 2, start.Add(time.Hour), "2026-12-16")
		return nil
	}))
	closed, found, err := repo.FindUnitByUsername(ctx, "PROP001-DEP101")
	mustNoErr(t, err)
	if !found || closed.Stay != nil || closed.Credential == nil || closed.Credential.Version != 2 ||
		closed.Credential.PasswordVerifier == current.Credential.PasswordVerifier {
		t.Fatal("closed stays and retired credentials must be excluded from the current snapshot")
	}
	event := application.UnitSignInEvent{
		ID: syntheticUUID(t), AttemptID: domain.AttemptID(syntheticUUID(t)), AccountID: sessionTestAccount101,
		OccurredAt: start.Add(time.Hour), SourceIP: netip.MustParseAddr("192.0.2.101"), Outcome: application.UnitSignInVacant,
	}
	mustNoErr(t, repo.RecordUnitSignIn(ctx, event))
	stay := sessionTestStay101A
	event.ID, event.AttemptID, event.StayID = syntheticUUID(t), domain.AttemptID(syntheticUUID(t)), &stay
	if err := repo.RecordUnitSignIn(ctx, event); !errors.Is(err, ErrInvalidSignInEvent) {
		t.Fatalf("vacant event with stay = %v, want invalid event", err)
	}
}

func TestUnitSignInEventsCommitWithSessionAndDeduplicateByAttempt(t *testing.T) {
	start := time.Date(2026, 12, 16, 9, 0, 0, 0, time.UTC)
	ctx, db, sessions, _ := sessionFixture(t, start)
	seedSessionUnitsAndOwner(t, ctx, db, start)
	repo, err := NewUnitIdentityRepository(db.Pool)
	mustNoErr(t, err)
	stay := sessionTestStay101A
	event := application.UnitSignInEvent{
		ID: syntheticUUID(t), AttemptID: domain.AttemptID(syntheticUUID(t)),
		AccountID: sessionTestAccount101, StayID: &stay, OccurredAt: start,
		SourceIP: netip.MustParseAddr("192.0.2.101"), Outcome: application.UnitSignInSuccess,
	}
	req := UnitSignInRequest{
		SessionID: domain.SessionID(syntheticUUID(t)), TokenDigest: mustTokenDigest(t, "event-session"),
		CSRFBinding: syntheticDigest("event-csrf"), AccountID: sessionTestAccount101,
		ExpectedCredentialVersion: 1, DeviceLinkID: domain.DeviceLinkID(syntheticUUID(t)),
		ClientHandleDigest: mustHandleDigest(t, "event-handle"), DeviceLabel: "Phone",
	}
	rollback := errors.New("synthetic rollback")
	err = db.WithinTx(ctx, func(tx pgx.Tx) error {
		if _, err := sessions.SignInUnitTx(ctx, tx, req); err != nil {
			return err
		}
		if err := repo.RecordUnitSignInTx(ctx, tx, event); err != nil {
			return err
		}
		return rollback
	})
	if !errors.Is(err, rollback) {
		t.Fatalf("transaction error = %v", err)
	}
	var count int
	mustNoErr(t, db.Pool.QueryRow(ctx, "SELECT count(*) FROM unit_sign_in_events").Scan(&count))
	if count != 0 {
		t.Fatal("rolled back event persisted")
	}
	mustNoErr(t, db.Pool.QueryRow(ctx, "SELECT count(*) FROM sessions").Scan(&count))
	if count != 0 {
		t.Fatal("rolled back session persisted")
	}
	mustNoErr(t, db.WithinTx(ctx, func(tx pgx.Tx) error {
		if _, err := sessions.SignInUnitTx(ctx, tx, req); err != nil {
			return err
		}
		return repo.RecordUnitSignInTx(ctx, tx, event)
	}))
	event.ID = syntheticUUID(t)
	if err := repo.RecordUnitSignIn(ctx, event); !errors.Is(err, ErrInvalidSignInEvent) {
		t.Fatalf("standalone success = %v, want invalid event", err)
	}
	err = db.WithinTx(ctx, func(tx pgx.Tx) error {
		return repo.RecordUnitSignInTx(ctx, tx, event)
	})
	if !errors.Is(err, ErrSignInEventConflict) {
		t.Fatalf("repeated success = %v, want conflict", err)
	}
	event.Outcome = application.UnitSignInDenied
	event.ID, event.AttemptID = syntheticUUID(t), domain.AttemptID(syntheticUUID(t))
	mustNoErr(t, repo.RecordUnitSignIn(ctx, event))
	event.ID = syntheticUUID(t)
	mustNoErr(t, repo.RecordUnitSignIn(ctx, event))
	other := event
	other.Outcome = application.UnitSignInThrottled
	if err := repo.RecordUnitSignIn(ctx, other); !errors.Is(err, ErrSignInEventConflict) {
		t.Fatalf("conflicting attempt outcome = %v, want conflict", err)
	}
	mustNoErr(t, db.Pool.QueryRow(ctx, "SELECT count(*) FROM unit_sign_in_events").Scan(&count))
	if count != 2 {
		t.Fatalf("events = %d, want two distinct attempts", count)
	}
}

func TestUnitSignInEventsPreserveTerminalDenialsAndAttribution(t *testing.T) {
	start := time.Date(2026, 12, 16, 9, 0, 0, 0, time.UTC)
	ctx, db, _, _ := sessionFixture(t, start)
	seedSessionUnitsAndOwner(t, ctx, db, start)
	repo, err := NewUnitIdentityRepository(db.Pool)
	mustNoErr(t, err)
	stay := sessionTestStay101A
	for _, outcome := range []application.UnitSignInOutcome{
		application.UnitSignInDenied, application.UnitSignInVerificationFailed,
		application.UnitSignInVerificationUnavailable, application.UnitSignInOverloaded,
		application.UnitSignInThrottled,
	} {
		event := application.UnitSignInEvent{
			ID: syntheticUUID(t), AttemptID: domain.AttemptID(syntheticUUID(t)),
			AccountID: sessionTestAccount101, StayID: &stay, OccurredAt: start,
			SourceIP: netip.MustParseAddr("192.0.2.101"), Outcome: outcome,
		}
		mustNoErr(t, repo.RecordUnitSignIn(ctx, event))
		originalID := event.ID
		event.ID, event.OccurredAt = syntheticUUID(t), start.Add(time.Minute)
		mustNoErr(t, repo.RecordUnitSignIn(ctx, event))
		var id string
		var occurred time.Time
		mustNoErr(t, db.Pool.QueryRow(ctx, `SELECT event_id::text, occurred_at FROM unit_sign_in_events WHERE attempt_id=$1`, string(event.AttemptID)).Scan(&id, &occurred))
		if id != originalID || !occurred.Equal(start) {
			t.Fatalf("retry changed original event %s", outcome)
		}
	}
	var count int
	mustNoErr(t, db.Pool.QueryRow(ctx, "SELECT count(*) FROM unit_sign_in_events").Scan(&count))
	if count != 5 {
		t.Fatalf("events = %d, want 5", count)
	}
	foreign := application.UnitSignInEvent{
		ID: syntheticUUID(t), AttemptID: domain.AttemptID(syntheticUUID(t)),
		AccountID: sessionTestAccount102, StayID: &stay, OccurredAt: start,
		SourceIP: netip.MustParseAddr("192.0.2.101"), Outcome: application.UnitSignInDenied,
	}
	if err := repo.RecordUnitSignIn(ctx, foreign); err == nil {
		t.Fatal("another account's stay was accepted")
	}
}
