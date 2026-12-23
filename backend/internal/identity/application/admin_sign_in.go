package application

import (
	"context"
	"crypto/sha256"
	"crypto/subtle"
	"errors"
	"net/netip"
	"time"

	"github.com/Franco-Benites/BH-Lisenhold/backend/internal/identity/domain"
)

type AdministratorChallenge struct {
	AttemptID domain.AttemptID
	ExpiresAt time.Time
}

type FactorSubmission struct {
	AttemptID      domain.AttemptID
	ContextBinding []byte
	Method, Code   string
	Source         netip.Addr
}

func (FactorSubmission) String() string   { return "FactorSubmission{redacted}" }
func (FactorSubmission) GoString() string { return "FactorSubmission{redacted}" }

// CompleteAdministrator consumes a bound challenge and one current factor.
func (s *AuthenticationService) CompleteAdministrator(ctx context.Context, req FactorSubmission) (BrowserSession, error) {
	if !setupValidUUID(string(req.AttemptID)) || len(req.ContextBinding) != 32 || len(req.Code) > 256 ||
		!req.Source.IsValid() || req.Source.Zone() != "" {
		return BrowserSession{}, ErrInvalidSignIn
	}
	attempt, err := s.deps.Attempts.GetAttempt(ctx, req.AttemptID)
	if err != nil && !errors.Is(err, domain.ErrInvalidAttempt) {
		return BrowserSession{}, ErrIdentityUnavailable
	}
	bound := err == nil && attempt.Role == domain.RoleAdministrator &&
		subtle.ConstantTimeCompare(attempt.PreAuthenticationBinding, req.ContextBinding) == 1 &&
		attempt.State == domain.AttemptChallenge
	key := sha256.Sum256([]byte("bh-lisenhold:invalid-owner-challenge:v1"))
	subject := key[:]
	if bound {
		subject = OwnerFactorLimitKey(domain.AdministratorID(attempt.Subject))
	}
	reservation, err := s.completion.Limits.ReserveProof(ctx, subject, req.Source, s.deps.Clock().UTC())
	if err != nil {
		return BrowserSession{}, ErrIdentityUnavailable
	}
	if reservation.ID == 0 {
		if bound {
			cleanup, cancel := cleanupContext(ctx)
			_, _ = s.deps.Attempts.TerminateAttempt(cleanup, attempt.ID, domain.AttemptDenied, s.deps.Clock().UTC())
			cancel()
		}
		return BrowserSession{}, &SignInLimitError{RetryAfter: reservation.RetryAfter}
	}
	release := func() {
		cleanup, cancel := cleanupContext(ctx)
		defer cancel()
		_ = s.completion.Limits.ReleaseProof(cleanup, reservation.ID)
	}
	end := func(target domain.AttemptState) {
		if bound {
			cleanup, cancel := cleanupContext(ctx)
			defer cancel()
			_, _ = s.deps.Attempts.TerminateAttempt(cleanup, attempt.ID, target, s.deps.Clock().UTC())
		}
	}
	reject := func() (BrowserSession, error) {
		cleanup, cancel := cleanupContext(ctx)
		err := s.completion.Limits.FailProof(cleanup, subject, reservation.ID, s.deps.Clock().UTC())
		cancel()
		if err != nil {
			release()
			end(domain.AttemptUnavailable)
			return BrowserSession{}, ErrIdentityUnavailable
		}
		end(domain.AttemptDenied)
		return BrowserSession{}, ErrFactorRejected
	}
	now := s.deps.Clock().UTC()
	if !bound {
		release()
		return BrowserSession{}, ErrInvalidChallenge
	}
	if !now.Before(attempt.ExpiresAt) {
		release()
		end(domain.AttemptExpired)
		return BrowserSession{}, ErrInvalidChallenge
	}
	admin := domain.AdministratorID(attempt.Subject)
	state, err := s.completion.Factors.ReadOwnerFactors(ctx, admin, attempt.Generation, now)
	if errors.Is(err, domain.ErrStaleGeneration) {
		release()
		end(domain.AttemptDenied)
		return BrowserSession{}, ErrInvalidChallenge
	}
	if err != nil || state.Active == nil {
		release()
		end(domain.AttemptUnavailable)
		return BrowserSession{}, ErrIdentityUnavailable
	}
	completion := OwnerCompletion{AttemptID: attempt.ID, ContextBinding: req.ContextBinding, AdminID: admin,
		Generation: attempt.Generation, Method: req.Method}
	switch req.Method {
	case "totp":
		if !isAuthenticatorCode(req.Code) {
			return reject()
		}
		seed, err := s.completion.Seeds.Decrypt(ctx, admin, attempt.Generation, state.Active.EncryptedSeed)
		if err != nil {
			release()
			end(domain.AttemptUnavailable)
			return BrowserSession{}, ErrIdentityUnavailable
		}
		step, matched, err := s.completion.Verifier.MatchStep(ctx, seed, req.Code, s.deps.Clock().UTC())
		clear(seed)
		if err != nil {
			release()
			end(domain.AttemptUnavailable)
			return BrowserSession{}, ErrIdentityUnavailable
		}
		if !matched || step <= state.Active.LastAcceptedStep {
			return reject()
		}
		completion.Step = step
	case "recovery":
		slot, matched, err := s.completion.Recovery(req.Code, state.RecoveryCodes)
		if err != nil {
			release()
			end(domain.AttemptUnavailable)
			return BrowserSession{}, ErrIdentityUnavailable
		}
		if !matched {
			return reject()
		}
		var found bool
		for _, code := range state.RecoveryCodes {
			if code.Slot == slot && code.UsedAt == nil {
				completion.SetID, completion.Slot, found = code.SetID, slot, true
				break
			}
		}
		if !found {
			return reject()
		}
	default:
		return reject()
	}
	view, grant, err := s.newSession(domain.RoleAdministrator)
	if err != nil {
		release()
		end(domain.AttemptUnavailable)
		return BrowserSession{}, ErrIdentityUnavailable
	}
	proof, digest, err := NewOpaqueToken(s.deps.Random, "replacement")
	if err != nil {
		release()
		end(domain.AttemptUnavailable)
		return BrowserSession{}, ErrIdentityUnavailable
	}
	completion.Session, completion.ReplacementDigest = grant, digest
	issued, err := s.completion.Committer.CompleteOwner(ctx, completion)
	if errors.Is(err, ErrFactorRejected) {
		return reject()
	}
	if err != nil {
		release()
		if errors.Is(err, ErrInvalidChallenge) {
			end(domain.AttemptDenied)
			return BrowserSession{}, ErrInvalidChallenge
		}
		end(domain.AttemptUnavailable)
		return BrowserSession{}, ErrIdentityUnavailable
	}
	release()
	deadline := issued.Add(domain.AdministratorIdleTimeout)
	view.ReplacementProof, view.IdleExpiresAt, view.ServerTime = proof, &deadline, s.deps.Clock().UTC()
	return view, nil
}

// StartAdministrator verifies the password and creates only a short-lived
// challenge. A challenge never carries an authenticated session.
func (s *SignInService) StartAdministrator(ctx context.Context, req SignInRequest) (AdministratorChallenge, error) {
	login, err := s.prepare(ctx, domain.RoleAdministrator, req)
	if err != nil {
		return AdministratorChallenge{}, err
	}
	if login.account.Generation <= 0 || login.attempt.VerifiedAt == nil {
		return AdministratorChallenge{}, s.fail(ctx, login, UnitSignInOverloaded, ErrIdentityUnavailable)
	}
	expires := login.attempt.VerifiedAt.Add(domain.AttemptWindow)
	challenge, err := s.deps.Attempts.StartChallenge(ctx, login.attempt.ID,
		domain.AdministratorID(login.account.ID), login.account.Generation, expires, s.deps.Clock().UTC())
	if err != nil {
		return AdministratorChallenge{}, s.fail(ctx, login, UnitSignInOverloaded, ErrIdentityUnavailable)
	}
	return AdministratorChallenge{AttemptID: challenge.ID, ExpiresAt: challenge.ExpiresAt}, nil
}
