package postgres

import (
	"bytes"
	"errors"
	"net/netip"
	"testing"
	"time"

	"github.com/Franco-Benites/BH-Lisenhold/backend/internal/identity/domain"
)

func TestDefaultLimitPolicyAndValidation(t *testing.T) {
	p := DefaultLimitPolicy()
	if err := p.Validate(); err != nil {
		t.Fatalf("default policy invalid: %v", err)
	}
	if p.Password.MaxFailures != 5 || p.Password.Window != 15*time.Minute || p.Password.Pause != 15*time.Minute {
		t.Fatalf("unexpected password policy: %+v", p.Password)
	}
	if p.Factor.MaxFailures != 5 || p.Factor.Window != 15*time.Minute || p.Factor.Pause != 15*time.Minute {
		t.Fatalf("unexpected factor policy: %+v", p.Factor)
	}
	if p.IPSubmissions != 60 || p.IPWindow != 60*time.Second {
		t.Fatalf("unexpected IP policy: %+v", p)
	}

	invalid := []struct {
		name   string
		mutate func(*LimitPolicy)
	}{
		{"zero password failures", func(p *LimitPolicy) { p.Password.MaxFailures = 0 }},
		{"zero password window", func(p *LimitPolicy) { p.Password.Window = 0 }},
		{"zero password pause", func(p *LimitPolicy) { p.Password.Pause = 0 }},
		{"zero password in-flight ttl", func(p *LimitPolicy) { p.Password.InFlightTTL = 0 }},
		{"zero factor failures", func(p *LimitPolicy) { p.Factor.MaxFailures = 0 }},
		{"zero factor window", func(p *LimitPolicy) { p.Factor.Window = 0 }},
		{"zero factor pause", func(p *LimitPolicy) { p.Factor.Pause = 0 }},
		{"zero factor in-flight ttl", func(p *LimitPolicy) { p.Factor.InFlightTTL = 0 }},
		{"zero ip submissions", func(p *LimitPolicy) { p.IPSubmissions = 0 }},
		{"zero ip window", func(p *LimitPolicy) { p.IPWindow = 0 }},
	}
	for _, tc := range invalid {
		t.Run(tc.name, func(t *testing.T) {
			copyPolicy := DefaultLimitPolicy()
			tc.mutate(&copyPolicy)
			if err := copyPolicy.Validate(); !errors.Is(err, ErrInvalidLimitConfig) {
				t.Fatalf("got err=%v, want ErrInvalidLimitConfig", err)
			}
		})
	}
}

func TestCeilRetryAfterSeconds(t *testing.T) {
	for _, tc := range []struct {
		d    time.Duration
		want int64
	}{
		{-5 * time.Second, 0},
		{0, 0},
		{time.Nanosecond, 1},
		{999 * time.Millisecond, 1},
		{time.Second, 1},
		{time.Second + time.Nanosecond, 2},
		{14*time.Minute + 59*time.Second + 100*time.Millisecond, 900},
		{14*time.Minute + 59*time.Second, 899},
	} {
		if got := ceilRetryAfterSeconds(tc.d); got != tc.want {
			t.Fatalf("ceilRetryAfterSeconds(%v)=%d, want %d", tc.d, got, tc.want)
		}
	}
}

func TestNormalizeSourceIP(t *testing.T) {
	mapped := netip.MustParseAddr("::ffff:192.0.2.10")
	got, err := normalizeSourceIP(mapped)
	if err != nil || got != netip.MustParseAddr("192.0.2.10") {
		t.Fatalf("mapped IP normalized to %v, err=%v", got, err)
	}
	v6 := netip.MustParseAddr("2001:db8::1")
	if got, err := normalizeSourceIP(v6); err != nil || got != v6 {
		t.Fatalf("IPv6 normalized to %v, err=%v", got, err)
	}
	if _, err := normalizeSourceIP(netip.Addr{}); err == nil {
		t.Fatal("expected error for zero IP")
	}
}

func TestAccountLimitKeyIsOpaqueAndScoped(t *testing.T) {
	adminKey := AccountLimitKey(domain.RoleAdministrator, "owner@example.test")
	unitKey := AccountLimitKey(domain.RoleUnit, "owner@example.test")
	otherUnit := AccountLimitKey(domain.RoleUnit, "PROP001-DEP101")
	if len(adminKey) != 32 {
		t.Fatalf("digest len=%d, want 32", len(adminKey))
	}
	if bytes.Equal(adminKey, unitKey) {
		t.Fatal("admin and unit keys collided for same identifier")
	}
	if bytes.Equal(unitKey, otherUnit) {
		t.Fatal("distinct identifiers collided")
	}
	if bytes.Contains(otherUnit, []byte("PROP001-DEP101")) {
		t.Fatal("key leaked raw identifier")
	}
}

