package application

import (
	"context"
	"testing"
	"time"
)

// The session service owns deadline and renewal decisions; its repository is
// supplied by the production implementation. All timestamps are UTC.
func TestIndependentSessionLifetimes(t *testing.T) {
	ctx := context.Background()
	now := time.Date(2025, 1, 1, 9, 0, 0, 0, time.UTC)
	svc := NewSessionService(NewMemorySessionRepository(), func() time.Time { return now })
	admin, err := svc.SignInAdministrator(ctx, "owner")
	if err != nil {
		t.Fatal(err)
	}
	unit, err := svc.SignInUnit(ctx, "unit-101", "device-101")
	if err != nil {
		t.Fatal(err)
	}
	now = now.Add(40 * time.Minute)
	if err := svc.RecordAdministratorAction(ctx, admin); err != nil {
		t.Fatal(err)
	}
	now = time.Date(2025, 1, 1, 10, 39, 59, 0, time.UTC)
	if err := svc.Authorize(ctx, admin); err != nil {
		t.Fatalf("admin before deadline: %v", err)
	}
	if err := svc.Authorize(ctx, unit); err != nil {
		t.Fatalf("unit before deadline: %v", err)
	}
	now = now.Add(time.Second)
	if err := svc.Authorize(ctx, admin); err == nil {
		t.Fatal("administrator remained active at idle deadline")
	}
	if err := svc.Authorize(ctx, unit); err != nil {
		t.Fatalf("administrator expiry affected unit: %v", err)
	}
	now = time.Date(2025, 5, 1, 9, 0, 0, 0, time.UTC)
	if err := svc.Authorize(ctx, unit); err != nil {
		t.Fatalf("unit failed after 120 days: %v", err)
	}
}

func TestUnitProofRenewalAndIndependentRevocation(t *testing.T) {
	ctx := context.Background()
	start := time.Date(2025, 1, 1, 9, 0, 0, 0, time.UTC)
	now := start
	svc := NewSessionService(NewMemorySessionRepository(), func() time.Time { return now })
	unit, err := svc.SignInUnit(ctx, "unit-101", "device-101")
	if err != nil {
		t.Fatal(err)
	}
	// A request on day 399 returns the proof the browser should store.
	now = start.AddDate(0, 0, 399)
	renewed, err := svc.AccessUnit(ctx, unit)
	if err != nil {
		t.Fatal(err)
	}
	if !renewed.ExpiresAt.After(unit.ExpiresAt) {
		t.Fatal("access did not renew local proof")
	}
	now = start.AddDate(0, 0, 401)
	if _, err := svc.AccessUnit(ctx, renewed); err != nil {
		t.Fatalf("renewed proof failed: %v", err)
	}
	if _, err := svc.AccessUnit(ctx, unit); err == nil {
		t.Fatal("unrenewed local proof still accepted")
	}
	// Losing the browser proof must not revoke the underlying server session.
	if err := svc.CheckUnitSession(ctx, unit.SessionID); err != nil {
		t.Fatalf("local expiry ended server session: %v", err)
	}
	admin, err := svc.SignInAdministrator(ctx, "owner")
	if err != nil {
		t.Fatal(err)
	}
	if err := svc.Revoke(ctx, renewed); err != nil {
		t.Fatal(err)
	}
	if _, err := svc.AccessUnit(ctx, renewed); err == nil {
		t.Fatal("revoked unit allowed access")
	}
	if err := svc.Authorize(ctx, admin); err != nil {
		t.Fatalf("unit revocation affected admin: %v", err)
	}
	if err := svc.SignOut(ctx, admin); err != nil {
		t.Fatal(err)
	}
	if err := svc.Authorize(ctx, admin); err == nil {
		t.Fatal("signed-out administrator allowed access")
	}
	unit2, err := svc.SignInUnit(ctx, "unit-101", "device-101")
	if err != nil {
		t.Fatal(err)
	}
	admin2, err := svc.SignInAdministrator(ctx, "owner")
	if err != nil {
		t.Fatal(err)
	}
	if err := svc.SignOut(ctx, unit2); err != nil {
		t.Fatal(err)
	}
	if _, err := svc.AccessUnit(ctx, unit2); err == nil {
		t.Fatal("signed-out unit allowed access")
	}
	if err := svc.Authorize(ctx, admin2); err != nil {
		t.Fatalf("unit sign-out affected admin: %v", err)
	}
}
