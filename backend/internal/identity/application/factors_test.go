package application_test

import (
	"context"
	"errors"
	"fmt"
	"testing"
	"time"

	"github.com/Franco-Benites/BH-Lisenhold/backend/internal/identity/application"
)

// Proposed public API: NewFactorService(store, clock, verifier, random),
// BeginEnrollment(ctx, owner, proof), ConfirmEnrollment(ctx, owner, enrollment, code),
// and VerifyFactor(ctx, owner, attempt, IP, method, code). The store must make
// each callback atomic and commit only on nil error.
type factorStore struct {
	state        application.FactorState
	beforeCommit func()
}

func (s *factorStore) WithinFactorTx(ctx context.Context, fn func(*application.FactorState) error) error {
	if err := ctx.Err(); err != nil {
		return err
	}
	next := s.state.Clone()
	if err := fn(&next); err != nil {
		return err
	}
	if s.beforeCommit != nil {
		s.beforeCommit()
	}
	if err := ctx.Err(); err != nil {
		return err
	}
	s.state = next
	return nil
}

type factorVerifier struct{}

func (factorVerifier) MatchStep(_ context.Context, seed []byte, code string, now time.Time) (int64, bool, error) {
	step := now.Unix() / 30
	return step, code == fmt.Sprintf("%s:%d", seed, step), nil
}
func factorFixture() (*application.FactorService, *time.Time) {
	now := time.Unix(1800000000, 0)
	randomCounter := byte(0)
	random := func(dst []byte) error {
		for i := range dst {
			randomCounter++
			dst[i] = randomCounter
		}
		return nil
	}
	return application.NewFactorService(&factorStore{}, func() time.Time { return now }, factorVerifier{}, random), &now
}
func enroll(t *testing.T, s *application.FactorService, now time.Time, proof string) application.FactorIssuance {
	t.Helper()
	ctx := context.Background()
	pending, err := s.BeginEnrollment(ctx, "owner", proof)
	if err != nil {
		t.Fatal(err)
	}
	issuance, err := s.ConfirmEnrollment(ctx, "owner", pending.ID, fmt.Sprintf("%s:%d", pending.Seed, now.Unix()/30))
	if err != nil {
		t.Fatal(err)
	}
	if len(issuance.RecoveryCodes) != 10 {
		t.Fatalf("got %d recovery codes", len(issuance.RecoveryCodes))
	}
	seen := map[string]bool{}
	for _, code := range issuance.RecoveryCodes {
		if code == "" || seen[code] {
			t.Fatal("empty or duplicate recovery code")
		}
		seen[code] = true
	}
	return issuance
}
func TestFactorEnrollmentAndRecoveryAreOneTime(t *testing.T) {
	s, now := factorFixture()
	issued := enroll(t, s, *now, "initial-setup")
	ctx := context.Background()
	for i, code := range issued.RecoveryCodes {
		if err := s.VerifyFactor(ctx, "owner", fmt.Sprint("attempt-", i), "192.0.2.1", "recovery", code); err != nil {
			t.Fatalf("code %d: %v", i, err)
		}
		if err := s.VerifyFactor(ctx, "owner", fmt.Sprint("replay-", i), "192.0.2.1", "recovery", code); err == nil {
			t.Fatalf("code %d reused", i)
		}
		*now = now.Add(16 * time.Minute)
	}
}
func TestFactorConfirmationCannotBeReissuedAfterResponseLoss(t *testing.T) {
	s, now := factorFixture()
	ctx := context.Background()
	pending, err := s.BeginEnrollment(ctx, "owner", "initial-setup")
	if err != nil {
		t.Fatal(err)
	}
	code := fmt.Sprintf("%s:%d", pending.Seed, now.Unix()/30)
	first, err := s.ConfirmEnrollment(ctx, "owner", pending.ID, code)
	if err != nil || len(first.RecoveryCodes) != 10 {
		t.Fatalf("confirmation: %v", err)
	}
	second, err := s.ConfirmEnrollment(ctx, "owner", pending.ID, code)
	if err == nil || len(second.RecoveryCodes) != 0 {
		t.Fatal("duplicate confirmation issued recovery codes")
	}
}
func TestFactorCancellationDoesNotCommit(t *testing.T) {
	s, now := factorFixture()
	pending, err := s.BeginEnrollment(context.Background(), "owner", "initial-setup")
	if err != nil {
		t.Fatal(err)
	}
	ctx, cancel := context.WithCancel(context.Background())
	cancel()
	_, err = s.ConfirmEnrollment(ctx, "owner", pending.ID, fmt.Sprintf("%s:%d", pending.Seed, now.Unix()/30))
	if !errors.Is(err, context.Canceled) {
		t.Fatalf("cancel: %v", err)
	}
	issuance, err := s.ConfirmEnrollment(context.Background(), "owner", pending.ID, fmt.Sprintf("%s:%d", pending.Seed, now.Unix()/30))
	if err != nil || len(issuance.RecoveryCodes) != 10 {
		t.Fatalf("retry after cancellation: %v", err)
	}
}

