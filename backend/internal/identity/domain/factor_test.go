package domain

import (
	"bytes"
	"errors"
	"fmt"
	"math"
	"testing"
	"time"
)

func makeTestRecoveryCodes(adminID AdministratorID, gen int64, setID RecoverySetID) []RecoveryCode {
	codes := make([]RecoveryCode, RecoveryCodeCount)
	for i := 0; i < RecoveryCodeCount; i++ {
		slot := i + 1
		codes[i] = RecoveryCode{
			AdminID:    adminID,
			Generation: gen,
			SetID:      setID,
			Slot:       slot,
			Salt:       []byte(fmt.Sprintf("salt-%d-%d", gen, slot)),
			Digest:     []byte(fmt.Sprintf("digest-%d-%d", gen, slot)),
		}
	}
	return codes
}

func makeInitialEnrollment(now time.Time) Enrollment {
	return Enrollment{
		ID:                   "enroll-init",
		Purpose:              EnrollmentInitial,
		Subject:              "admin-1",
		ExpectedGeneration:   0,
		PendingEncryptedSeed: []byte("pending-seed-1"),
		ProofBinding:         []byte("local-proof"),
		CreatedAt:            now,
		ExpiresAt:            now.Add(EnrollmentWindow),
		State:                EnrollmentPending,
	}
}

func TestTOTPStepRules(t *testing.T) {
	// Unix 1800000000 is exact multiple of 30 -> step 60000000.
	base := time.Unix(1800000000, 0).UTC()
	cur := base.Unix() / TOTPStepSeconds

	for _, tc := range []struct {
		name    string
		now     time.Time
		matched int64
		last    int64
		wantErr error
	}{
		{name: "current step newer than last", now: base, matched: cur, last: cur - 1, wantErr: nil},
		{name: "immediately preceding step newer than last", now: base, matched: cur - 1, last: cur - 2, wantErr: nil},
		{name: "same step as last rejected", now: base, matched: cur, last: cur, wantErr: ErrInvalidTOTPStep},
		{name: "older than last rejected", now: base, matched: cur - 1, last: cur, wantErr: ErrInvalidTOTPStep},
		{name: "two steps ago rejected", now: base, matched: cur - 2, last: cur - 3, wantErr: ErrInvalidTOTPStep},
		{name: "future step rejected", now: base, matched: cur + 1, last: cur - 1, wantErr: ErrInvalidTOTPStep},
		{name: "negative matched step", now: base, matched: -1, last: 0, wantErr: ErrInvalidTOTPStep},
		{name: "negative last step", now: base, matched: cur, last: -1, wantErr: ErrInvalidTOTPStep},
		{name: "zero clock time", now: time.Time{}, matched: cur, last: cur - 1, wantErr: ErrInvalidTOTPStep},
		{name: "pre-epoch clock time", now: time.Unix(-1, 0), matched: 0, last: 0, wantErr: ErrInvalidTOTPStep},
		{name: "epoch boundary step 0 allowed", now: time.Unix(10, 0), matched: 0, last: 0, wantErr: ErrInvalidTOTPStep},
	} {
		t.Run(tc.name, func(t *testing.T) {
			err := CheckTOTPStep(tc.now, tc.matched, tc.last)
			if !errors.Is(err, tc.wantErr) {
				t.Fatalf("error = %v, want %v", err, tc.wantErr)
			}
		})
	}
}

func TestInitialActivationAndEnrollmentStepConsumed(t *testing.T) {
	now := time.Unix(1800000000, 0).UTC()
	step := now.Unix() / TOTPStepSeconds
	enroll := makeInitialEnrollment(now)
	codes := makeTestRecoveryCodes(enroll.Subject, 1, "set-1")

	state, consumed, err := ActivateInitialOwner(
		enroll,
		"owner@example.invalid",
		"$argon2id$v=19$m=19456,t=2,p=1$salt$digest",
		step,
		codes,
		now.Add(10*time.Second),
	)
	if err != nil {
		t.Fatalf("initial activation failed: %v", err)
	}
	if consumed.State != EnrollmentConsumed || len(consumed.PendingEncryptedSeed) != 0 {
		t.Fatalf("consumed enrollment must clear pending seed: %+v", consumed)
	}
	if state.Admin.ActiveGeneration != 1 || !state.Admin.SingletonKey || state.Active == nil || state.Active.LastAcceptedStep != step {
		t.Fatalf("unexpected activated owner state: %+v", state)
	}
	if state.RemainingRecoveryCodes() != RecoveryCodeCount {
		t.Fatalf("remaining codes = %d, want %d", state.RemainingRecoveryCodes(), RecoveryCodeCount)
	}
	if err := ValidateOwnerFactorState(state, now.Add(10*time.Second)); err != nil {
		t.Fatalf("activated state invalid: %v", err)
	}

	// Enrollment step itself must count as already used.
	afterReuse, err := state.ConsumeTOTPStep(1, step, now.Add(15*time.Second))
	if !errors.Is(err, ErrInvalidTOTPStep) || afterReuse.Active != nil {
		t.Fatalf("enrollment step was reused: state=%+v err=%v", afterReuse, err)
	}
	// Original state must remain intact.
	if state.Active.LastAcceptedStep != step {
		t.Fatal("rejected step mutated state")
	}

	// Next 30-second step succeeds and consumes that step.
	nextTime := now.Add(30 * time.Second)
	nextStep := nextTime.Unix() / TOTPStepSeconds
	afterNext, err := state.ConsumeTOTPStep(1, nextStep, nextTime)
	if err != nil {
		t.Fatalf("next step rejected: %v", err)
	}
	if afterNext.Active.LastAcceptedStep != nextStep {
		t.Fatalf("last accepted step = %d, want %d", afterNext.Active.LastAcceptedStep, nextStep)
	}
	// Replaying the newly consumed step fails.
	if _, err := afterNext.ConsumeTOTPStep(1, nextStep, nextTime.Add(5*time.Second)); !errors.Is(err, ErrInvalidTOTPStep) {
		t.Fatalf("replayed TOTP step error = %v, want %v", err, ErrInvalidTOTPStep)
	}
	// Stale or wrong generation fails.
	if _, err := afterNext.ConsumeTOTPStep(0, nextStep+1, nextTime.Add(30*time.Second)); !errors.Is(err, ErrStaleGeneration) {
		t.Fatalf("stale generation error = %v, want %v", err, ErrStaleGeneration)
	}
	if _, err := afterNext.ConsumeTOTPStep(2, nextStep+1, nextTime.Add(30*time.Second)); !errors.Is(err, ErrStaleGeneration) {
		t.Fatalf("future generation error = %v, want %v", err, ErrStaleGeneration)
	}

	// Original caller seed buffer mutation must not affect active seed.
	enroll.PendingEncryptedSeed[0] = 'X'
	if !bytes.Equal(state.Active.EncryptedSeed, []byte("pending-seed-1")) {
		t.Fatal("active seed aliased enrollment seed slice")
	}
}

