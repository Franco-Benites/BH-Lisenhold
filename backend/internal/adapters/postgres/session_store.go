package postgres

import (
	"context"
	"errors"

	"github.com/Franco-Benites/BH-Lisenhold/backend/internal/identity/application"
	"github.com/Franco-Benites/BH-Lisenhold/backend/internal/identity/domain"
)

type SessionStore struct{ sessions *SessionRepository }

func NewSessionStore(sessions *SessionRepository) *SessionStore {
	return &SessionStore{sessions: sessions}
}

var _ application.SessionStore = (*SessionStore)(nil)

func sessionError(err error) error {
	switch {
	case err == nil:
		return nil
	case errors.Is(err, ErrSessionNotFound), errors.Is(err, ErrInvalidTokenDigest),
		errors.Is(err, domain.ErrInvalidSession), errors.Is(err, domain.ErrSessionExpired),
		errors.Is(err, domain.ErrSessionRevoked), errors.Is(err, domain.ErrStayMismatch),
		errors.Is(err, domain.ErrCredentialMismatch), errors.Is(err, domain.ErrDeviceIneligible):
		return application.ErrSessionRequired
	case errors.Is(err, ErrSessionScopeMismatch):
		return application.ErrForbidden
	default:
		return err
	}
}

func sessionSnapshot(s ActiveSessionState) application.SessionSnapshot {
	return application.SessionSnapshot{Session: s.Session, Scope: s.Scope,
		Unit:          application.UnitIdentityView{Username: s.Username, Greeting: s.OccupantName},
		IdleExpiresAt: s.IdleExpiresAt, ServerTime: s.ServerTime}
}

func (s *SessionStore) ResolveSession(ctx context.Context, digest []byte) (application.SessionSnapshot, error) {
	state, err := s.sessions.ResolveSessionByTokenDigest(ctx, digest)
	if err != nil {
		return application.SessionSnapshot{}, sessionError(err)
	}
	return sessionSnapshot(state), nil
}

func (s *SessionStore) RecordActivity(ctx context.Context, digest []byte) (application.SessionSnapshot, error) {
	state, err := s.sessions.RecordAdministratorAction(ctx, digest)
	if err != nil {
		return application.SessionSnapshot{}, sessionError(err)
	}
	return sessionSnapshot(state), nil
}

func (s *SessionStore) SignOut(ctx context.Context, digest []byte) error {
	_, err := s.sessions.SignOutSession(ctx, digest, "sign_out")
	return sessionError(err)
}
