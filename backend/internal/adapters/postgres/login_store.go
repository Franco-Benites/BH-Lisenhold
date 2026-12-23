package postgres

import (
	"context"
	"errors"
	"net/netip"
	"time"

	"github.com/Franco-Benites/BH-Lisenhold/backend/internal/identity/application"
	"github.com/Franco-Benites/BH-Lisenhold/backend/internal/identity/domain"
)

// LoginStore joins the account, attempt and admission boundaries for sign-in.
type LoginStore struct {
	factors  *FactorRepository
	units    *UnitIdentityRepository
	attempts *AttemptRepository
}

func NewLoginStore(factors *FactorRepository, units *UnitIdentityRepository, attempts *AttemptRepository) *LoginStore {
	return &LoginStore{factors: factors, units: units, attempts: attempts}
}

var (
	_ application.LoginAccounts   = (*LoginStore)(nil)
	_ application.LoginAttempts   = (*LoginStore)(nil)
	_ application.PasswordLimiter = (*LoginStore)(nil)
)

func (s *LoginStore) FindLoginAccount(ctx context.Context, role domain.Role, identifier string) (application.LoginAccount, bool, error) {
	switch role {
	case domain.RoleAdministrator:
		owner, err := s.factors.GetOwner(ctx)
		if errors.Is(err, ErrOwnerNotFound) {
			return application.LoginAccount{}, false, nil
		}
		if err != nil {
			return application.LoginAccount{}, false, err
		}
		if owner.Email != identifier {
			return application.LoginAccount{}, false, nil
		}
		return application.LoginAccount{ID: string(owner.ID), Generation: owner.ActiveGeneration,
			Verifier: application.PasswordVerifier(owner.PasswordVerifier)}, true, nil
	case domain.RoleUnit:
		unit, found, err := s.units.FindUnitByUsername(ctx, identifier)
		if err != nil || !found {
			return application.LoginAccount{}, found, err
		}
		account := application.LoginAccount{ID: string(unit.Account.ID), Unit: &unit}
		if unit.Credential != nil && unit.Credential.Version == unit.Account.CredentialVersion {
			account.Verifier = application.PasswordVerifier(unit.Credential.PasswordVerifier)
		}
		return account, true, nil
	default:
		return application.LoginAccount{}, false, domain.ErrInvalidAttempt
	}
}

func (s *LoginStore) CreateAttempt(ctx context.Context, attempt domain.SignInAttempt) error {
	return s.attempts.CreateAttempt(ctx, attempt)
}
func (s *LoginStore) GetAttempt(ctx context.Context, id domain.AttemptID) (domain.SignInAttempt, error) {
	a, err := s.attempts.GetAttempt(ctx, id)
	if errors.Is(err, ErrAttemptNotFound) {
		return domain.SignInAttempt{}, domain.ErrInvalidAttempt
	}
	return a, err
}

func (s *LoginStore) ReadOwnerFactors(ctx context.Context, id domain.AdministratorID, generation int64, now time.Time) (domain.OwnerFactorState, error) {
	state, err := s.factors.GetOwnerFactorState(ctx, now)
	if err != nil {
		return domain.OwnerFactorState{}, err
	}
	if state.Admin.ID != id || state.Admin.ActiveGeneration != generation {
		return domain.OwnerFactorState{}, domain.ErrStaleGeneration
	}
	return state, nil
}
func (s *LoginStore) ReserveWidgetToken(ctx context.Context, id domain.AttemptID, digest []byte, now time.Time) (domain.SignInAttempt, error) {
	a, err := s.attempts.ReserveWidgetToken(ctx, id, digest, now)
	if errors.Is(err, ErrWidgetTokenReplayed) {
		return domain.SignInAttempt{}, application.ErrWidgetReplay
	}
	return a, err
}
func (s *LoginStore) MarkVerified(ctx context.Context, id domain.AttemptID, now time.Time) (domain.SignInAttempt, error) {
	return s.attempts.MarkVerified(ctx, id, now)
}
func (s *LoginStore) StartChallenge(ctx context.Context, id domain.AttemptID, admin domain.AdministratorID, generation int64, expires, now time.Time) (domain.SignInAttempt, error) {
	return s.attempts.StartChallenge(ctx, id, admin, generation, expires, now)
}
func (s *LoginStore) TerminateAttempt(ctx context.Context, id domain.AttemptID, state domain.AttemptState, now time.Time) (domain.SignInAttempt, error) {
	return s.attempts.TerminateAttempt(ctx, id, state, now)
}
func (s *LoginStore) AdmitPassword(ctx context.Context, key []byte, source netip.Addr, now time.Time) (application.PasswordAdmission, error) {
	a, err := s.attempts.Admit(ctx, AdmitRequest{SourceIP: source, SubjectDigest: key, Stage: StagePassword, Now: now})
	return application.PasswordAdmission{ReservationID: a.ReservationID, RetryAfter: time.Duration(a.RetryAfterSeconds) * time.Second}, err
}
func (s *LoginStore) FailPassword(ctx context.Context, key []byte, id int64, now time.Time) error {
	_, err := s.attempts.RecordFailure(ctx, FailureRequest{SubjectDigest: key, Stage: StagePassword, ReservationID: id, Now: now})
	return err
}
func (s *LoginStore) ReleasePassword(ctx context.Context, id int64) error {
	return s.attempts.ReleaseReservation(ctx, id)
}