func TestEnrollmentValidationConstraints(t *testing.T) {
	now := time.Unix(1800000000, 0).UTC()
	valid := makeInitialEnrollment(now)
	if err := valid.Validate(); err != nil {
		t.Fatalf("valid initial enrollment rejected: %v", err)
	}

	for _, tc := range []struct {
		name   string
		mutate func(*Enrollment)
	}{
		{"missing ID", func(e *Enrollment) { e.ID = "" }},
		{"invalid purpose", func(e *Enrollment) { e.Purpose = "other" }},
		{"missing subject", func(e *Enrollment) { e.Subject = "" }},
		{"initial nonzero generation", func(e *Enrollment) { e.ExpectedGeneration = 1 }},
		{"replacement zero generation", func(e *Enrollment) { e.Purpose = EnrollmentReplacement; e.ExpectedGeneration = 0 }},
		{"empty proof binding", func(e *Enrollment) { e.ProofBinding = nil }},
		{"pending missing seed", func(e *Enrollment) { e.PendingEncryptedSeed = nil }},
		{"zero created time", func(e *Enrollment) { e.CreatedAt = time.Time{} }},
		{"zero expiry", func(e *Enrollment) { e.ExpiresAt = time.Time{} }},
		{"equal expiry", func(e *Enrollment) { e.ExpiresAt = e.CreatedAt }},
		{"over five minutes", func(e *Enrollment) { e.ExpiresAt = e.CreatedAt.Add(EnrollmentWindow + time.Second) }},
		{"unknown state", func(e *Enrollment) { e.State = "unknown" }},
		{"cancelled with seed", func(e *Enrollment) { e.State = EnrollmentCancelled }},
		{"expired with seed", func(e *Enrollment) { e.State = EnrollmentExpired }},
		{"consumed with seed", func(e *Enrollment) { e.State = EnrollmentConsumed }},
	} {
		t.Run(tc.name, func(t *testing.T) {
			e := valid
			e.PendingEncryptedSeed = bytes.Clone(valid.PendingEncryptedSeed)
			e.ProofBinding = bytes.Clone(valid.ProofBinding)
			tc.mutate(&e)
			if err := e.Validate(); !errors.Is(err, ErrInvalidEnrollment) {
				t.Fatalf("error = %v, want %v", err, ErrInvalidEnrollment)
			}
		})
	}
}

func TestInitialActivationRejectsInvalidInputs(t *testing.T) {
	now := time.Unix(1800000000, 0).UTC()
	step := now.Unix() / TOTPStepSeconds
	enroll := makeInitialEnrollment(now)
	codes := makeTestRecoveryCodes(enroll.Subject, 1, "set-1")

	expiredEnroll := enroll
	if _, _, err := ActivateInitialOwner(expiredEnroll, "owner@example.invalid", "verifier", step, codes, enroll.ExpiresAt); !errors.Is(err, ErrEnrollmentExpired) {
		t.Fatalf("expired enrollment error = %v, want %v", err, ErrEnrollmentExpired)
	}
	replEnroll := enroll
	replEnroll.Purpose = EnrollmentReplacement
	replEnroll.ExpectedGeneration = 1
	if _, _, err := ActivateInitialOwner(replEnroll, "owner@example.invalid", "verifier", step, codes, now); !errors.Is(err, ErrInvalidEnrollment) {
		t.Fatalf("replacement used for initial activation: %v", err)
	}
	dupCodes := makeTestRecoveryCodes(enroll.Subject, 1, "set-1")
	dupCodes[9].Digest = bytes.Clone(dupCodes[0].Digest)
	if _, _, err := ActivateInitialOwner(enroll, "owner@example.invalid", "verifier", step, dupCodes, now); !errors.Is(err, ErrInvalidRecoverySet) {
		t.Fatalf("duplicate code digest error = %v, want %v", err, ErrInvalidRecoverySet)
	}
	usedCodes := makeTestRecoveryCodes(enroll.Subject, 1, "set-1")
	usedAt := now
	usedCodes[0].UsedAt = &usedAt
	if _, _, err := ActivateInitialOwner(enroll, "owner@example.invalid", "verifier", step, usedCodes, now); !errors.Is(err, ErrInvalidRecoverySet) {
		t.Fatalf("pre-used code at issuance error = %v, want %v", err, ErrInvalidRecoverySet)
	}
	if _, _, err := ActivateInitialOwner(enroll, "owner@example.invalid", "verifier", step+1, codes, now); !errors.Is(err, ErrInvalidTOTPStep) {
		t.Fatalf("future activation step error = %v, want %v", err, ErrInvalidTOTPStep)
	}
}

