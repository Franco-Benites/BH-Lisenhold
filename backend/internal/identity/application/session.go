package application

import (
	"context"
	"crypto/subtle"
	"errors"
	"time"

	"github.com/Franco-Benites/BH-Lisenhold/backend/internal/identity/domain"
)

var (
	ErrSessionRequired = errors.New("active session required")
	ErrForbidden       = errors.New("session role is not permitted")
	ErrInvalidCSRF     = errors.New("invalid csrf proof")
)

type SessionSnapshot struct {
	Session       domain.Session
	Scope         domain.UnitScope
	Unit          UnitIdentityView
	IdleExpiresAt *time.Time
	ServerTime    time.Time
}

// SessionStore resolves current account, stay and device state on every read.
// Activity and sign-out also revalidate the session under transaction locks.
type SessionStore interface {
	ResolveSession(context.Context, []byte) (SessionSnapshot, error)
	RecordActivity(context.Context, []byte) (SessionSnapshot, error)
	SignOut(context.Context, []byte) error
}

type SessionService struct{ store SessionStore }

func NewSessionService(store SessionStore) (*SessionService, error) {
	if store == nil {
		return nil, ErrIdentityUnavailable
	}
	return &SessionService{store: store}, nil
}

type CurrentSession struct {
	Role          domain.Role
	Administrator domain.AdministratorPrincipal
	UnitPrincipal domain.UnitPrincipal
	Unit          UnitIdentityView
	CSRF          string
	IdleExpiresAt *time.Time
	ServerTime    time.Time
}

func (CurrentSession) String() string   { return "CurrentSession{redacted}" }
func (CurrentSession) GoString() string { return "CurrentSession{redacted}" }

func sessionDigest(token string) ([]byte, error) {
	digest, err := DigestOpaqueToken(token, "session")
	if err != nil {
		return nil, ErrSessionRequired
	}
	return digest, nil
}

func currentView(token string, snapshot SessionSnapshot) (CurrentSession, error) {
	csrf, binding, err := SessionCSRF(token)
	if err != nil || subtle.ConstantTimeCompare(binding, snapshot.Session.CSRFBinding) != 1 {
		return CurrentSession{}, ErrSessionRequired
	}
	view := CurrentSession{Role: snapshot.Session.Role, CSRF: csrf, IdleExpiresAt: snapshot.IdleExpiresAt,
		ServerTime: snapshot.ServerTime}
	switch snapshot.Session.Role {
	case domain.RoleAdministrator:
		view.Administrator = domain.AdministratorPrincipal{AdministratorID: snapshot.Session.AdminID, SessionID: snapshot.Session.ID}
	case domain.RoleUnit:
		view.Unit = snapshot.Unit
		view.UnitPrincipal = domain.UnitPrincipal{Scope: snapshot.Scope, SessionID: snapshot.Session.ID,
			DeviceLinkID: snapshot.Session.DeviceLinkID, CredentialVersion: snapshot.Session.CredentialVersion}
	default:
		return CurrentSession{}, ErrSessionRequired
	}
	return view, nil
}

// Current is a read and never advances the administrator's idle deadline.
func (s *SessionService) Current(ctx context.Context, token string) (CurrentSession, error) {
	digest, err := sessionDigest(token)
	if err != nil {
		return CurrentSession{}, err
	}
	snapshot, err := s.store.ResolveSession(ctx, digest)
	if err != nil {
		return CurrentSession{}, err
	}
	return currentView(token, snapshot)
}

func (s *SessionService) RequireAdministrator(ctx context.Context, token string) (domain.AdministratorPrincipal, error) {
	view, err := s.Current(ctx, token)
	if err != nil {
		return domain.AdministratorPrincipal{}, err
	}
	if view.Role != domain.RoleAdministrator {
		return domain.AdministratorPrincipal{}, ErrForbidden
	}
	return view.Administrator, nil
}

func (s *SessionService) ResolveCurrentStay(ctx context.Context, token string) (domain.UnitScope, error) {
	view, err := s.Current(ctx, token)
	if err != nil {
		return domain.UnitScope{}, err
	}
	if view.Role != domain.RoleUnit {
		return domain.UnitScope{}, ErrForbidden
	}
	return view.UnitPrincipal.Scope, nil
}

// CheckCSRF checks a submitted token against the already resolved session.
func CheckCSRF(view CurrentSession, submitted string) error {
	if submitted == "" || subtle.ConstantTimeCompare([]byte(view.CSRF), []byte(submitted)) != 1 {
		return ErrInvalidCSRF
	}
	return nil
}

func (s *SessionService) RecordAdministratorAction(ctx context.Context, token string) (CurrentSession, error) {
	if _, err := s.RequireAdministrator(ctx, token); err != nil {
		return CurrentSession{}, err
	}
	digest, err := sessionDigest(token)
	if err != nil {
		return CurrentSession{}, err
	}
	snapshot, err := s.store.RecordActivity(ctx, digest)
	if err != nil {
		return CurrentSession{}, err
	}
	return currentView(token, snapshot)
}

func (s *SessionService) SignOut(ctx context.Context, token string) error {
	digest, err := sessionDigest(token)
	if err != nil {
		return err
	}
	return s.store.SignOut(ctx, digest)
}
