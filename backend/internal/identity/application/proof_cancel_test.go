package application

import (
	"context"
	"encoding/base64"
	"encoding/json"
	"errors"
	"net/netip"
	"testing"
	"time"

	"github.com/Franco-Benites/BH-Lisenhold/backend/internal/identity/domain"
)

type cancelLimiter struct {
	cancel           context.CancelFunc
	failed, released bool
}

func (l *cancelLimiter) ReserveProof(context.Context, []byte, netip.Addr, time.Time) (ProofReservation, error) {
	return ProofReservation{ID: 1}, nil
}
func (l *cancelLimiter) FailProof(ctx context.Context, _ []byte, _ int64, _ time.Time) error {
	if err := ctx.Err(); err != nil {
		return err
	}
	l.failed = true
	return nil
}
func (l *cancelLimiter) ReleaseProof(ctx context.Context, _ int64) error {
	if err := ctx.Err(); err != nil {
		return err
	}
	l.released = true
	return nil
}

type cancelVerifier struct {
	cancel  context.CancelFunc
	matched bool
	err     error
}

func (v cancelVerifier) MatchStep(context.Context, []byte, string, time.Time) (int64, bool, error) {
	v.cancel()
	return 1, v.matched, v.err
}

type cancelSeed struct{ OwnerSeedCipher }

func (cancelSeed) Decrypt(context.Context, domain.AdministratorID, int64, []byte) ([]byte, error) {
	return []byte("seed"), nil
}

type cancelRecovery struct{ RecoveryGenerator }

func (cancelRecovery) GenerateRecoverySet(context.Context, domain.AdministratorID, int64) (RecoverySet, error) {
	return RecoverySet{}, nil
}

type cancelInitialStore struct {
	InitialOwnerStore
	enrollment domain.Enrollment
	activated  bool
}

func (s *cancelInitialStore) GetEnrollment(context.Context, domain.EnrollmentID) (domain.Enrollment, error) {
	return s.enrollment, nil
}
func (s *cancelInitialStore) ActivateInitial(context.Context, InitialActivation) error {
	s.activated = true
	return nil
}

type cancelReplacementStore struct {
	ReplacementStore
	enrollment domain.Enrollment
	activated  bool
}

func (s *cancelReplacementStore) ResolveOwner(context.Context, []byte) (OwnerActor, error) {
	return OwnerActor{AdminID: "owner", SessionID: "session"}, nil
}
func (s *cancelReplacementStore) GetEnrollment(context.Context, domain.EnrollmentID) (domain.Enrollment, error) {
	return s.enrollment, nil
}
func (s *cancelReplacementStore) ConfirmReplacement(context.Context, ReplacementConfirmation) error {
	s.activated = true
	return nil
}

type cancelProtector struct {
	SetupProtector
	raw []byte
}

func (p cancelProtector) Open(context.Context, domain.AdministratorID, []byte) ([]byte, error) {
	return append([]byte(nil), p.raw...), nil
}

func TestConfirmationCancellationAccountsProofWithoutActivation(t *testing.T) {
	now := time.Now().UTC()
	clock := func() time.Time { return now }
	id := domain.EnrollmentID("00000000-0000-4000-8000-000000000001")
	subject := domain.AdministratorID("00000000-0000-4000-8000-000000000002")
	binding := make([]byte, 32)
	claims := setupClaims{Kind: "confirm", Subject: subject, ID: id, Email: "owner@example.invalid", Verifier: "hash", Expires: now.Add(time.Minute), Binding: binding}
	raw, err := json.Marshal(claims)
	if err != nil {
		t.Fatal(err)
	}
	for _, route := range []string{"initial", "replacement"} {
		for _, scenario := range []string{"wrong", "unavailable", "matched"} {
			t.Run(route+"/"+scenario, func(t *testing.T) {
				ctx, cancel := context.WithCancel(context.Background())
				defer cancel()
				l := &cancelLimiter{}
				verifier := cancelVerifier{cancel: cancel, matched: scenario == "matched"}
				if scenario == "unavailable" {
					verifier.err = errors.New("unavailable")
				}
				var activated bool
				var got error
				if route == "initial" {
					store := &cancelInitialStore{enrollment: domain.Enrollment{Subject: subject, Purpose: domain.EnrollmentInitial, State: domain.EnrollmentPending, ProofBinding: setupBinding(id, binding), ExpiresAt: now.Add(time.Minute)}}
					svc := OwnerSetupService{deps: OwnerSetupDependencies{Store: store, Protector: cancelProtector{raw: raw}, Seeds: cancelSeed{}, Verifier: verifier, Recovery: cancelRecovery{}, Limits: l, Clock: clock}}
					_, got = svc.Confirm(ctx, string(subject)+"."+base64.RawURLEncoding.EncodeToString([]byte("x")), id, "123456", netip.MustParseAddr("127.0.0.1"))
					activated = store.activated
				} else {
					store := &cancelReplacementStore{enrollment: domain.Enrollment{Subject: "owner", Purpose: domain.EnrollmentReplacement, State: domain.EnrollmentPending, ExpectedGeneration: 1, ProofBinding: domain.ReplacementBinding("session", "owner", 1, binding), ExpiresAt: now.Add(time.Minute)}}
					svc := ReplacementService{deps: ReplacementDependencies{Store: store, Seeds: cancelSeed{}, Verifier: verifier, Recovery: cancelRecovery{}, Limits: l, Clock: clock}}
					_, got = svc.Confirm(ctx, nil, base64.RawURLEncoding.EncodeToString(binding), id, "123456", netip.MustParseAddr("127.0.0.1"))
					activated = store.activated
				}
				if got == nil || activated {
					t.Errorf("canceled request activated=%v error=%v", activated, got)
				}
				if scenario == "wrong" && !l.failed {
					t.Error("wrong proof was not recorded")
				}
				if scenario != "wrong" && !l.released {
					t.Error("reservation was not released")
				}
			})
		}
	}
}