func TestFactorReplacementRetiresPriorGeneration(t *testing.T) {
	s, now := factorFixture()
	old := enroll(t, s, *now, "initial-setup")
	*now = now.Add(30 * time.Second)
	replacement := enroll(t, s, *now, "recent-factor-proof")
	if replacement.Generation <= old.Generation {
		t.Fatal("generation did not advance")
	}
	ctx := context.Background()
	if err := s.VerifyFactor(ctx, "owner", "old-attempt", "192.0.2.1", "recovery", old.RecoveryCodes[0]); err == nil {
		t.Fatal("old recovery code accepted")
	}
	if err := s.VerifyFactor(ctx, "owner", "new-attempt", "192.0.2.1", "recovery", replacement.RecoveryCodes[0]); err != nil {
		t.Fatalf("new code rejected: %v", err)
	}
}
func TestFactorEnrollmentStepCannotSignInAgain(t *testing.T) {
	s, now := factorFixture()
	ctx := context.Background()
	pending, err := s.BeginEnrollment(ctx, "owner", "initial-setup")
	if err != nil {
		t.Fatal(err)
	}
	code := fmt.Sprintf("%s:%d", pending.Seed, now.Unix()/30)
	if _, err = s.ConfirmEnrollment(ctx, "owner", pending.ID, code); err != nil {
		t.Fatal(err)
	}
	if err = s.VerifyFactor(ctx, "owner", "attempt", "192.0.2.1", "totp", code); err == nil {
		t.Fatal("enrollment step reused")
	}
	*now = now.Add(30 * time.Second)
	next := fmt.Sprintf("%s:%d", pending.Seed, now.Unix()/30)
	if err = s.VerifyFactor(ctx, "owner", "attempt-2", "192.0.2.1", "totp", next); err != nil {
		t.Fatal(err)
	}
	if err = s.VerifyFactor(ctx, "owner", "attempt-3", "192.0.2.1", "totp", next); err == nil {
		t.Fatal("TOTP step reused")
	}
}
func TestFactorFailuresSharedAcrossMethodsAttemptsAndIP(t *testing.T) {
	s, now := factorFixture()
	issued := enroll(t, s, *now, "initial-setup")
	ctx := context.Background()
	for i := 0; i < 5; i++ {
		method := "totp"
		if i%2 == 1 {
			method = "recovery"
		}
		if err := s.VerifyFactor(ctx, "owner", fmt.Sprint("attempt-", i), fmt.Sprint("192.0.2.", i+1), method, "invalid"); err == nil {
			t.Fatalf("failure %d accepted", i)
		}
	}
	if err := s.VerifyFactor(ctx, "owner", "sixth", "198.51.100.1", "recovery", issued.RecoveryCodes[0]); err == nil {
		t.Fatal("unspent recovery code accepted before deadline")
	}
	*now = now.Add(15*time.Minute - time.Second)
	if err := s.VerifyFactor(ctx, "owner", "before-deadline", "198.51.100.2", "recovery", issued.RecoveryCodes[0]); err == nil {
		t.Fatal("accepted before deadline")
	}
	*now = now.Add(time.Second)
	if err := s.VerifyFactor(ctx, "owner", "at-deadline", "198.51.100.3", "recovery", issued.RecoveryCodes[0]); err != nil {
		t.Fatalf("unspent code rejected at deadline: %v", err)
	}
}

func TestInvalidConfirmationDoesNotActivate(t *testing.T) {
	s, now := factorFixture()
	ctx := context.Background()
	p, err := s.BeginEnrollment(ctx, "owner", "initial-setup")
	if err != nil {
		t.Fatal(err)
	}
	bad, err := s.ConfirmEnrollment(ctx, "owner", p.ID, "invalid")
	if err == nil || len(bad.RecoveryCodes) != 0 {
		t.Fatal("invalid confirmation activated factor")
	}
	good, err := s.ConfirmEnrollment(ctx, "owner", p.ID, fmt.Sprintf("%s:%d", p.Seed, now.Unix()/30))
	if err != nil || len(good.RecoveryCodes) != 10 {
		t.Fatalf("valid confirmation after rejection: %v", err)
	}
}
func TestReplacementRejectsOldAuthenticator(t *testing.T) {
	s, now := factorFixture()
	ctx := context.Background()
	old, err := s.BeginEnrollment(ctx, "owner", "initial-setup")
	if err != nil {
		t.Fatal(err)
	}
	_, err = s.ConfirmEnrollment(ctx, "owner", old.ID, fmt.Sprintf("%s:%d", old.Seed, now.Unix()/30))
	if err != nil {
		t.Fatal(err)
	}
	*now = now.Add(30 * time.Second)
	enroll(t, s, *now, "recent-factor-proof")
	*now = now.Add(30 * time.Second)
	if err = s.VerifyFactor(ctx, "owner", "old-generation", "192.0.2.1", "totp", fmt.Sprintf("%s:%d", old.Seed, now.Unix()/30)); err == nil {
		t.Fatal("old authenticator accepted")
	}
}
func TestCancellationDuringCommitRollsBackConfirmation(t *testing.T) {
	now := time.Unix(1800000000, 0)
	store := &factorStore{}
	n := byte(0)
	random := func(dst []byte) error {
		for i := range dst {
			n++
			dst[i] = n
		}
		return nil
	}
	s := application.NewFactorService(store, func() time.Time { return now }, factorVerifier{}, random)
	p, err := s.BeginEnrollment(context.Background(), "owner", "initial-setup")
	if err != nil {
		t.Fatal(err)
	}
	ctx, cancel := context.WithCancel(context.Background())
	store.beforeCommit = cancel
	code := fmt.Sprintf("%s:%d", p.Seed, now.Unix()/30)
	result, err := s.ConfirmEnrollment(ctx, "owner", p.ID, code)
	if !errors.Is(err, context.Canceled) || len(result.RecoveryCodes) != 0 {
		t.Fatalf("cancelled commit: %v", err)
	}
	store.beforeCommit = nil
	result, err = s.ConfirmEnrollment(context.Background(), "owner", p.ID, code)
	if err != nil || len(result.RecoveryCodes) != 10 {
		t.Fatalf("confirmation after rollback: %v", err)
	}
}