func TestRestoreAttemptRejectsInconsistentRecords(t *testing.T) {
	base := time.Date(2026, 12, 21, 9, 0, 0, 0, time.UTC)
	verifiedAt := base.Add(37 * time.Second)
	reservedAt := base.Add(2 * time.Second)
	reservedUntil := reservedAt.Add(5 * time.Minute)
	adminID := "00000000-0000-4000-8000-000000000010"
	gen := int64(1)
	digest := []byte("widget-digest")

	validPending := attemptRow{
		ID:           "00000000-0000-4000-8000-000000000001",
		Binding:      []byte("pre-auth"),
		Role:         "unit",
		WidgetAction: "unit_sign_in",
		State:        "pending",
		CreatedAt:    base,
		ExpiresAt:    base.Add(domain.AttemptWindow),
	}
	if got, err := restoreAttempt(validPending); err != nil || got.State != domain.AttemptPending || got.VerifiedAt != nil {
		t.Fatalf("valid pending rejected: %+v err=%v", got, err)
	}

	validVerified := validPending
	validVerified.State = "verified"
	validVerified.VerifiedAt = &verifiedAt
	validVerified.TokenDigest = digest
	validVerified.ReservedUntil = &reservedUntil
	validVerified.TokenReservedAt = &reservedAt
	if got, err := restoreAttempt(validVerified); err != nil || got.State != domain.AttemptVerified || got.VerifiedAt == nil || !got.VerifiedAt.Equal(verifiedAt) {
		t.Fatalf("valid verified rejected or lost VerifiedAt: %+v err=%v", got, err)
	}

	validChallenge := attemptRow{
		ID:              "00000000-0000-4000-8000-000000000002",
		Binding:         []byte("pre-auth"),
		Role:            "admin",
		Subject:         &adminID,
		Generation:      &gen,
		WidgetAction:    "admin_sign_in",
		TokenDigest:     digest,
		ReservedUntil:   &reservedUntil,
		TokenReservedAt: &reservedAt,
		VerifiedAt:      &verifiedAt,
		State:           "challenge",
		CreatedAt:       base,
		ExpiresAt:       verifiedAt.Add(domain.AttemptWindow),
	}
	if got, err := restoreAttempt(validChallenge); err != nil || got.State != domain.AttemptChallenge || got.Subject != adminID || got.VerifiedAt == nil || !got.VerifiedAt.Equal(verifiedAt) {
		t.Fatalf("valid challenge rejected or lost VerifiedAt: %+v err=%v", got, err)
	}

	// A challenge whose widget reservation expired and was released remains valid.
	releasedChallenge := validChallenge
	releasedChallenge.TokenDigest = nil
	releasedChallenge.ReservedUntil = nil
	if got, err := restoreAttempt(releasedChallenge); err != nil || got.State != domain.AttemptChallenge || len(got.TokenDigest) != 0 || got.ReservedUntil != nil {
		t.Fatalf("challenge after released widget reservation rejected: %+v err=%v", got, err)
	}

	// A verified attempt whose widget reservation expired and was released remains valid.
	releasedVerified := validVerified
	releasedVerified.TokenDigest = nil
	releasedVerified.ReservedUntil = nil
	if got, err := restoreAttempt(releasedVerified); err != nil || got.State != domain.AttemptVerified || len(got.TokenDigest) != 0 {
		t.Fatalf("verified attempt after released widget reservation rejected: %+v err=%v", got, err)
	}

	cases := []struct {
		name string
		row  attemptRow
	}{
		{
			name: "pending expires after window",
			row: func() attemptRow {
				r := validPending
				r.ExpiresAt = base.Add(domain.AttemptWindow + time.Second)
				return r
			}(),
		},
		{
			name: "pending with verified_at",
			row: func() attemptRow {
				r := validPending
				r.VerifiedAt = &verifiedAt
				return r
			}(),
		},
		{
			name: "verified expires after window",
			row: func() attemptRow {
				r := validVerified
				r.ExpiresAt = base.Add(domain.AttemptWindow + time.Nanosecond)
				return r
			}(),
		},
		{
			name: "verified missing verified_at",
			row: func() attemptRow {
				r := validVerified
				r.VerifiedAt = nil
				return r
			}(),
		},
		{
			name: "verified never reserved token",
			row: func() attemptRow {
				r := validVerified
				r.TokenDigest = nil
				r.ReservedUntil = nil
				r.TokenReservedAt = nil
				return r
			}(),
		},
		{
			name: "challenge missing verified_at",
			row: func() attemptRow {
				r := validChallenge
				r.VerifiedAt = nil
				return r
			}(),
		},
		{
			name: "challenge never reserved token",
			row: func() attemptRow {
				r := validChallenge
				r.TokenDigest = nil
				r.ReservedUntil = nil
				r.TokenReservedAt = nil
				return r
			}(),
		},
		{
			name: "challenge expires after verified_at plus window",
			row: func() attemptRow {
				r := validChallenge
				r.ExpiresAt = verifiedAt.Add(domain.AttemptWindow + time.Nanosecond)
				return r
			}(),
		},
		{
			name: "challenge missing subject",
			row: func() attemptRow {
				r := validChallenge
				r.Subject = nil
				return r
			}(),
		},
		{
			name: "unit role with generation",
			row: func() attemptRow {
				r := validPending
				r.Generation = &gen
				return r
			}(),
		},
		{
			name: "mismatched widget action",
			row: func() attemptRow {
				r := validPending
				r.WidgetAction = "admin_sign_in"
				return r
			}(),
		},
	}
	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			if _, err := restoreAttempt(tc.row); !errors.Is(err, domain.ErrInvalidAttempt) {
				t.Fatalf("got err=%v, want domain.ErrInvalidAttempt", err)
			}
		})
	}
}
