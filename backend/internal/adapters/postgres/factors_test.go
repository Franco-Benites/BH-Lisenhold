package postgres

import (
	"bytes"
	"errors"
	"fmt"
	"strings"
	"testing"
	"time"

	"github.com/Franco-Benites/BH-Lisenhold/backend/internal/identity/domain"
)

func TestNewFactorRepositoryRejectsNilPool(t *testing.T) {
	repo, err := NewFactorRepository(nil)
	if repo != nil || !errors.Is(err, ErrInvalidFactorConfig) {
		t.Fatalf("got repo=%v err=%v, want nil and ErrInvalidFactorConfig", repo, err)
	}
}

func TestValidateEnrollmentTimesPreservesExactNanosecondsAndBounds(t *testing.T) {
	base := time.Date(2026, 12, 21, 10, 0, 0, 123456789, time.UTC)

	validCreated, validExpires, err := validateEnrollmentTimes(base, base.Add(domain.EnrollmentWindow))
	if err != nil {
		t.Fatalf("exact five-minute window with sub-microsecond nanoseconds failed: %v", err)
	}
	if !validCreated.Equal(base) || !validExpires.Equal(base.Add(domain.EnrollmentWindow)) {
		t.Fatalf("got created=%v expires=%v, want %v and %v", validCreated, validExpires, base, base.Add(domain.EnrollmentWindow))
	}

	// Sub-microsecond window within the same microsecond is preserved intact via *_subus_ns.
	subStart := time.Date(2026, 12, 21, 10, 0, 0, 100, time.UTC)
	subEnd := time.Date(2026, 12, 21, 10, 0, 0, 600, time.UTC)
	gotSubStart, gotSubEnd, err := validateEnrollmentTimes(subStart, subEnd)
	if err != nil {
		t.Fatalf("sub-microsecond window failed: %v", err)
	}
	if !gotSubStart.Equal(subStart) || !gotSubEnd.Equal(subEnd) {
		t.Fatalf("got subStart=%v subEnd=%v, want %v and %v", gotSubStart, gotSubEnd, subStart, subEnd)
	}

	cases := []struct {
		name      string
		createdAt time.Time
		expiresAt time.Time
	}{
		{"zero created", time.Time{}, base.Add(time.Minute)},
		{"zero expires", base, time.Time{}},
		{"equal instants", base, base},
		{"expires before created", base, base.Add(-time.Nanosecond)},
		{"one nanosecond over five minutes", base, base.Add(domain.EnrollmentWindow + time.Nanosecond)},
		{"one microsecond over five minutes", base, base.Add(domain.EnrollmentWindow + time.Microsecond)},
	}
	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			if _, _, err := validateEnrollmentTimes(tc.createdAt, tc.expiresAt); !errors.Is(err, domain.ErrInvalidEnrollment) {
				t.Fatalf("got err=%v, want domain.ErrInvalidEnrollment", err)
			}
		})
	}
}

func TestReplacementAuthorizationRedactsDigest(t *testing.T) {
	secretDigest := []byte("synthetic-proof-digest-must-not-leak")
	auth := ReplacementAuthorization{
		ProofDigest: secretDigest,
		AdminID:     "00000000-0000-4000-8000-000000000010",
		SessionID:   "00000000-0000-4000-8000-000000000041",
		Generation:  1,
		IssuedAt:    time.Date(2026, 12, 22, 18, 0, 0, 0, time.UTC),
		ExpiresAt:   time.Date(2026, 12, 22, 18, 5, 0, 0, time.UTC),
	}
	for _, formatted := range []string{auth.String(), auth.GoString(), fmt.Sprintf("%v", auth), fmt.Sprintf("%#v", auth)} {
		if strings.Contains(formatted, string(secretDigest)) {
			t.Fatalf("formatted authorization leaked proof digest: %q", formatted)
		}
	}
	if !bytes.Equal(auth.ProofDigest, secretDigest) {
		t.Fatal("proof digest was unexpectedly altered")
	}
}

func TestFactorSentinelErrorsContainNoPlaceholdersOrSecrets(t *testing.T) {
	errs := []error{
		ErrInvalidFactorConfig,
		ErrOwnerNotFound,
		ErrOwnerAlreadyExists,
		ErrEnrollmentNotFound,
		ErrEnrollmentContextMismatch,
		ErrStaleEnrollment,
		ErrReplacementProofNotFound,
		ErrReplacementProofInvalid,
		ErrReplacementProofUsed,
		ErrReplacementProofExpired,
	}
	for _, err := range errs {
		msg := err.Error()
		if strings.TrimSpace(msg) == "" {
			t.Fatal("empty sentinel error message")
		}
		if strings.ContainsAny(msg, "%$") {
			t.Fatalf("unexpected format character in sentinel error: %q", msg)
		}
	}
}

func TestBindReplacementProofScopesContextAndRedactsRawBinding(t *testing.T) {
	raw := []byte("synthetic-raw-proof-binding")
	adminA := domain.AdministratorID("00000000-0000-4000-8000-000000000010")
	adminB := domain.AdministratorID("00000000-0000-4000-8000-000000000011")
	sessA := domain.SessionID("00000000-0000-4000-8000-000000000041")
	sessB := domain.SessionID("00000000-0000-4000-8000-000000000042")

	base := bindReplacementProof(sessA, adminA, 1, raw)
	again := bindReplacementProof(sessA, adminA, 1, raw)
	if !bytes.Equal(base, again) {
		t.Fatal("bindReplacementProof must be deterministic")
	}
	if bytes.Contains(base, raw) {
		t.Fatal("bound proof leaked raw binding bytes")
	}
	for _, tc := range []struct {
		name string
		got  []byte
	}{
		{"different session", bindReplacementProof(sessB, adminA, 1, raw)},
		{"different admin", bindReplacementProof(sessA, adminB, 1, raw)},
		{"different generation", bindReplacementProof(sessA, adminA, 2, raw)},
		{"different raw binding", bindReplacementProof(sessA, adminA, 1, []byte("other-raw"))},
	} {
		t.Run(tc.name, func(t *testing.T) {
			if bytes.Equal(base, tc.got) {
				t.Fatalf("expected distinct bound proof for %s", tc.name)
			}
		})
	}
}