func TestRecoveryCodeSetValidationAndSingleUse(t *testing.T) {
	now := time.Unix(1800000000, 0).UTC()
	step := now.Unix() / TOTPStepSeconds
	state, _, err := ActivateInitialOwner(
		makeInitialEnrollment(now), "owner@example.invalid", "verifier", step,
		makeTestRecoveryCodes("admin-1", 1, "set-1"), now,
	)
	if err != nil {
		t.Fatal(err)
	}

	// Consume slot 1 once.
	after1, err := state.ConsumeRecoveryCode(1, "set-1", 1, now.Add(time.Minute))
	if err != nil {
		t.Fatalf("first use of recovery code failed: %v", err)
	}
	if after1.RemainingRecoveryCodes() != 9 || state.RemainingRecoveryCodes() != 10 {
		t.Fatalf("remaining after=%d orig=%d; want 9 and 10", after1.RemainingRecoveryCodes(), state.RemainingRecoveryCodes())
	}

	// Second use of slot 1 fails without mutating state.
	if _, err := after1.ConsumeRecoveryCode(1, "set-1", 1, now.Add(2*time.Minute)); !errors.Is(err, ErrRecoveryCodeUsed) {
		t.Fatalf("reused code error = %v, want %v", err, ErrRecoveryCodeUsed)
	}
	// Wrong generation or retired set fails.
	if _, err := after1.ConsumeRecoveryCode(2, "set-1", 2, now.Add(2*time.Minute)); !errors.Is(err, ErrStaleGeneration) {
		t.Fatalf("wrong generation error = %v, want %v", err, ErrStaleGeneration)
	}
	if _, err := after1.ConsumeRecoveryCode(1, "set-0", 2, now.Add(2*time.Minute)); !errors.Is(err, ErrStaleGeneration) {
		t.Fatalf("wrong set error = %v, want %v", err, ErrStaleGeneration)
	}
	// Out-of-range slot fails.
	for _, slot := range []int{0, 11, -1} {
		if _, err := after1.ConsumeRecoveryCode(1, "set-1", slot, now.Add(2*time.Minute)); !errors.Is(err, ErrRecoveryCodeNotFound) {
			t.Fatalf("slot %d error = %v, want %v", slot, err, ErrRecoveryCodeNotFound)
		}
	}

	// ValidateRecoverySet checks exact 1..10 completeness and distinctness.
	partial := makeTestRecoveryCodes("admin-1", 1, "set-1")[:9]
	if err := ValidateRecoverySet("admin-1", 1, partial); !errors.Is(err, ErrInvalidRecoverySet) {
		t.Fatalf("9 codes error = %v, want %v", err, ErrInvalidRecoverySet)
	}
	eleven := append(makeTestRecoveryCodes("admin-1", 1, "set-1"), RecoveryCode{
		AdminID: "admin-1", Generation: 1, SetID: "set-1", Slot: 11, Salt: []byte("s"), Digest: []byte("d"),
	})
	if err := ValidateRecoverySet("admin-1", 1, eleven); !errors.Is(err, ErrInvalidRecoverySet) {
		t.Fatalf("11 codes error = %v, want %v", err, ErrInvalidRecoverySet)
	}
	dupSlot := makeTestRecoveryCodes("admin-1", 1, "set-1")
	dupSlot[9].Slot = 1
	if err := ValidateRecoverySet("admin-1", 1, dupSlot); !errors.Is(err, ErrInvalidRecoverySet) {
		t.Fatalf("duplicate slot error = %v, want %v", err, ErrInvalidRecoverySet)
	}
	splitSet := makeTestRecoveryCodes("admin-1", 1, "set-1")
	splitSet[0].SetID = "set-other"
	if err := ValidateRecoverySet("admin-1", 1, splitSet); !errors.Is(err, ErrInvalidRecoverySet) {
		t.Fatalf("split set error = %v, want %v", err, ErrInvalidRecoverySet)
	}
	missingSalt := makeTestRecoveryCodes("admin-1", 1, "set-1")
	missingSalt[0].Salt = nil
	if err := ValidateRecoverySet("admin-1", 1, missingSalt); !errors.Is(err, ErrInvalidRecoverySet) {
		t.Fatalf("missing salt error = %v, want %v", err, ErrInvalidRecoverySet)
	}
	missingDigest := makeTestRecoveryCodes("admin-1", 1, "set-1")
	missingDigest[0].Digest = nil
	if err := ValidateRecoverySet("admin-1", 1, missingDigest); !errors.Is(err, ErrInvalidRecoverySet) {
		t.Fatalf("missing digest error = %v, want %v", err, ErrInvalidRecoverySet)
	}
	wrongAdmin := makeTestRecoveryCodes("admin-1", 1, "set-1")
	wrongAdmin[0].AdminID = "admin-2"
	if err := ValidateRecoverySet("admin-1", 1, wrongAdmin); !errors.Is(err, ErrInvalidRecoverySet) {
		t.Fatalf("wrong admin error = %v, want %v", err, ErrInvalidRecoverySet)
	}
	wrongGen := makeTestRecoveryCodes("admin-1", 1, "set-1")
	wrongGen[0].Generation = 2
	if err := ValidateRecoverySet("admin-1", 1, wrongGen); !errors.Is(err, ErrInvalidRecoverySet) {
		t.Fatalf("wrong generation error = %v, want %v", err, ErrInvalidRecoverySet)
	}
}

