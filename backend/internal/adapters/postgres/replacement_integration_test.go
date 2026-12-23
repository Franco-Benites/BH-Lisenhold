//go:build integration

package postgres

import (
	"context"
	"encoding/base32"
	"errors"
	"net/netip"
	"testing"
	"time"

	"github.com/Franco-Benites/BH-Lisenhold/backend/internal/adapters/security"
	"github.com/Franco-Benites/BH-Lisenhold/backend/internal/identity/application"
	"github.com/Franco-Benites/BH-Lisenhold/backend/internal/identity/domain"
	"github.com/pquerna/otp"
	"github.com/pquerna/otp/totp"
)

func TestOwnerReplacementRequiresFreshProofAndIssuesOnce(t *testing.T) {
	ctx, db, factors := factorFixture(t)
	now := time.Now().UTC().Truncate(time.Second)
	clock := func() time.Time { return now }
	factors.clock = clock
	state, _, oldCodes := activateSyntheticOwner(t, ctx, factors, now.Add(-time.Minute))
	sessions, err := NewSessionRepository(db.Pool)
	mustNoErr(t, err)
	sessions.clock = clock
	sessionToken, sessionDigest, err := application.NewOpaqueToken(application.CryptoRandom, "session")
	mustNoErr(t, err)
	sessionID := domain.SessionID(syntheticUUID(t))
	_, err = sessions.CreateAdministratorSession(ctx, CreateAdminSessionRequest{
		SessionID: sessionID, TokenDigest: sessionDigest, CSRFBinding: syntheticDigest("csrf"),
		AdminID: state.Admin.ID, ExpectedGeneration: 1, IssuedAt: now,
	})
	mustNoErr(t, err)
	_ = sessionToken
	proof, digest, err := application.NewOpaqueToken(application.CryptoRandom, "replacement")
	mustNoErr(t, err)
	_, err = factors.IssueReplacementProof(ctx, IssueReplacementProofRequest{
		ProofDigest: digest, AdminID: state.Admin.ID, SessionID: sessionID, Generation: 1, IssuedAt: now,
	})
	mustNoErr(t, err)
	key := make([]byte, 32)
	for i := range key {
		key[i] = byte(i + 1)
	}
	seeds := security.NewTOTPSecretCipher("test", map[string][]byte{"test": key}, "authenticator")
	attempts, err := NewAttemptRepository(db.Pool, DefaultLimitPolicy())
	mustNoErr(t, err)
	service, err := application.NewReplacementService(application.ReplacementDependencies{
		Store: NewOwnerReplacementStore(factors, sessions), Seeds: seeds,
		Material: security.NewTOTPEnrollmentGenerator("Rental system"),
		Verifier: security.NewTOTPVerifier(6, 1), Recovery: security.NewDefaultRecoveryCodeGenerator(),
		Limits: NewProofLimitStore(attempts), Clock: clock, Random: application.CryptoRandom,
	})
	mustNoErr(t, err)
	status, err := service.Status(ctx, sessionDigest)
	mustNoErr(t, err)
	if status.Generation != 1 || status.RemainingCodes != 10 {
		t.Fatalf("status: %+v", status)
	}
	if _, err := service.Begin(ctx, sessionDigest, ""); err == nil {
		t.Fatal("session alone began replacement")
	}
	pending, err := service.Begin(ctx, sessionDigest, proof)
	mustNoErr(t, err)
	if len(pending.QR) == 0 {
		t.Fatal("missing setup QR")
	}
	if _, err := service.Begin(ctx, sessionDigest, proof); err == nil {
		t.Fatal("proof reused")
	}
	enrollment, err := factors.GetEnrollment(ctx, pending.ID)
	mustNoErr(t, err)
	seed, err := seeds.Decrypt(ctx, state.Admin.ID, 2, enrollment.PendingEncryptedSeed)
	mustNoErr(t, err)
	defer clear(seed)
	code := syntheticTOTP(t, seed, now)
	_, err = service.Confirm(ctx, sessionDigest, pending.Context, pending.ID, "invalid", netip.MustParseAddr("192.0.2.1"))
	if !errors.Is(err, application.ErrInvalidAuthenticatorProof) {
		t.Fatalf("invalid proof: %v", err)
	}
	issued, err := service.Confirm(ctx, sessionDigest, pending.Context, pending.ID, code, netip.MustParseAddr("192.0.2.1"))
	mustNoErr(t, err)
	if issued.Generation != 2 || len(issued.RecoveryCodes) != 10 {
		t.Fatal("invalid issuance")
	}
	if _, err := service.Confirm(ctx, sessionDigest, pending.Context, pending.ID, code, netip.MustParseAddr("192.0.2.1")); !errors.Is(err, application.ErrStaleReplacement) {
		t.Fatalf("confirmation replay: %v", err)
	}
	status, err = service.Status(ctx, sessionDigest)
	mustNoErr(t, err)
	if status.Generation != 2 || status.RemainingCodes != 10 {
		t.Fatalf("committed status: %+v", status)
	}
	if _, matched, err := security.MatchRecoveryCode(oldCodes.Printable[0], mustRecoverySet(t, ctx, factors, state.Admin.ID, 2)); err != nil || matched {
		t.Fatalf("retired recovery code matched: %v", err)
	}
	// A new sign-in supplies a new authorization. Cancellation preserves generation two.
	_, secondDigest, err := application.NewOpaqueToken(application.CryptoRandom, "session")
	mustNoErr(t, err)
	secondID := domain.SessionID(syntheticUUID(t))
	_, err = sessions.CreateAdministratorSession(ctx, CreateAdminSessionRequest{
		SessionID: secondID, TokenDigest: secondDigest, CSRFBinding: syntheticDigest("csrf-2"),
		AdminID: state.Admin.ID, ExpectedGeneration: 2, IssuedAt: now,
	})
	mustNoErr(t, err)
	secondProof, secondProofDigest, err := application.NewOpaqueToken(application.CryptoRandom, "replacement")
	mustNoErr(t, err)
	_, err = factors.IssueReplacementProof(ctx, IssueReplacementProofRequest{
		ProofDigest: secondProofDigest, AdminID: state.Admin.ID, SessionID: secondID, Generation: 2, IssuedAt: now,
	})
	mustNoErr(t, err)
	second, err := service.Begin(ctx, secondDigest, secondProof)
	mustNoErr(t, err)
	if err := service.Cancel(ctx, sessionDigest, second.Context, second.ID); err == nil {
		t.Fatal("another session cancelled the enrollment")
	}
	mustNoErr(t, service.Cancel(ctx, secondDigest, second.Context, second.ID))
	cancelled, err := factors.GetEnrollment(ctx, second.ID)
	mustNoErr(t, err)
	if cancelled.State != domain.EnrollmentCancelled || len(cancelled.PendingEncryptedSeed) != 0 {
		t.Fatal("cancelled enrollment retained its seed")
	}
	status, err = service.Status(ctx, secondDigest)
	mustNoErr(t, err)
	if status.Generation != 2 || status.RemainingCodes != 10 {
		t.Fatalf("cancelled status: %+v", status)
	}
	if _, err := service.Confirm(ctx, secondDigest, second.Context, second.ID, code, netip.MustParseAddr("192.0.2.1")); err == nil {
		t.Fatal("cancelled enrollment confirmed")
	}
	_, thirdDigest, err := application.NewOpaqueToken(application.CryptoRandom, "session")
	mustNoErr(t, err)
	thirdID := domain.SessionID(syntheticUUID(t))
	_, err = sessions.CreateAdministratorSession(ctx, CreateAdminSessionRequest{
		SessionID: thirdID, TokenDigest: thirdDigest, CSRFBinding: syntheticDigest("csrf-3"),
		AdminID: state.Admin.ID, ExpectedGeneration: 2, IssuedAt: now,
	})
	mustNoErr(t, err)
	thirdProof, thirdProofDigest, err := application.NewOpaqueToken(application.CryptoRandom, "replacement")
	mustNoErr(t, err)
	_, err = factors.IssueReplacementProof(ctx, IssueReplacementProofRequest{
		ProofDigest: thirdProofDigest, AdminID: state.Admin.ID, SessionID: thirdID, Generation: 2, IssuedAt: now,
	})
	mustNoErr(t, err)
	third, err := service.Begin(ctx, thirdDigest, thirdProof)
	mustNoErr(t, err)
	now = now.Add(domain.EnrollmentWindow)
	_, err = service.Status(ctx, thirdDigest)
	mustNoErr(t, err)
	expired, err := factors.GetEnrollment(ctx, third.ID)
	mustNoErr(t, err)
	if expired.State != domain.EnrollmentExpired || len(expired.PendingEncryptedSeed) != 0 {
		t.Fatal("abandoned enrollment retained its seed")
	}
}

