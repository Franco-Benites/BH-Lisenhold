package postgres

import (
	"context"
	"errors"
	"time"

	"github.com/Franco-Benites/BH-Lisenhold/backend/internal/identity/application"
	"github.com/Franco-Benites/BH-Lisenhold/backend/internal/identity/domain"
)

// OwnerEnrollmentStore exposes the factor repository through application ports.
type OwnerEnrollmentStore struct{ factors *FactorRepository }

// factorError translates persistence conflicts into the application contract.
func factorError(err error) error {
	switch {
	case err == nil:
		return nil
	case errors.Is(err, ErrOwnerAlreadyExists):
		return application.ErrOwnerAlreadyConfigured
	case errors.Is(err, ErrStaleEnrollment), errors.Is(err, ErrEnrollmentNotFound),
		errors.Is(err, domain.ErrPendingExists), errors.Is(err, domain.ErrStaleGeneration),
		errors.Is(err, domain.ErrEnrollmentExpired):
		return application.ErrStaleReplacement
	case errors.Is(err, ErrEnrollmentContextMismatch), errors.Is(err, ErrReplacementProofNotFound),
		errors.Is(err, ErrReplacementProofInvalid), errors.Is(err, ErrReplacementProofUsed),
		errors.Is(err, ErrReplacementProofExpired):
		return application.ErrInvalidReplacement
	default:
		return sessionError(err)
	}
}

func NewOwnerEnrollmentStore(factors *FactorRepository) *OwnerEnrollmentStore {
	return &OwnerEnrollmentStore{factors: factors}
}

var _ application.InitialOwnerStore = (*OwnerEnrollmentStore)(nil)

func (s *OwnerEnrollmentStore) OwnerExists(ctx context.Context) (bool, error) {
	_, err := s.factors.GetOwner(ctx)
	if errors.Is(err, ErrOwnerNotFound) {
		return false, nil
	}
	return err == nil, err
}

func (s *OwnerEnrollmentStore) BeginInitial(ctx context.Context, req application.InitialEnrollment) (domain.Enrollment, error) {
	view, err := s.factors.BeginAuthorizedInitialEnrollment(ctx, BeginInitialEnrollmentRequest{
		ID: req.ID, Subject: req.Subject, PendingEncryptedSeed: req.PendingEncryptedSeed,
		ProofBinding: req.ProofBinding, CreatedAt: req.CreatedAt, ExpiresAt: req.ExpiresAt,
	}, req.AuthorizationExpiresAt)
	return view, factorError(err)
}

func (s *OwnerEnrollmentStore) GetEnrollment(ctx context.Context, id domain.EnrollmentID) (domain.Enrollment, error) {
	view, err := s.factors.GetEnrollment(ctx, id)
	return view, factorError(err)
}

func (s *OwnerEnrollmentStore) ExpireInitial(ctx context.Context, id domain.EnrollmentID, now time.Time) error {
	_, err := s.factors.ExpireEnrollment(ctx, id, now)
	return factorError(err)
}

func (s *OwnerEnrollmentStore) ActivateInitial(ctx context.Context, req application.InitialActivation) error {
	_, _, err := s.factors.ActivateInitialOwnerFresh(ctx, ActivateInitialOwnerRequest{
		EnrollmentID: req.EnrollmentID, Subject: req.Subject, ProofBinding: req.ProofBinding,
		Email: req.Email, PasswordVerifier: req.PasswordVerifier, ActivationStep: req.ActivationStep,
		RecoveryCodes: req.RecoveryCodes, Now: req.Now,
	})
	return factorError(err)
}
