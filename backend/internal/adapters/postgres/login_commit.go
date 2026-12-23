package postgres

import (
	"context"
	"crypto/subtle"
	"errors"
	"time"

	"github.com/Franco-Benites/BH-Lisenhold/backend/internal/identity/application"
	"github.com/Franco-Benites/BH-Lisenhold/backend/internal/identity/domain"
	"github.com/jackc/pgx/v5"
)

// LoginCommitStore joins proof consumption, session creation, and audit writes.
type LoginCommitStore struct {
	factors  *FactorRepository
	sessions *SessionRepository
	attempts *AttemptRepository
	units    *UnitIdentityRepository
}

func NewLoginCommitStore(f *FactorRepository, s *SessionRepository, a *AttemptRepository, u *UnitIdentityRepository) *LoginCommitStore {
	return &LoginCommitStore{factors: f, sessions: s, attempts: a, units: u}
}

var _ application.LoginCommitter = (*LoginCommitStore)(nil)

// completeAttemptTx verifies the binding and samples time after locking the attempt.
func (s *LoginCommitStore) completeAttemptTx(ctx context.Context, tx pgx.Tx, id domain.AttemptID, binding []byte,
	role domain.Role, subject string, generation int64) (time.Time, error) {
	row, err := scanAttemptRow(tx.QueryRow(ctx, `SELECT `+attemptSelectColumns+`
		FROM sign_in_attempts WHERE attempt_id = $1 FOR UPDATE`, string(id)))
	if errors.Is(err, pgx.ErrNoRows) {
		return time.Time{}, application.ErrInvalidChallenge
	}
	if err != nil {
		return time.Time{}, err
	}
	a, err := restoreAttempt(row)
	if err != nil {
		return time.Time{}, err
	}
	if a.Role != role || a.Subject != subject || a.Generation != generation ||
		subtle.ConstantTimeCompare(a.PreAuthenticationBinding, binding) != 1 {
		return time.Time{}, application.ErrInvalidChallenge
	}
	now := s.factors.currentTime()
	if _, err := a.CompleteSuccess(now); err != nil {
		return time.Time{}, application.ErrInvalidChallenge
	}
	_, err = tx.Exec(ctx, "UPDATE sign_in_attempts SET state = 'success' WHERE attempt_id = $1", string(id))
	return now, err
}

func (s *LoginCommitStore) CompleteOwner(ctx context.Context, req application.OwnerCompletion) (time.Time, error) {
	var issuedAt time.Time
	var complete func(context.Context, pgx.Tx) error
	complete = func(ctx context.Context, tx pgx.Tx) error {
		now, err := s.completeAttemptTx(ctx, tx, req.AttemptID, req.ContextBinding, domain.RoleAdministrator, string(req.AdminID), req.Generation)
		if err != nil {
			return err
		}
		if req.Method == "totp" {
			if err := domain.CheckTOTPStep(now, req.Step, req.Step-1); err != nil {
				return application.ErrFactorRejected
			}
		}
		session, err := s.sessions.CreateAdministratorSessionTx(ctx, tx, CreateAdminSessionRequest{
			SessionID: req.Session.ID, TokenDigest: req.Session.TokenDigest, CSRFBinding: req.Session.CSRFBinding,
			AdminID: req.AdminID, ExpectedGeneration: req.Generation, IssuedAt: now,
		})
		if err != nil {
			return err
		}
		issuedAt = session.IssuedAt
		_, err = s.factors.IssueReplacementProofTx(ctx, tx, IssueReplacementProofRequest{
			ProofDigest: req.ReplacementDigest, AdminID: req.AdminID, SessionID: session.ID,
			Generation: req.Generation, IssuedAt: session.IssuedAt,
		})
		return err
	}
	now := s.factors.currentTime()
	var err error
	switch req.Method {
	case "totp":
		_, err = s.factors.ConsumeTOTPStepWithTx(ctx, ConsumeTOTPStepRequest{
			AdminID: req.AdminID, ExpectedGeneration: req.Generation, MatchedStep: req.Step, Now: now,
		}, func(ctx context.Context, tx pgx.Tx, _ domain.Authenticator) error { return complete(ctx, tx) })
	case "recovery":
		_, err = s.factors.ConsumeRecoveryCodeWithTx(ctx, ConsumeRecoveryCodeRequest{
			AdminID: req.AdminID, ExpectedGeneration: req.Generation, SetID: req.SetID, Slot: req.Slot, Now: now,
		}, func(ctx context.Context, tx pgx.Tx, _ RecoveryConsumeResult) error { return complete(ctx, tx) })
	default:
		return time.Time{}, application.ErrInvalidChallenge
	}
	if errors.Is(err, domain.ErrInvalidTOTPStep) || errors.Is(err, domain.ErrRecoveryCodeUsed) ||
		errors.Is(err, domain.ErrRecoveryCodeNotFound) {
		return time.Time{}, application.ErrFactorRejected
	}
	if errors.Is(err, domain.ErrStaleGeneration) || errors.Is(err, ErrOwnerNotFound) {
		return time.Time{}, application.ErrInvalidChallenge
	}
	if err != nil {
		return time.Time{}, err
	}
	return issuedAt, nil
}

func (s *LoginCommitStore) CompleteUnit(ctx context.Context, req application.UnitCompletion) (application.UnitIdentityView, error) {
	if req.StayID == "" || req.Event.AccountID != req.AccountID || req.Event.StayID == nil || *req.Event.StayID != req.StayID {
		return application.UnitIdentityView{}, domain.ErrInvalidSession
	}
	var result application.UnitIdentityView
	err := withinTx(ctx, s.sessions.pool, pgx.ReadWrite, func(tx pgx.Tx) error {
		session, err := s.sessions.SignInUnitTx(ctx, tx, UnitSignInRequest{
			SessionID: req.Session.ID, TokenDigest: req.Session.TokenDigest, CSRFBinding: req.Session.CSRFBinding,
			AccountID: req.AccountID, ExpectedCredentialVersion: req.CredentialVersion, ExpectedStayID: req.StayID,
			DeviceLinkID: req.DeviceLinkID, ClientHandleDigest: req.ClientDigest, DeviceLabel: req.DeviceLabel,
		})
		if err != nil {
			return err
		}
		if _, err := s.completeAttemptTx(ctx, tx, req.AttemptID, req.ContextBinding, domain.RoleUnit, string(req.AccountID), 0); err != nil {
			return err
		}
		req.Event.OccurredAt = session.Session.IssuedAt
		if err := s.units.RecordUnitSignInTx(ctx, tx, req.Event); err != nil {
			return err
		}
		result = application.UnitIdentityView{Username: session.Username, Greeting: session.OccupantName}
		return nil
	})
	if errors.Is(err, ErrUnitVacant) || errors.Is(err, application.ErrInvalidChallenge) {
		return application.UnitIdentityView{}, domain.ErrCredentialMismatch
	}
	return result, err
}

func (s *LoginCommitStore) CheckVacantUnit(ctx context.Context, id domain.AccountID, version int) error {
	return withinTx(ctx, s.sessions.pool, pgx.ReadWrite, func(tx pgx.Tx) error {
		account, err := lockUnitAccountTx(ctx, tx, id)
		if err != nil {
			return err
		}
		if account.CredentialVersion != version {
			return domain.ErrCredentialMismatch
		}
		_, err = lockOpenStayTx(ctx, tx, id)
		if errors.Is(err, ErrUnitVacant) {
			return application.ErrUnitVacant
		}
		if err != nil {
			return err
		}
		return domain.ErrCredentialMismatch
	})
}
