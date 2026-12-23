package postgres

import (
	"context"
	"net/netip"
	"time"

	"github.com/Franco-Benites/BH-Lisenhold/backend/internal/identity/application"
)

type ProofLimitStore struct{ attempts *AttemptRepository }

func NewProofLimitStore(attempts *AttemptRepository) *ProofLimitStore {
	return &ProofLimitStore{attempts: attempts}
}

var _ application.ProofLimiter = (*ProofLimitStore)(nil)

func (s *ProofLimitStore) ReserveProof(ctx context.Context, subject []byte, source netip.Addr, now time.Time) (application.ProofReservation, error) {
	admission, err := s.attempts.Admit(ctx, AdmitRequest{
		SourceIP: source, SubjectDigest: subject, Stage: StageFactor, Now: now,
	})
	if err != nil {
		return application.ProofReservation{}, err
	}
	return application.ProofReservation{
		ID: admission.ReservationID, RetryAfter: time.Duration(admission.RetryAfterSeconds) * time.Second,
	}, nil
}

func (s *ProofLimitStore) FailProof(ctx context.Context, subject []byte, id int64, now time.Time) error {
	_, err := s.attempts.RecordFailure(ctx, FailureRequest{
		SubjectDigest: subject, Stage: StageFactor, ReservationID: id, Now: now,
	})
	return err
}

func (s *ProofLimitStore) ReleaseProof(ctx context.Context, id int64) error {
	return s.attempts.ReleaseReservation(ctx, id)
}
