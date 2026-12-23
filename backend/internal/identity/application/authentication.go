package application

import (
	"context"
	"errors"
	"time"

	"github.com/Franco-Benites/BH-Lisenhold/backend/internal/identity/domain"
)

var (
	ErrInvalidChallenge = errors.New("invalid sign-in challenge")
	ErrFactorRejected   = errors.New("factor proof rejected")
	ErrUnitVacant       = errors.New("unit has no active stay")
)

type OwnerFactorReader interface {
	ReadOwnerFactors(context.Context, domain.AdministratorID, int64, time.Time) (domain.OwnerFactorState, error)
}

type RecoveryMatcher func(string, []domain.RecoveryCode) (int, bool, error)

// SessionGrant contains storage material only. Browser secrets are returned
// separately after the transaction commits.
type SessionGrant struct {
	ID                       domain.SessionID
	TokenDigest, CSRFBinding []byte
}

type OwnerCompletion struct {
	AttemptID         domain.AttemptID
	ContextBinding    []byte
	AdminID           domain.AdministratorID
	Generation        int64
	Method            string
	Step              int64
	SetID             domain.RecoverySetID
	Slot              int
	Session           SessionGrant
	ReplacementDigest []byte
}

type UnitCompletion struct {
	AttemptID         domain.AttemptID
	ContextBinding    []byte
	AccountID         domain.AccountID
	CredentialVersion int
	StayID            domain.StayID
	DeviceLinkID      domain.DeviceLinkID
	ClientDigest      []byte
	DeviceLabel       string
	Session           SessionGrant
	Event             UnitSignInEvent
}

type UnitIdentityView struct {
	Username string
	Greeting string
}

// Committers consume the attempt and proof together with the session and any
// attributable event. They revalidate all mutable state under transaction locks.
type LoginCommitter interface {
	CompleteOwner(context.Context, OwnerCompletion) (time.Time, error)
	CompleteUnit(context.Context, UnitCompletion) (UnitIdentityView, error)
	CheckVacantUnit(context.Context, domain.AccountID, int) error
}

type CompletionDependencies struct {
	Factors   OwnerFactorReader
	Seeds     OwnerSeedCipher
	Verifier  AuthenticatorVerifier
	Recovery  RecoveryMatcher
	Limits    ProofLimiter
	Committer LoginCommitter
}

type AuthenticationService struct {
	*SignInService
	completion CompletionDependencies
}

func NewAuthenticationService(signIn *SignInService, d CompletionDependencies) (*AuthenticationService, error) {
	if signIn == nil || d.Factors == nil || d.Seeds == nil || d.Verifier == nil ||
		d.Recovery == nil || d.Limits == nil || d.Committer == nil {
		return nil, ErrIdentityUnavailable
	}
	return &AuthenticationService{SignInService: signIn, completion: d}, nil
}

type BrowserSession struct {
	Role                                        domain.Role
	Token, CSRF, ClientHandle, ReplacementProof string
	IdleExpiresAt                               *time.Time
	ServerTime                                  time.Time
	Unit                                        UnitIdentityView
}

func (BrowserSession) String() string   { return "BrowserSession{redacted}" }
func (BrowserSession) GoString() string { return "BrowserSession{redacted}" }

func (s *SignInService) newSession(role domain.Role) (BrowserSession, SessionGrant, error) {
	id, err := setupUUID(s.deps.Random)
	if err != nil {
		return BrowserSession{}, SessionGrant{}, err
	}
	token, digest, err := NewOpaqueToken(s.deps.Random, "session")
	if err != nil {
		return BrowserSession{}, SessionGrant{}, err
	}
	csrf, binding, err := SessionCSRF(token)
	if err != nil {
		return BrowserSession{}, SessionGrant{}, err
	}
	return BrowserSession{Role: role, Token: token, CSRF: csrf}, SessionGrant{
		ID: domain.SessionID(id), TokenDigest: digest, CSRFBinding: binding,
	}, nil
}
