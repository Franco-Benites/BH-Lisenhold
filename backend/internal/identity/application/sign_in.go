package application

import (
	"context"
	"crypto/sha256"
	"errors"
	"net/netip"
	"strings"
	"time"

	"github.com/Franco-Benites/BH-Lisenhold/backend/internal/identity/domain"
)

var (
	ErrInvalidSignIn           = errors.New("invalid sign-in request")
	ErrInvalidCredentials      = errors.New("invalid credentials")
	ErrVerificationFailed      = errors.New("sign-in verification failed")
	ErrVerificationUnavailable = errors.New("sign-in verification unavailable")
	ErrIdentityUnavailable     = errors.New("identity service unavailable")
	ErrTryLater                = errors.New("sign-in temporarily limited")
	ErrWidgetReplay            = errors.New("verification token already used")
)

type SignInLimitError struct{ RetryAfter time.Duration }

func (e *SignInLimitError) Error() string { return ErrTryLater.Error() }
func (e *SignInLimitError) Unwrap() error { return ErrTryLater }

type SignInRequest struct {
	Identifier     string
	Password       []byte
	WidgetToken    string
	ContextBinding []byte
	Source         netip.Addr
}

func (SignInRequest) String() string   { return "SignInRequest{redacted}" }
func (SignInRequest) GoString() string { return "SignInRequest{redacted}" }

type LoginAccount struct {
	ID         string
	Generation int64
	Verifier   PasswordVerifier
	Unit       *UnitLoginSnapshot
}

func (LoginAccount) String() string   { return "LoginAccount{redacted}" }
func (LoginAccount) GoString() string { return "LoginAccount{redacted}" }

type LoginAccounts interface {
	FindLoginAccount(context.Context, domain.Role, string) (LoginAccount, bool, error)
}

type LoginAttempts interface {
	CreateAttempt(context.Context, domain.SignInAttempt) error
	GetAttempt(context.Context, domain.AttemptID) (domain.SignInAttempt, error)
	ReserveWidgetToken(context.Context, domain.AttemptID, []byte, time.Time) (domain.SignInAttempt, error)
	MarkVerified(context.Context, domain.AttemptID, time.Time) (domain.SignInAttempt, error)
	StartChallenge(context.Context, domain.AttemptID, domain.AdministratorID, int64, time.Time, time.Time) (domain.SignInAttempt, error)
	TerminateAttempt(context.Context, domain.AttemptID, domain.AttemptState, time.Time) (domain.SignInAttempt, error)
}

type PasswordAdmission struct {
	ReservationID int64
	RetryAfter    time.Duration
}

type PasswordLimiter interface {
	AdmitPassword(context.Context, []byte, netip.Addr, time.Time) (PasswordAdmission, error)
	FailPassword(context.Context, []byte, int64, time.Time) error
	ReleasePassword(context.Context, int64) error
}

type SignInDependencies struct {
	Accounts      LoginAccounts
	Attempts      LoginAttempts
	Passwords     PasswordCredentials
	Limits        PasswordLimiter
	Widget        SignInVerifier
	Events        UnitSignInRecorder
	DummyVerifier PasswordVerifier
	Clock         Clock
	Random        RandomBytes
}

type SignInService struct{ deps SignInDependencies }

func NewSignInService(d SignInDependencies) (*SignInService, error) {
	if d.Accounts == nil || d.Attempts == nil || d.Passwords == nil || d.Limits == nil ||
		d.Widget == nil || d.Events == nil || len(d.DummyVerifier) == 0 || d.Clock == nil || d.Random == nil {
		return nil, ErrInvalidSignIn
	}
	return &SignInService{deps: d}, nil
}

type verifiedLogin struct {
	attempt domain.SignInAttempt
	account LoginAccount
	found   bool
	request SignInRequest
}

func normalizeLoginIdentifier(role domain.Role, value string) string {
	value = strings.TrimSpace(value)
	if role == domain.RoleAdministrator {
		return strings.ToLower(value)
	}
	return value
}