func syntheticTOTP(t *testing.T, seed []byte, now time.Time) string {
	t.Helper()
	code, err := totp.GenerateCodeCustom(base32.StdEncoding.WithPadding(base32.NoPadding).EncodeToString(seed), now,
		totp.ValidateOpts{Period: 30, Digits: otp.DigitsSix, Algorithm: otp.AlgorithmSHA1})
	mustNoErr(t, err)
	return code
}

func TestReplacementCancelChecksDeadlineAfterSessionLock(t *testing.T) {
	ctx, db, factors := factorFixture(t)
	start := time.Now().UTC().Truncate(time.Second)
	clock := newControllableClock(start)
	factors.clock = clock.Now
	state, _, _ := activateSyntheticOwner(t, ctx, factors, start.Add(-time.Minute))
	sessions, err := NewSessionRepositoryWithClock(db.Pool, clock.Now)
	mustNoErr(t, err)
	sessionID := domain.SessionID(syntheticUUID(t))
	_, err = sessions.CreateAdministratorSession(ctx, CreateAdminSessionRequest{
		SessionID: sessionID, TokenDigest: syntheticDigest("cancel-session"), CSRFBinding: syntheticDigest("cancel-csrf"),
		AdminID: state.Admin.ID, ExpectedGeneration: 1, IssuedAt: start,
	})
	mustNoErr(t, err)
	proof := syntheticDigest("cancel-proof")
	_, err = factors.IssueReplacementProof(ctx, IssueReplacementProofRequest{
		ProofDigest: proof, AdminID: state.Admin.ID, SessionID: sessionID, Generation: 1, IssuedAt: start,
	})
	mustNoErr(t, err)
	id := domain.EnrollmentID(syntheticUUID(t))
	binding := syntheticDigest("cancel-binding")
	_, err = factors.BeginReplacementEnrollmentFresh(ctx, BeginReplacementEnrollmentRequest{
		ID: id, AdminID: state.Admin.ID, SessionID: sessionID, ExpectedGeneration: 1,
		ProofDigest: proof, PendingEncryptedSeed: []byte("sealed"), ProofBinding: binding,
		CreatedAt: start, ExpiresAt: start.Add(domain.EnrollmentWindow),
	})
	mustNoErr(t, err)
	lock, pid := beginWithPID(t, ctx, db)
	defer func() { _ = lock.Rollback(ctx) }()
	_, err = lock.Exec(ctx, "SELECT 1 FROM sessions WHERE session_id = $1 FOR UPDATE", string(sessionID))
	mustNoErr(t, err)
	result := make(chan error, 1)
	go func() {
		_, err := factors.CancelReplacementEnrollmentFresh(ctx, CancelReplacementRequest{
			EnrollmentID: id, AdminID: state.Admin.ID, SessionID: sessionID, ExpectedGeneration: 1,
			ProofBinding: binding, Now: start,
		})
		result <- err
	}()
	waitBlockedBy(t, ctx, db, pid, "transactionid", 1)
	clock.Advance(domain.EnrollmentWindow)
	mustNoErr(t, lock.Commit(ctx))
	if err := <-result; !errors.Is(err, domain.ErrEnrollmentExpired) {
		t.Fatalf("cancel after wait: %v", err)
	}
	expired, err := factors.GetEnrollment(ctx, id)
	mustNoErr(t, err)
	if expired.State != domain.EnrollmentExpired || len(expired.PendingEncryptedSeed) != 0 {
		t.Fatal("expired enrollment retained its seed")
	}
}

func mustRecoverySet(t *testing.T, ctx context.Context, repo *FactorRepository, id domain.AdministratorID, generation int64) []domain.RecoveryCode {
	t.Helper()
	codes, err := repo.GetRecoverySet(ctx, id, generation)
	mustNoErr(t, err)
	return codes
}