func TestCancelledReplacementPreservesActiveAuthenticatorAndUnusedCodes(t *testing.T) {
	s, now := factorFixture()
	ctx := context.Background()
	initial, err := s.BeginEnrollment(ctx, "owner", "initial-setup")
	if err != nil {
		t.Fatal(err)
	}
	issued, err := s.ConfirmEnrollment(ctx, "owner", initial.ID, fmt.Sprintf("%s:%d", initial.Seed, now.Unix()/30))
	if err != nil || len(issued.RecoveryCodes) != 10 {
		t.Fatalf("initial enrollment: %v", err)
	}
	if err = s.VerifyFactor(ctx, "owner", "recovery-login", "192.0.2.1", "recovery", issued.RecoveryCodes[0]); err != nil {
		t.Fatalf("initial recovery login: %v", err)
	}
	*now = now.Add(30 * time.Second)
	if err = s.VerifyFactor(ctx, "owner", "totp-before-cancel", "192.0.2.1", "totp", fmt.Sprintf("%s:%d", initial.Seed, now.Unix()/30)); err != nil {
		t.Fatalf("original authenticator failed before cancellation: %v", err)
	}

	replacement, err := s.BeginEnrollment(ctx, "owner", "fresh-replacement-proof")
	if err != nil {
		t.Fatal(err)
	}
	if err = s.CancelEnrollment(ctx, "owner", replacement.ID); err != nil {
		t.Fatalf("cancel replacement: %v", err)
	}
	*now = now.Add(30 * time.Second)
	if err = s.VerifyFactor(ctx, "owner", "totp-after-cancel", "192.0.2.2", "totp", fmt.Sprintf("%s:%d", initial.Seed, now.Unix()/30)); err != nil {
		t.Fatalf("cancellation replaced the active authenticator: %v", err)
	}
	if err = s.VerifyFactor(ctx, "owner", "spent-after-cancel", "192.0.2.3", "recovery", issued.RecoveryCodes[0]); err == nil {
		t.Fatal("cancellation restored the already spent code")
	}
	if err = s.VerifyFactor(ctx, "owner", "unused-after-cancel", "192.0.2.4", "recovery", issued.RecoveryCodes[1]); err != nil {
		t.Fatalf("cancellation discarded an unused code: %v", err)
	}
}

func TestLostIssuanceCanRecoverThroughProtectedReplacement(t *testing.T) {
	s, now := factorFixture()
	ctx := context.Background()
	p, err := s.BeginEnrollment(ctx, "owner", "initial-setup")
	if err != nil {
		t.Fatal(err)
	}
	first, err := s.ConfirmEnrollment(ctx, "owner", p.ID, fmt.Sprintf("%s:%d", p.Seed, now.Unix()/30))
	if err != nil {
		t.Fatal(err)
	}
	oldGeneration := first.Generation
	oldRecoveryCode := first.RecoveryCodes[0]
	first = application.FactorIssuance{}
	if duplicate, confirmErr := s.ConfirmEnrollment(ctx, "owner", p.ID, fmt.Sprintf("%s:%d", p.Seed, now.Unix()/30)); confirmErr == nil || len(duplicate.RecoveryCodes) != 0 {
		t.Fatal("retry after a lost issuance response returned a second code set")
	}
	*now = now.Add(30 * time.Second)
	if err = s.VerifyFactor(ctx, "owner", "fresh-signin", "192.0.2.1", "totp", fmt.Sprintf("%s:%d", p.Seed, now.Unix()/30)); err != nil {
		t.Fatal(err)
	}
	*now = now.Add(30 * time.Second)
	next := enroll(t, s, *now, "recent-factor-proof")
	if next.Generation <= oldGeneration {
		t.Fatal("replacement generation did not advance")
	}
	if err = s.VerifyFactor(ctx, "owner", "lost-code", "192.0.2.1", "recovery", oldRecoveryCode); err == nil {
		t.Fatal("old recovery code survived replacement")
	}
}