func TestReplacementLifecycleCancelExpireAndConfirm(t *testing.T) {
	now := time.Unix(1800000000, 0).UTC()
	step := now.Unix() / TOTPStepSeconds
	state, _, err := ActivateInitialOwner(
		makeInitialEnrollment(now), "owner@example.invalid", "verifier", step,
		makeTestRecoveryCodes("admin-1", 1, "set-1"), now,
	)
	if err != nil {
		t.Fatal(err)
	}
	// Spend slot 1 before replacement (simulates recovery sign-in).
	state, err = state.ConsumeRecoveryCode(1, "set-1", 1, now.Add(time.Minute))
	if err != nil {
		t.Fatal(err)
	}

	// Start replacement enrollment at t+2m.
	tStart := now.Add(2 * time.Minute)
	withPending, pending, err := BeginReplacementEnrollment(
		state, "enroll-r1", []byte("pending-seed-2"), []byte("fresh-proof"), tStart.Add(EnrollmentWindow), tStart,
	)
	if err != nil {
		t.Fatalf("begin replacement failed: %v", err)
	}
	// Active generation and remaining count unchanged while pending.
	if withPending.Admin.ActiveGeneration != 1 || withPending.RemainingRecoveryCodes() != 9 || pending.ExpectedGeneration != 1 {
		t.Fatalf("unexpected pending state: %+v pending=%+v", withPending, pending)
	}
	if err := ValidateOwnerFactorState(withPending, tStart); err != nil {
		t.Fatalf("valid state with pending replacement rejected: %v", err)
	}

	// Second pending replacement is rejected.
	if _, _, err := BeginReplacementEnrollment(
		withPending, "enroll-r2", []byte("seed-3"), []byte("fresh-proof-2"), tStart.Add(EnrollmentWindow), tStart,
	); !errors.Is(err, ErrPendingExists) {
		t.Fatalf("second pending error = %v, want %v", err, ErrPendingExists)
	}

	// Cancel preserves active factor, spent code 1, and 9 unused codes; destroys pending seed.
	afterCancel, cancelled, err := CancelReplacementEnrollment(withPending, "enroll-r1")
	if err != nil {
		t.Fatalf("cancel replacement failed: %v", err)
	}
	if cancelled.State != EnrollmentCancelled || len(cancelled.PendingEncryptedSeed) != 0 {
		t.Fatalf("cancelled enrollment must clear seed: %+v", cancelled)
	}
	if afterCancel.PendingReplacement != nil || afterCancel.Admin.ActiveGeneration != 1 || afterCancel.RemainingRecoveryCodes() != 9 {
		t.Fatalf("cancel changed active factor or codes: %+v", afterCancel)
	}
	if _, err := afterCancel.ConsumeRecoveryCode(1, "set-1", 1, tStart.Add(time.Second)); !errors.Is(err, ErrRecoveryCodeUsed) {
		t.Fatalf("cancel restored spent code: %v", err)
	}

	// Start another replacement and let it expire.
	withExp, _, err := BeginReplacementEnrollment(
		afterCancel, "enroll-r3", []byte("pending-seed-3"), []byte("fresh-proof-3"), tStart.Add(EnrollmentWindow), tStart,
	)
	if err != nil {
		t.Fatal(err)
	}
	// Cannot expire before deadline.
	if _, _, err := ExpireReplacementEnrollment(withExp, "enroll-r3", tStart.Add(EnrollmentWindow-time.Nanosecond)); !errors.Is(err, ErrInvalidEnrollment) {
		t.Fatalf("premature expiry error = %v, want %v", err, ErrInvalidEnrollment)
	}
	// Confirm at deadline fails with ErrEnrollmentExpired and preserves state.
	tExp := tStart.Add(EnrollmentWindow)
	if _, _, err := ConfirmReplacementEnrollment(withExp, "enroll-r3", tExp.Unix()/TOTPStepSeconds, makeTestRecoveryCodes("admin-1", 2, "set-2"), tExp); !errors.Is(err, ErrEnrollmentExpired) {
		t.Fatalf("expired confirm error = %v, want %v", err, ErrEnrollmentExpired)
	}
	afterExp, expired, err := ExpireReplacementEnrollment(withExp, "enroll-r3", tExp)
	if err != nil {
		t.Fatalf("expire failed: %v", err)
	}
	if expired.State != EnrollmentExpired || len(expired.PendingEncryptedSeed) != 0 || afterExp.PendingReplacement != nil || afterExp.RemainingRecoveryCodes() != 9 {
		t.Fatalf("unexpected state after expiry: %+v expired=%+v", afterExp, expired)
	}

	// Start final replacement and confirm it atomically.
	withFinal, _, err := BeginReplacementEnrollment(
		afterExp, "enroll-r4", []byte("pending-seed-4"), []byte("fresh-proof-4"), tExp.Add(EnrollmentWindow), tExp,
	)
	if err != nil {
		t.Fatal(err)
	}
	tConfirm := tExp.Add(30 * time.Second)
	confirmStep := tConfirm.Unix() / TOTPStepSeconds

	// Reusing old set ID is rejected.
	if _, _, err := ConfirmReplacementEnrollment(withFinal, "enroll-r4", confirmStep, makeTestRecoveryCodes("admin-1", 2, "set-1"), tConfirm); !errors.Is(err, ErrInvalidRecoverySet) {
		t.Fatalf("reused set ID error = %v, want %v", err, ErrInvalidRecoverySet)
	}
	// Wrong enrollment ID rejected without touching state.
	if _, _, err := ConfirmReplacementEnrollment(withFinal, "wrong-id", confirmStep, makeTestRecoveryCodes("admin-1", 2, "set-2"), tConfirm); !errors.Is(err, ErrInvalidEnrollment) {
		t.Fatalf("wrong enrollment ID error = %v, want %v", err, ErrInvalidEnrollment)
	}

	replaced, confirmed, err := ConfirmReplacementEnrollment(
		withFinal, "enroll-r4", confirmStep, makeTestRecoveryCodes("admin-1", 2, "set-2"), tConfirm,
	)
	if err != nil {
		t.Fatalf("confirm replacement failed: %v", err)
	}
	if confirmed.State != EnrollmentConsumed || len(confirmed.PendingEncryptedSeed) != 0 {
		t.Fatalf("confirmed enrollment must clear seed: %+v", confirmed)
	}
	if replaced.PendingReplacement != nil || replaced.Admin.ActiveGeneration != 2 || replaced.Active.Generation != 2 {
		t.Fatalf("unexpected state after replacement: %+v", replaced)
	}
	if !bytes.Equal(replaced.Active.EncryptedSeed, []byte("pending-seed-4")) || replaced.Active.LastAcceptedStep != confirmStep {
		t.Fatalf("active authenticator not updated properly: %+v", replaced.Active)
	}
	if replaced.RemainingRecoveryCodes() != RecoveryCodeCount {
		t.Fatalf("remaining codes = %d, want %d", replaced.RemainingRecoveryCodes(), RecoveryCodeCount)
	}
	// Old generation and old recovery set rejected.
	if _, err := replaced.ConsumeRecoveryCode(1, "set-1", 2, tConfirm.Add(time.Second)); !errors.Is(err, ErrStaleGeneration) {
		t.Fatalf("old code accepted after replacement: %v", err)
	}
	if _, err := replaced.ConsumeTOTPStep(1, confirmStep+1, tConfirm.Add(30*time.Second)); !errors.Is(err, ErrStaleGeneration) {
		t.Fatalf("old generation accepted after replacement: %v", err)
	}
	// Duplicate confirm fails.
	if _, _, err := ConfirmReplacementEnrollment(replaced, "enroll-r4", confirmStep, makeTestRecoveryCodes("admin-1", 3, "set-3"), tConfirm); !errors.Is(err, ErrInvalidEnrollment) {
		t.Fatalf("duplicate confirm error = %v, want %v", err, ErrInvalidEnrollment)
	}
	// New enrollment proof step cannot sign in.
	if _, err := replaced.ConsumeTOTPStep(2, confirmStep, tConfirm.Add(time.Second)); !errors.Is(err, ErrInvalidTOTPStep) {
		t.Fatalf("replacement confirmation step reused: %v", err)
	}
	// Overflow generation rejected.
	maxState := withFinal.Clone()
	maxState.Admin.ActiveGeneration = math.MaxInt64
	maxState.Active.Generation = math.MaxInt64
	maxState.PendingReplacement.ExpectedGeneration = math.MaxInt64
	for i := range maxState.RecoveryCodes {
		maxState.RecoveryCodes[i].Generation = math.MaxInt64
	}
	if _, _, err := ConfirmReplacementEnrollment(maxState, "enroll-r4", confirmStep, makeTestRecoveryCodes("admin-1", 2, "set-2"), tConfirm); !errors.Is(err, ErrStaleGeneration) {
		t.Fatalf("overflow generation error = %v, want %v", err, ErrStaleGeneration)
	}
}

