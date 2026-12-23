package application

import (
	"context"
	"net/netip"
	"time"

	"github.com/Franco-Benites/BH-Lisenhold/backend/internal/identity/domain"
)

// UnitLoginSnapshot is a consistent read of the current account and open stay.
// A registered account can have no credential or no active stay.
type UnitLoginSnapshot struct {
	Account    domain.UnitAccount
	Credential *domain.UnitCredential
	Stay       *domain.Stay
}

func (UnitLoginSnapshot) String() string   { return "UnitLoginSnapshot{redacted}" }
func (UnitLoginSnapshot) GoString() string { return "UnitLoginSnapshot{redacted}" }

type UnitLoginReader interface {
	FindUnitByUsername(context.Context, string) (UnitLoginSnapshot, bool, error)
	FindUnitByID(context.Context, domain.AccountID) (UnitLoginSnapshot, bool, error)
}

type UnitSignInOutcome string

const (
	UnitSignInSuccess                 UnitSignInOutcome = "success"
	UnitSignInDenied                  UnitSignInOutcome = "denied"
	UnitSignInVacant                  UnitSignInOutcome = "vacant"
	UnitSignInVerificationFailed      UnitSignInOutcome = "verification_failed"
	UnitSignInVerificationUnavailable UnitSignInOutcome = "verification_unavailable"
	UnitSignInOverloaded              UnitSignInOutcome = "overloaded"
	UnitSignInThrottled               UnitSignInOutcome = "throttled"
)

// UnitSignInEvent contains only the attributable outcome of an attempt.
type UnitSignInEvent struct {
	ID                string
	AttemptID         domain.AttemptID
	AccountID         domain.AccountID
	CredentialVersion int
	StayID            *domain.StayID
	OccurredAt        time.Time
	SourceIP          netip.Addr
	Outcome           UnitSignInOutcome
}

type UnitSignInRecorder interface {
	RecordUnitSignInDecision(context.Context, UnitSignInEvent) error
}
