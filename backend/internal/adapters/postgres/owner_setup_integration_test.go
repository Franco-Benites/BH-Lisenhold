//go:build integration

package postgres

import (
	"encoding/base32"
	"errors"
	"net/netip"
	"testing"
	"time"

	"github.com/pquerna/otp"
	"github.com/pquerna/otp/totp"

	"github.com/Franco-Benites/BH-Lisenhold/backend/internal/adapters/security"
	"github.com/Franco-Benites/BH-Lisenhold/backend/internal/identity/application"
	"github.com/Franco-Benites/BH-Lisenhold/backend/internal/identity/domain"
)

func TestOwnerSetupRequiresLocalProofAndActivatesOnlyOnce(t *testing.T) {
	ctx, db := accessFixture(t)
	now := time.Now().UTC().Truncate(time.Second)
	clock := func() time.Time { return now }
	factors, err := NewFactorRepository(db.Pool)
	mustNoErr(t, err)
	factors.clock = clock
	attempts, err := NewAttemptRepository(db.Pool, DefaultLimitPolicy())
	mustNoErr(t, err)
	store := NewOwnerEnrollmentStore(factors)
	key := make([]byte, 32)
	for i := range key {
		key[i] = byte(i + 1)
	}
	seeds := security.NewTOTPSecretCipher("test", map[string][]byte{"test": key}, "authenticator")
	protector := security.NewOwnerSetupProtector("test", map[string][]byte{"test": key})
	service, err := application.NewOwnerSetupService(application.OwnerSetupDependencies{
		Store: store, Passwords: security.NewCredentials(1, 2, time.Second),
		Seeds: seeds, Protector: protector, Material: security.NewTOTPEnrollmentGenerator("Rental system"),
		Verifier: security.NewTOTPVerifier(6, 1), Recovery: security.NewDefaultRecoveryCodeGenerator(),
		Limits: NewProofLimitStore(attempts),
		Clock:  clock, Random: application.CryptoRandom,
	})
	mustNoErr(t, err)
	token, err := service.Provision(ctx, "owner@example.test", []byte("synthetic test password"))
	mustNoErr(t, err)
	start := now
	now = now.Add(domain.EnrollmentWindow)
	if _, err := service.Begin(ctx, token); err == nil {
		t.Fatal("expired local authorization accepted")
	}
	now = start
	if _, err := service.Begin(ctx, token+"x"); err == nil {
		t.Fatal("tampered setup authorization accepted")
	}
	pending, err := service.Begin(ctx, token)
	mustNoErr(t, err)
	if len(pending.QR) == 0 || pending.ID == "" || pending.Context == "" {
		t.Fatal("missing protected enrollment view")
	}
	if _, err := service.Begin(ctx, token); err == nil {
		t.Fatal("setup authorization reused")
	}
	source := netip.MustParseAddr("192.0.2.1")
	if codes, err := service.Confirm(ctx, pending.Context+"x", pending.ID, "000000", source); err == nil || len(codes) != 0 {
		t.Fatal("unbound confirmation accepted")
	}
	enrollment, err := factors.GetEnrollment(ctx, pending.ID)
	mustNoErr(t, err)
	seed, err := seeds.Decrypt(ctx, enrollment.Subject, 1, enrollment.PendingEncryptedSeed)
	mustNoErr(t, err)
	defer clear(seed)
	code, err := totp.GenerateCodeCustom(base32.StdEncoding.WithPadding(base32.NoPadding).EncodeToString(seed), now,
		totp.ValidateOpts{Period: 30, Digits: otp.DigitsSix, Algorithm: otp.AlgorithmSHA1})
	mustNoErr(t, err)
	previous, err := totp.GenerateCodeCustom(base32.StdEncoding.WithPadding(base32.NoPadding).EncodeToString(seed), now.Add(-30*time.Second),
		totp.ValidateOpts{Period: 30, Digits: otp.DigitsSix, Algorithm: otp.AlgorithmSHA1})
	mustNoErr(t, err)
	wrong := "000000"
	for wrong == code || wrong == previous {
		if wrong == "000000" {
			wrong = "000001"
		} else {
			wrong = "000002"
		}
	}
	if codes, err := service.Confirm(ctx, pending.Context, pending.ID, wrong, source); err == nil || len(codes) != 0 {
		t.Fatal("incorrect proof activated the owner")
	}
	codes, err := service.Confirm(ctx, pending.Context, pending.ID, code, source)
	mustNoErr(t, err)
	if len(codes) != domain.RecoveryCodeCount {
		t.Fatalf("recovery codes = %d", len(codes))
	}
	owner, err := factors.GetOwner(ctx)
	mustNoErr(t, err)
	valid, err := security.NewCredentials(1, 2, time.Second).Verify(ctx, []byte("synthetic test password"), application.PasswordVerifier(owner.PasswordVerifier))
	mustNoErr(t, err)
	if !valid || owner.Email != "owner@example.test" {
		t.Fatal("provisioned credentials were not activated")
	}
	if codes, err := service.Confirm(ctx, pending.Context, pending.ID, code, source); err == nil || len(codes) != 0 {
		t.Fatal("confirmation replay issued codes")
	}
	if _, err := service.Provision(ctx, "other@example.test", []byte("synthetic other password")); err == nil {
		t.Fatal("provisioning remained available after activation")
	}
	var sessions int
	mustNoErr(t, db.Pool.QueryRow(ctx, "SELECT count(*) FROM sessions").Scan(&sessions))
	if sessions != 0 {
		t.Fatal("initial confirmation granted a session")
	}
}