func TestOwnerFactorStateAndTransitionGuards(t *testing.T) {
	now := time.Unix(1800000000, 0).UTC()
	step := now.Unix() / TOTPStepSeconds
	state, _, err := ActivateInitialOwner(
		makeInitialEnrollment(now), "owner@example.invalid", "verifier", step,
		makeTestRecoveryCodes("admin-1", 1, "set-1"), now,
	)
	if err != nil {
		t.Fatal(err)
	}

	// Empty SetID and zero UsedAt in recovery set validation.
	emptySet := makeTestRecoveryCodes("admin-1", 1, "")
	if err := ValidateRecoverySet("admin-1", 1, emptySet); !errors.Is(err, ErrInvalidRecoverySet) {
		t.Fatalf("empty set ID error = %v, want %v", err, ErrInvalidRecoverySet)
	}
	zeroUsed := makeTestRecoveryCodes("admin-1", 1, "set-1")
	zeroUsed[0].UsedAt = new(time.Time)
	if err := ValidateRecoverySet("admin-1", 1, zeroUsed); !errors.Is(err, ErrInvalidRecoverySet) {
		t.Fatalf("zero UsedAt error = %v, want %v", err, ErrInvalidRecoverySet)
	}

	// Authenticator validation failures.
	if err := (Authenticator{}).Validate(now); !errors.Is(err, ErrInvalidAuthenticator) {
		t.Fatalf("empty authenticator error = %v, want %v", err, ErrInvalidAuthenticator)
	}
	badStepAuth := state.Active.Clone()
	badStepAuth.LastAcceptedStep = -1
	if err := badStepAuth.Validate(now); !errors.Is(err, ErrInvalidAuthenticator) {
		t.Fatalf("negative step authenticator error = %v, want %v", err, ErrInvalidAuthenticator)
	}

	// ValidateOwnerFactorState rejects broken invariants.
	for _, tc := range []struct {
		name    string
		mutate  func(*OwnerFactorState)
		wantErr error
	}{
		{"invalid admin", func(s *OwnerFactorState) { s.Admin.Email = "" }, ErrInvalidAdministrator},
		{"nil active authenticator", func(s *OwnerFactorState) { s.Active = nil }, ErrInvalidAuthenticator},
		{"invalid active authenticator", func(s *OwnerFactorState) { s.Active.EncryptedSeed = nil }, ErrInvalidAuthenticator},
		{"mismatched active generation", func(s *OwnerFactorState) { s.Active.Generation = 2 }, ErrStaleGeneration},
		{"invalid recovery set", func(s *OwnerFactorState) { s.RecoveryCodes = s.RecoveryCodes[:9] }, ErrInvalidRecoverySet},
		{"code used before activation", func(s *OwnerFactorState) {
			early := s.Active.ActivatedAt.Add(-time.Second)
			s.RecoveryCodes[0].UsedAt = &early
		}, ErrInvalidRecoverySet},
		{"invalid pending replacement", func(s *OwnerFactorState) {
			s.PendingReplacement = &Enrollment{ID: "bad"}
		}, ErrInvalidEnrollment},
		{"pending replacement with wrong purpose", func(s *OwnerFactorState) {
			p := makeInitialEnrollment(now)
			s.PendingReplacement = &p
		}, ErrInvalidEnrollment},
		{"pending replacement with stale generation", func(s *OwnerFactorState) {
			s.PendingReplacement = &Enrollment{
				ID: "p-stale", Purpose: EnrollmentReplacement, Subject: s.Admin.ID,
				ExpectedGeneration: 99, PendingEncryptedSeed: []byte("seed"),
				ProofBinding: []byte("proof"), CreatedAt: now, ExpiresAt: now.Add(EnrollmentWindow),
				State: EnrollmentPending,
			}
		}, ErrStaleGeneration},
	} {
		t.Run(tc.name, func(t *testing.T) {
			broken := state.Clone()
			tc.mutate(&broken)
			if err := ValidateOwnerFactorState(broken, now); !errors.Is(err, tc.wantErr) {
				t.Fatalf("error = %v, want %v", err, tc.wantErr)
			}
		})
	}

	// Guards on initial activation and state transitions.
	badEnroll := makeInitialEnrollment(now)
	badEnroll.ProofBinding = nil
	if _, _, err := ActivateInitialOwner(badEnroll, "owner@example.invalid", "verifier", step, makeTestRecoveryCodes("admin-1", 1, "set-1"), now); !errors.Is(err, ErrInvalidEnrollment) {
		t.Fatalf("invalid enrollment error = %v, want %v", err, ErrInvalidEnrollment)
	}
	if _, _, err := ActivateInitialOwner(makeInitialEnrollment(now), "owner@example.invalid", "verifier", step, makeTestRecoveryCodes("admin-1", 1, "set-1")[:5], now); !errors.Is(err, ErrInvalidRecoverySet) {
		t.Fatalf("short recovery set error = %v, want %v", err, ErrInvalidRecoverySet)
	}
	if _, _, err := ActivateInitialOwner(makeInitialEnrollment(now), "   ", "verifier", step, makeTestRecoveryCodes("admin-1", 1, "set-1"), now); !errors.Is(err, ErrInvalidAdministrator) {
		t.Fatalf("blank email activation error = %v, want %v", err, ErrInvalidAdministrator)
	}

	var empty OwnerFactorState
	if _, err := empty.ConsumeTOTPStep(1, step, now); !errors.Is(err, ErrSingletonViolation) {
		t.Fatalf("unactivated TOTP error = %v, want %v", err, ErrSingletonViolation)
	}
	if _, err := empty.ConsumeRecoveryCode(1, "set-1", 1, now); !errors.Is(err, ErrSingletonViolation) {
		t.Fatalf("unactivated recovery error = %v, want %v", err, ErrSingletonViolation)
	}
	if _, _, err := BeginReplacementEnrollment(empty, "e1", []byte("s"), []byte("p"), now.Add(EnrollmentWindow), now); !errors.Is(err, ErrSingletonViolation) {
		t.Fatalf("unactivated begin replacement error = %v, want %v", err, ErrSingletonViolation)
	}
	if _, _, err := BeginReplacementEnrollment(state, "", []byte("s"), []byte("p"), now.Add(EnrollmentWindow), now); !errors.Is(err, ErrInvalidEnrollment) {
		t.Fatalf("empty replacement ID error = %v, want %v", err, ErrInvalidEnrollment)
	}
	if _, _, err := CancelReplacementEnrollment(state, "none"); !errors.Is(err, ErrInvalidEnrollment) {
		t.Fatalf("cancel without pending error = %v, want %v", err, ErrInvalidEnrollment)
	}
	if _, _, err := ExpireReplacementEnrollment(state, "none", now); !errors.Is(err, ErrInvalidEnrollment) {
		t.Fatalf("expire without pending error = %v, want %v", err, ErrInvalidEnrollment)
	}
	if _, _, err := ConfirmReplacementEnrollment(empty, "none", step, makeTestRecoveryCodes("admin-1", 2, "set-2"), now); !errors.Is(err, ErrSingletonViolation) {
		t.Fatalf("unactivated confirm error = %v, want %v", err, ErrSingletonViolation)
	}
	withPending, _, err := BeginReplacementEnrollment(state, "e-valid", []byte("seed-2"), []byte("proof-2"), now.Add(EnrollmentWindow), now)
	if err != nil {
		t.Fatal(err)
	}
	if _, _, err := ConfirmReplacementEnrollment(withPending, "e-valid", step+1, makeTestRecoveryCodes("admin-1", 2, "set-2"), now); !errors.Is(err, ErrInvalidTOTPStep) {
		t.Fatalf("future confirm step error = %v, want %v", err, ErrInvalidTOTPStep)
	}
	if _, _, err := ConfirmReplacementEnrollment(withPending, "e-valid", step, makeTestRecoveryCodes("admin-1", 2, "set-2")[:9], now); !errors.Is(err, ErrInvalidRecoverySet) {
		t.Fatalf("short confirm recovery set error = %v, want %v", err, ErrInvalidRecoverySet)
	}
}

