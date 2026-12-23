package application

import (
	"context"
	"encoding/hex"
	"errors"
	"testing"
	"time"

	"github.com/Franco-Benites/BH-Lisenhold/backend/internal/identity/domain"
)

type testSessionStore struct {
	now      *time.Time
	sessions map[string]SessionSnapshot
}

func (s *testSessionStore) ResolveSession(_ context.Context, digest []byte) (SessionSnapshot, error) {
	snapshot, ok := s.sessions[hex.EncodeToString(digest)]
	if !ok || snapshot.Session.RevokedAt != nil {
		return SessionSnapshot{}, ErrSessionRequired
	}
	if snapshot.Session.Role == domain.RoleAdministrator {
		if err := snapshot.Session.CheckAdministratorAccess(*s.now); err != nil {
			return SessionSnapshot{}, ErrSessionRequired
		}
		deadline, _ := snapshot.Session.IdleExpiresAt()
		snapshot.IdleExpiresAt = &deadline
	}
	snapshot.ServerTime = *s.now
	return snapshot, nil
}
func (s *testSessionStore) RecordActivity(ctx context.Context, digest []byte) (SessionSnapshot, error) {
	state, err := s.ResolveSession(ctx, digest)
	if err != nil {
		return SessionSnapshot{}, err
	}
	state.Session, err = state.Session.RecordAdministratorAction(*s.now)
	if err != nil {
		return SessionSnapshot{}, err
	}
	s.sessions[hex.EncodeToString(digest)] = state
	return s.ResolveSession(ctx, digest)
}
func (s *testSessionStore) SignOut(ctx context.Context, digest []byte) error {
	state, err := s.ResolveSession(ctx, digest)
	if err != nil {
		return err
	}
	state.Session, err = state.Session.Revoke("sign_out", *s.now)
	if err == nil {
		s.sessions[hex.EncodeToString(digest)] = state
	}
	return err
}

func testBrowserSession(t *testing.T, store *testSessionStore, role domain.Role) string {
	t.Helper()
	token, digest, err := NewOpaqueToken(CryptoRandom, "session")
	if err != nil {
		t.Fatal(err)
	}
	_, binding, err := SessionCSRF(token)
	if err != nil {
		t.Fatal(err)
	}
	var session domain.Session
	scope := domain.UnitScope{UnitID: "unit", AccountID: "account", StayID: "stay"}
	if role == domain.RoleAdministrator {
		session, err = domain.NewAdministratorSession("admin-session", digest, binding, "owner", *store.now)
	} else {
		session, err = domain.NewUnitSession("unit-session", digest, binding, scope, "device", 1, *store.now)
	}
	if err != nil {
		t.Fatal(err)
	}
	store.sessions[hex.EncodeToString(digest)] = SessionSnapshot{Session: session, Scope: scope,
		Unit: UnitIdentityView{Username: "unit-101", Greeting: "Alex"}}
	return token
}

func TestSessionReadsDoNotExtendIdleAndSignOutIsIndependent(t *testing.T) {
	ctx := context.Background()
	start := time.Date(2025, 1, 1, 9, 0, 0, 0, time.UTC)
	now := start
	store := &testSessionStore{now: &now, sessions: map[string]SessionSnapshot{}}
	svc, err := NewSessionService(store)
	if err != nil {
		t.Fatal(err)
	}
	admin := testBrowserSession(t, store, domain.RoleAdministrator)
	unit := testBrowserSession(t, store, domain.RoleUnit)
	now = start.Add(40 * time.Minute)
	view, err := svc.Current(ctx, admin)
	if err != nil || !view.IdleExpiresAt.Equal(start.Add(time.Hour)) {
		t.Fatalf("read: %+v %v", view, err)
	}
	if err := CheckCSRF(view, view.CSRF); err != nil {
		t.Fatal(err)
	}
	if err := CheckCSRF(view, unit); !errors.Is(err, ErrInvalidCSRF) {
		t.Fatal("accepted another token")
	}
	if _, err := svc.RecordAdministratorAction(ctx, admin); err != nil {
		t.Fatal(err)
	}
	now = start.Add(100 * time.Minute)
	if _, err := svc.RequireAdministrator(ctx, admin); !errors.Is(err, ErrSessionRequired) {
		t.Fatalf("idle: %v", err)
	}
	now = start.AddDate(0, 4, 0)
	if _, err := svc.ResolveCurrentStay(ctx, unit); err != nil {
		t.Fatalf("unit: %v", err)
	}
	if _, err := svc.RequireAdministrator(ctx, unit); !errors.Is(err, ErrForbidden) {
		t.Fatalf("role: %v", err)
	}
	if err := svc.SignOut(ctx, unit); err != nil {
		t.Fatal(err)
	}
	if _, err := svc.Current(ctx, unit); !errors.Is(err, ErrSessionRequired) {
		t.Fatalf("signed out: %v", err)
	}
}