func TestOwnerSetupLimitsRepeatedProofFailures(t *testing.T) {
	ctx, db := accessFixture(t)
	now := time.Now().UTC().Truncate(time.Second)
	factors, err := NewFactorRepository(db.Pool)
	mustNoErr(t, err)
	factors.clock = func() time.Time { return now }
	attempts, err := NewAttemptRepository(db.Pool, DefaultLimitPolicy())
	mustNoErr(t, err)
	key := make([]byte, 32)
	for i := range key {
		key[i] = byte(i + 1)
	}
	service, err := application.NewOwnerSetupService(application.OwnerSetupDependencies{
		Store: NewOwnerEnrollmentStore(factors), Passwords: security.NewCredentials(1, 2, time.Second),
		Seeds:     security.NewTOTPSecretCipher("test", map[string][]byte{"test": key}, "authenticator"),
		Protector: security.NewOwnerSetupProtector("test", map[string][]byte{"test": key}),
		Material:  security.NewTOTPEnrollmentGenerator("Rental system"), Verifier: security.NewTOTPVerifier(6, 1),
		Recovery: security.NewDefaultRecoveryCodeGenerator(), Limits: NewProofLimitStore(attempts),
		Clock: func() time.Time { return now }, Random: application.CryptoRandom,
	})
	mustNoErr(t, err)
	token, err := service.Provision(ctx, "owner@example.test", []byte("synthetic test password"))
	mustNoErr(t, err)
	pending, err := service.Begin(ctx, token)
	mustNoErr(t, err)
	for i := 0; i < 5; i++ {
		_, err := service.Confirm(ctx, pending.Context, pending.ID, "invalid", netip.MustParseAddr("192.0.2.1"))
		if !errors.Is(err, application.ErrInvalidAuthenticatorProof) {
			t.Fatalf("attempt %d: %v", i, err)
		}
	}
	_, err = service.Confirm(ctx, pending.Context, pending.ID, "123456", netip.MustParseAddr("192.0.2.2"))
	if !errors.Is(err, application.ErrProofRateLimited) {
		t.Fatalf("proof limit = %v", err)
	}
	if _, err := factors.GetOwner(ctx); !errors.Is(err, ErrOwnerNotFound) {
		t.Fatalf("owner unexpectedly activated: %v", err)
	}
	start := now
	now = now.Add(domain.EnrollmentWindow)
	if _, err := service.Confirm(ctx, pending.Context, pending.ID, "123456", netip.MustParseAddr("192.0.2.1")); err == nil {
		t.Fatal("expired enrollment accepted")
	}
	expired, err := factors.GetEnrollment(ctx, pending.ID)
	mustNoErr(t, err)
	if expired.State != domain.EnrollmentExpired || len(expired.PendingEncryptedSeed) != 0 {
		t.Fatal("expired enrollment retained its pending seed")
	}
	now = start
	if _, err := service.Confirm(ctx, pending.Context, pending.ID, "123456", netip.MustParseAddr("192.0.2.1")); err == nil {
		t.Fatal("expired enrollment was revived")
	}
}