func TestEnrollmentConfirmationTimeWindowBoundaries(t *testing.T) {
	lima := time.FixedZone("Lima", -5*60*60)
	tBase := time.Unix(1800000000, 0).UTC()
	baseStep := tBase.Unix() / TOTPStepSeconds

	assertStateUnchanged := func(t *testing.T, got, want OwnerFactorState) {
		t.Helper()
		if got.Admin != want.Admin {
			t.Fatalf("admin changed: got %+v, want %+v", got.Admin, want.Admin)
		}
		if got.Active == nil || want.Active == nil {
			t.Fatalf("active authenticator presence changed: got=%v want=%v", got.Active != nil, want.Active != nil)
		}
		if got.Active.AdminID != want.Active.AdminID ||
			got.Active.Generation != want.Active.Generation ||
			!bytes.Equal(got.Active.EncryptedSeed, want.Active.EncryptedSeed) ||
			got.Active.LastAcceptedStep != want.Active.LastAcceptedStep ||
			!got.Active.ActivatedAt.Equal(want.Active.ActivatedAt) {
			t.Fatalf("active authenticator changed: got %+v, want %+v", got.Active, want.Active)
		}
		if len(got.RecoveryCodes) != len(want.RecoveryCodes) {
			t.Fatalf("recovery code count changed: got %d, want %d", len(got.RecoveryCodes), len(want.RecoveryCodes))
		}
		for i := range want.RecoveryCodes {
			gc, wc := got.RecoveryCodes[i], want.RecoveryCodes[i]
			if gc.AdminID != wc.AdminID || gc.Generation != wc.Generation || gc.SetID != wc.SetID ||
				gc.Slot != wc.Slot || !bytes.Equal(gc.Salt, wc.Salt) || !bytes.Equal(gc.Digest, wc.Digest) ||
				(gc.UsedAt == nil) != (wc.UsedAt == nil) ||
				(gc.UsedAt != nil && !gc.UsedAt.Equal(*wc.UsedAt)) {
				t.Fatalf("recovery code[%d] changed: got %+v, want %+v", i, gc, wc)
			}
		}
		if got.PendingReplacement == nil || want.PendingReplacement == nil {
			t.Fatalf("pending replacement presence changed: got=%v want=%v", got.PendingReplacement != nil, want.PendingReplacement != nil)
		}
		gp, wp := got.PendingReplacement, want.PendingReplacement
		if gp.ID != wp.ID || gp.Purpose != wp.Purpose || gp.Subject != wp.Subject ||
			gp.ExpectedGeneration != wp.ExpectedGeneration ||
			!bytes.Equal(gp.PendingEncryptedSeed, wp.PendingEncryptedSeed) ||
			!bytes.Equal(gp.ProofBinding, wp.ProofBinding) ||
			!gp.CreatedAt.Equal(wp.CreatedAt) || !gp.ExpiresAt.Equal(wp.ExpiresAt) ||
			gp.State != wp.State {
			t.Fatalf("pending replacement changed: got %+v, want %+v", gp, wp)
		}
	}

	t.Run("initial activation", func(t *testing.T) {
		tCreate := tBase.Add(2 * time.Minute)
		createStep := tCreate.Unix() / TOTPStepSeconds
		enroll := makeInitialEnrollment(tCreate)
		codes := makeTestRecoveryCodes(enroll.Subject, 1, "set-init")

		for _, tc := range []struct {
			name    string
			now     time.Time
			step    int64
			wantErr error
		}{
			{name: "before CreatedAt UTC", now: tCreate.Add(-time.Nanosecond), step: tCreate.Add(-time.Nanosecond).Unix() / TOTPStepSeconds, wantErr: ErrInvalidEnrollment},
			{name: "before CreatedAt different offset", now: tCreate.Add(-time.Nanosecond).In(lima), step: tCreate.Add(-time.Nanosecond).Unix() / TOTPStepSeconds, wantErr: ErrInvalidEnrollment},
			{name: "at ExpiresAt rejected", now: enroll.ExpiresAt, step: enroll.ExpiresAt.Unix() / TOTPStepSeconds, wantErr: ErrEnrollmentExpired},
			{name: "TOTP two steps old at CreatedAt rejected", now: tCreate, step: createStep - 2, wantErr: ErrInvalidTOTPStep},
			{name: "TOTP future step at CreatedAt rejected", now: tCreate, step: createStep + 1, wantErr: ErrInvalidTOTPStep},
		} {
			t.Run(tc.name, func(t *testing.T) {
				gotState, gotEnroll, err := ActivateInitialOwner(enroll, "owner@example.invalid", "verifier", tc.step, codes, tc.now)
				if !errors.Is(err, tc.wantErr) {
					t.Fatalf("error = %v, want %v", err, tc.wantErr)
				}
				if gotState.Active != nil || gotEnroll.ID != "" {
					t.Fatalf("expected zero outputs on rejection, got state=%+v enroll=%+v", gotState, gotEnroll)
				}
			})
		}

		// Exact lower boundary now == CreatedAt succeeds (and accepts previous 30s step per existing TOTP rule).
		state, consumed, err := ActivateInitialOwner(enroll, "owner@example.invalid", "verifier", createStep-1, codes, tCreate)
		if err != nil {
			t.Fatalf("activation at exact CreatedAt failed: %v", err)
		}
		if !state.Admin.ActivatedAt.Equal(tCreate) || !state.Active.ActivatedAt.Equal(tCreate) || state.Active.LastAcceptedStep != createStep-1 {
			t.Fatalf("unexpected activated state at CreatedAt: %+v active=%+v", state.Admin, state.Active)
		}
		if consumed.State != EnrollmentConsumed || len(consumed.PendingEncryptedSeed) != 0 {
			t.Fatalf("consumed enrollment must clear seed: %+v", consumed)
		}
		// Current step (createStep) remains usable; previous step (createStep-1) is consumed.
		if _, err := state.ConsumeTOTPStep(1, createStep-1, tCreate); !errors.Is(err, ErrInvalidTOTPStep) {
			t.Fatalf("consumed enrollment step reused: %v", err)
		}
		if _, err := state.ConsumeTOTPStep(1, createStep, tCreate); err != nil {
			t.Fatalf("current step after previous-step activation failed: %v", err)
		}

		// Exact lower boundary with different timezone offset also succeeds.
		stateOffset, _, err := ActivateInitialOwner(enroll, "owner@example.invalid", "verifier", createStep, codes, tCreate.In(lima))
		if err != nil {
			t.Fatalf("activation at exact CreatedAt (Lima offset) failed: %v", err)
		}
		if !stateOffset.Admin.ActivatedAt.Equal(tCreate) {
			t.Fatalf("expected equal activation instant, got %v vs %v", stateOffset.Admin.ActivatedAt, tCreate)
		}
	})

	t.Run("replacement confirmation", func(t *testing.T) {
		initState, _, err := ActivateInitialOwner(
			makeInitialEnrollment(tBase), "owner@example.invalid", "verifier", baseStep,
			makeTestRecoveryCodes("admin-1", 1, "set-1"), tBase,
		)
		if err != nil {
			t.Fatal(err)
		}
		initState, err = initState.ConsumeRecoveryCode(1, "set-1", 1, tBase.Add(30*time.Second))
		if err != nil {
			t.Fatal(err)
		}

		tCreate := tBase.Add(2 * time.Minute)
		createStep := tCreate.Unix() / TOTPStepSeconds
		withPending, _, err := BeginReplacementEnrollment(
			initState, "enroll-window", []byte("pending-seed-2"), []byte("fresh-proof"), tCreate.Add(EnrollmentWindow), tCreate,
		)
		if err != nil {
			t.Fatal(err)
		}
		snapshot := withPending.Clone()
		newCodes := makeTestRecoveryCodes("admin-1", 2, "set-2")

		for _, tc := range []struct {
			name    string
			now     time.Time
			step    int64
			wantErr error
		}{
			{name: "before CreatedAt UTC", now: tCreate.Add(-time.Nanosecond), step: tCreate.Add(-time.Nanosecond).Unix() / TOTPStepSeconds, wantErr: ErrInvalidEnrollment},
			{name: "before CreatedAt different offset", now: tCreate.Add(-time.Nanosecond).In(lima), step: tCreate.Add(-time.Nanosecond).Unix() / TOTPStepSeconds, wantErr: ErrInvalidEnrollment},
			{name: "at ExpiresAt rejected", now: withPending.PendingReplacement.ExpiresAt, step: withPending.PendingReplacement.ExpiresAt.Unix() / TOTPStepSeconds, wantErr: ErrEnrollmentExpired},
			{name: "TOTP two steps old at CreatedAt rejected", now: tCreate, step: createStep - 2, wantErr: ErrInvalidTOTPStep},
			{name: "TOTP future step at CreatedAt rejected", now: tCreate, step: createStep + 1, wantErr: ErrInvalidTOTPStep},
		} {
			t.Run(tc.name, func(t *testing.T) {
				gotState, gotEnroll, err := ConfirmReplacementEnrollment(withPending, "enroll-window", tc.step, newCodes, tc.now)
				if !errors.Is(err, tc.wantErr) {
					t.Fatalf("error = %v, want %v", err, tc.wantErr)
				}
				if gotState.Active != nil || gotEnroll.ID != "" {
					t.Fatalf("expected zero outputs on rejection, got state=%+v enroll=%+v", gotState, gotEnroll)
				}
				assertStateUnchanged(t, withPending, snapshot)
			})
		}

		// Exact lower boundary now == CreatedAt succeeds with the current step rule preserved.
		replaced, consumed, err := ConfirmReplacementEnrollment(withPending, "enroll-window", createStep-1, newCodes, tCreate)
		if err != nil {
			t.Fatalf("replacement confirm at exact CreatedAt failed: %v", err)
		}
		if replaced.Admin.ActiveGeneration != 2 || replaced.Active.Generation != 2 ||
			!bytes.Equal(replaced.Active.EncryptedSeed, []byte("pending-seed-2")) ||
			!replaced.Active.ActivatedAt.Equal(tCreate) || replaced.Active.LastAcceptedStep != createStep-1 ||
			replaced.PendingReplacement != nil || replaced.RemainingRecoveryCodes() != RecoveryCodeCount {
			t.Fatalf("unexpected replaced state at CreatedAt: %+v active=%+v", replaced, replaced.Active)
		}
		if consumed.State != EnrollmentConsumed || len(consumed.PendingEncryptedSeed) != 0 {
			t.Fatalf("consumed replacement must clear seed: %+v", consumed)
		}
		// Original pending state remains unmutated because transitions are pure.
		assertStateUnchanged(t, withPending, snapshot)

		// Previous step is consumed; current step remains valid on the new generation.
		if _, err := replaced.ConsumeTOTPStep(2, createStep-1, tCreate); !errors.Is(err, ErrInvalidTOTPStep) {
			t.Fatalf("consumed replacement step reused: %v", err)
		}
		if _, err := replaced.ConsumeTOTPStep(2, createStep, tCreate); err != nil {
			t.Fatalf("current step after previous-step replacement failed: %v", err)
		}

		// Exact lower boundary with different timezone offset also succeeds.
		replacedOffset, _, err := ConfirmReplacementEnrollment(withPending, "enroll-window", createStep, newCodes, tCreate.In(lima))
		if err != nil {
			t.Fatalf("replacement confirm at exact CreatedAt (Lima offset) failed: %v", err)
		}
		if !replacedOffset.Active.ActivatedAt.Equal(tCreate) {
			t.Fatalf("expected equal replacement instant, got %v vs %v", replacedOffset.Active.ActivatedAt, tCreate)
		}
	})
}
