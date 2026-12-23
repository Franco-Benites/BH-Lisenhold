package postgres

import (
	"context"
	"time"

	"github.com/Franco-Benites/BH-Lisenhold/backend/internal/identity/application"
	"github.com/Franco-Benites/BH-Lisenhold/backend/internal/identity/domain"
)

type OwnerReplacementStore struct {
	factors  *FactorRepository
	sessions *SessionRepository
}

func NewOwnerReplacementStore(factors *FactorRepository, sessions *SessionRepository) *OwnerReplacementStore {
	return &OwnerReplacementStore{factors: factors, sessions: sessions}
}

var _ application.ReplacementStore = (*OwnerReplacementStore)(nil)

func (s *OwnerReplacementStore) ResolveOwner(ctx context.Context, digest []byte) (application.OwnerActor, error) {
	state, err := s.sessions.ResolveSessionByTokenDigest(ctx, digest)
	if err != nil {
		return application.OwnerActor{}, sessionError(err)
	}
	if state.Session.Role != domain.RoleAdministrator {
		return application.OwnerActor{}, application.ErrForbidden
	}
	return application.OwnerActor{AdminID: state.Session.AdminID, SessionID: state.Session.ID}, nil
}

func (s *OwnerReplacementStore) FactorStatus(ctx context.Context, actor application.OwnerActor) (application.FactorStatus, string, error) {
	owner, err := s.factors.GetOwner(ctx)
	if err != nil {
		return application.FactorStatus{}, "", err
	}
	status, err := s.factors.GetActiveGenerationStatus(ctx)
	if err != nil {
		return application.FactorStatus{}, "", err
	}
	if owner.ID != actor.AdminID || status.AdminID != actor.AdminID {
		return application.FactorStatus{}, "", domain.ErrInvalidSession
	}
	return application.FactorStatus{Generation: status.Generation, RemainingCodes: status.RemainingCodes}, owner.Email, nil
}

func (s *OwnerReplacementStore) GetEnrollment(ctx context.Context, id domain.EnrollmentID) (domain.Enrollment, error) {
	view, err := s.factors.GetEnrollment(ctx, id)
	return view, factorError(err)
}

func (s *OwnerReplacementStore) CleanupExpiredEnrollments(ctx context.Context) error {
	return s.factors.CleanupExpiredEnrollments(ctx)
}

func (s *OwnerReplacementStore) BeginReplacement(ctx context.Context, req application.ReplacementStart) error {
	_, err := s.factors.BeginReplacementEnrollmentFresh(ctx, BeginReplacementEnrollmentRequest{
		ID: req.ID, AdminID: req.Actor.AdminID, SessionID: req.Actor.SessionID, ExpectedGeneration: req.Generation,
		ProofDigest: req.ProofDigest, PendingEncryptedSeed: req.Seed, ProofBinding: req.Binding,
		CreatedAt: req.CreatedAt, ExpiresAt: req.ExpiresAt,
	})
	return factorError(err)
}

func (s *OwnerReplacementStore) ConfirmReplacement(ctx context.Context, req application.ReplacementConfirmation) error {
	_, err := s.factors.ConfirmReplacementEnrollment(ctx, ConfirmReplacementRequest{
		EnrollmentID: req.ID, AdminID: req.Actor.AdminID, SessionID: req.Actor.SessionID,
		ExpectedGeneration: req.Generation, ProofBinding: req.Binding, ActivationStep: req.Step,
		RecoveryCodes: req.Codes, Now: req.Now,
	})
	return factorError(err)
}

func (s *OwnerReplacementStore) CancelReplacement(ctx context.Context, req application.ReplacementCancellation) error {
	_, err := s.factors.CancelReplacementEnrollmentFresh(ctx, CancelReplacementRequest{
		EnrollmentID: req.ID, AdminID: req.Actor.AdminID, SessionID: req.Actor.SessionID,
		ExpectedGeneration: req.Generation, ProofBinding: req.Binding, Now: req.Now,
	})
	return factorError(err)
}

func (s *OwnerReplacementStore) ExpireEnrollment(ctx context.Context, id domain.EnrollmentID, now time.Time) error {
	_, err := s.factors.ExpireEnrollment(ctx, id, now)
	return factorError(err)
}