// prepare is the only password entry point used by either role. It never creates
// a session or exposes a verified credential to callers.
func (s *SignInService) prepare(ctx context.Context, role domain.Role, req SignInRequest) (verifiedLogin, error) {
	identifier := normalizeLoginIdentifier(role, req.Identifier)
	if _, ok := role.WidgetAction(); !ok || identifier == "" || len(identifier) > 256 ||
		len(req.Password) > 1024 ||
		len(req.WidgetToken) > 2048 || len(req.ContextBinding) != 32 ||
		!req.Source.IsValid() || req.Source.Zone() != "" {
		return verifiedLogin{}, ErrInvalidSignIn
	}
	id, err := setupUUID(s.deps.Random)
	if err != nil {
		return verifiedLogin{}, ErrIdentityUnavailable
	}
	account, found, err := s.deps.Accounts.FindLoginAccount(ctx, role, identifier)
	if err != nil {
		return verifiedLogin{}, ErrIdentityUnavailable
	}
	now := s.deps.Clock().UTC()
	attempt, err := domain.NewSignInAttempt(domain.AttemptID(id), req.ContextBinding, role, now, now.Add(domain.AttemptWindow))
	if err != nil {
		return verifiedLogin{}, ErrIdentityUnavailable
	}
	if found {
		attempt.Subject = account.ID
	}
	login := verifiedLogin{attempt: attempt, account: account, found: found, request: req}
	if err := s.deps.Attempts.CreateAttempt(ctx, attempt); err != nil {
		return verifiedLogin{}, s.fail(ctx, login, UnitSignInOverloaded, ErrIdentityUnavailable)
	}
	key := domain.PasswordLimitKey(role, identifier)
	admission, err := s.deps.Limits.AdmitPassword(ctx, key, req.Source, s.deps.Clock().UTC())
	if err != nil {
		return verifiedLogin{}, s.fail(ctx, login, UnitSignInOverloaded, ErrIdentityUnavailable)
	}
	if admission.ReservationID == 0 {
		return verifiedLogin{}, s.fail(ctx, login, UnitSignInThrottled, &SignInLimitError{RetryAfter: admission.RetryAfter})
	}
	release := func() error {
		cleanup, cancel := cleanupContext(ctx)
		defer cancel()
		return s.deps.Limits.ReleasePassword(cleanup, admission.ReservationID)
	}
	if req.WidgetToken == "" {
		if release() != nil {
			return verifiedLogin{}, s.fail(ctx, login, UnitSignInOverloaded, ErrIdentityUnavailable)
		}
		return verifiedLogin{}, s.fail(ctx, login, UnitSignInVerificationFailed, ErrVerificationFailed)
	}
	widgetDigest := sha256.Sum256([]byte("bh-lisenhold:widget:v1:" + req.WidgetToken))
	if _, err := s.deps.Attempts.ReserveWidgetToken(ctx, attempt.ID, widgetDigest[:], s.deps.Clock().UTC()); err != nil {
		if release() != nil {
			return verifiedLogin{}, s.fail(ctx, login, UnitSignInOverloaded, ErrIdentityUnavailable)
		}
		if errors.Is(err, ErrWidgetReplay) {
			return verifiedLogin{}, s.fail(ctx, login, UnitSignInVerificationFailed, ErrVerificationFailed)
		}
		return verifiedLogin{}, s.fail(ctx, login, UnitSignInOverloaded, ErrIdentityUnavailable)
	}
	form := AdministratorSignIn
	if role == domain.RoleUnit {
		form = UnitSignIn
	}
	valid, err := s.deps.Widget.Verify(ctx, attempt.ID, form, req.WidgetToken)
	if err != nil || !valid {
		if release() != nil {
			return verifiedLogin{}, s.fail(ctx, login, UnitSignInOverloaded, ErrIdentityUnavailable)
		}
		if err != nil {
			return verifiedLogin{}, s.fail(ctx, login, UnitSignInVerificationUnavailable, ErrVerificationUnavailable)
		}
		return verifiedLogin{}, s.fail(ctx, login, UnitSignInVerificationFailed, ErrVerificationFailed)
	}
	verified, err := s.deps.Attempts.MarkVerified(ctx, attempt.ID, s.deps.Clock().UTC())
	if err != nil {
		_ = release()
		return verifiedLogin{}, s.fail(ctx, login, UnitSignInOverloaded, ErrIdentityUnavailable)
	}
	login.attempt = verified
	verifier := account.Verifier
	if !found || len(verifier) == 0 {
		verifier = s.deps.DummyVerifier
	}
	valid, err = s.deps.Passwords.Verify(ctx, req.Password, verifier)
	if err != nil {
		_ = release()
		return verifiedLogin{}, s.fail(ctx, login, UnitSignInOverloaded, ErrIdentityUnavailable)
	}
	if !found || len(account.Verifier) == 0 || !valid {
		cleanup, cancel := cleanupContext(ctx)
		err := s.deps.Limits.FailPassword(cleanup, key, admission.ReservationID, s.deps.Clock().UTC())
		cancel()
		if err != nil {
			_ = release()
			return verifiedLogin{}, s.fail(ctx, login, UnitSignInOverloaded, ErrIdentityUnavailable)
		}
		return verifiedLogin{}, s.fail(ctx, login, UnitSignInDenied, ErrInvalidCredentials)
	}
	if err := release(); err != nil {
		return verifiedLogin{}, s.fail(ctx, login, UnitSignInOverloaded, ErrIdentityUnavailable)
	}
	return login, nil
}

func (s *SignInService) unitEvent(login verifiedLogin, outcome UnitSignInOutcome) UnitSignInEvent {
	event := UnitSignInEvent{ID: string(login.attempt.ID), AttemptID: login.attempt.ID,
		AccountID: domain.AccountID(login.account.ID), OccurredAt: s.deps.Clock().UTC(), SourceIP: login.request.Source, Outcome: outcome}
	if login.account.Unit != nil {
		event.CredentialVersion = login.account.Unit.Account.CredentialVersion
	}
	return event
}

func (s *SignInService) fail(ctx context.Context, login verifiedLogin, outcome UnitSignInOutcome, cause error) error {
	cleanup, cancel := cleanupContext(ctx)
	defer cancel()
	state := domain.AttemptDenied
	if errors.Is(cause, ErrIdentityUnavailable) || errors.Is(cause, ErrVerificationUnavailable) {
		state = domain.AttemptUnavailable
	}
	_, terminateErr := s.deps.Attempts.TerminateAttempt(cleanup, login.attempt.ID, state, s.deps.Clock().UTC())
	if login.attempt.Role == domain.RoleUnit && login.found {
		event := s.unitEvent(login, outcome)
		err := s.deps.Events.RecordUnitSignInDecision(cleanup, event)
		if outcome == UnitSignInVacant && errors.Is(err, domain.ErrCredentialMismatch) {
			event.Outcome, cause = UnitSignInDenied, ErrInvalidCredentials
			err = s.deps.Events.RecordUnitSignInDecision(cleanup, event)
		}
		if err != nil {
			return ErrIdentityUnavailable
		}
	}
	if terminateErr != nil {
		return ErrIdentityUnavailable
	}
	return cause
}

// Cleanup may record an already-received outcome after a client disconnects.
// It remains bounded and never creates a session or grants access.
func cleanupContext(ctx context.Context) (context.Context, context.CancelFunc) {
	return context.WithTimeout(context.WithoutCancel(ctx), 3*time.Second)
}
