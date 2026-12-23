//go:build integration

package postgres

import (
	"bytes"
	"context"
	"errors"
	"fmt"
	"sync"
	"testing"
	"time"

	"github.com/jackc/pgx/v5"

	"github.com/Franco-Benites/BH-Lisenhold/backend/internal/identity/domain"
)

func TestFactorRepoReplacementBusinessFlowAndLostResponse(t *testing.T) {
	ctx, db, repo := factorFixture(t)
	now := time.Now().UTC().Truncate(time.Microsecond)
	initState, _, gen1Codes := activateSyntheticOwner(t, ctx, repo, now)
	oldSeed := initState.Active.EncryptedSeed

	// Step 1: Owner lost phone, signs in with 1 recovery code (slot 1) -> 9 left.
	session1 := domain.SessionID(syntheticUUID(t))
	proof1Digest := syntheticDigest("proof-1")
	res1, err := repo.ConsumeRecoveryCodeWithTx(ctx, ConsumeRecoveryCodeRequest{
		AdminID:            testOwnerID,
		ExpectedGeneration: 1,
		SetID:              gen1Codes.SetID,
		Slot:               1,
		Now:                now,
	}, func(ctx context.Context, tx pgx.Tx, res RecoveryConsumeResult) error {
		return insertAdminSessionTx(t, ctx, tx, session1, testOwnerID, now, "recovery-login")
	})
	if err != nil || res1.Remaining != 9 {
		t.Fatalf("recovery login remaining=%d err=%v", res1.Remaining, err)
	}
	if _, err := repo.IssueReplacementProof(ctx, IssueReplacementProofRequest{
		ProofDigest: proof1Digest,
		AdminID:     testOwnerID,
		SessionID:   session1,
		Generation:  1,
		IssuedAt:    now,
	}); err != nil {
		t.Fatal(err)
	}

	// Step 2: Start replacement and CANCEL it. Old authenticator and 9 codes stay valid!
	enroll1ID := domain.EnrollmentID(syntheticUUID(t))
	binding1 := syntheticDigest("repl-binding-1")
	if _, err := repo.BeginReplacementEnrollment(ctx, BeginReplacementEnrollmentRequest{
		ID:                   enroll1ID,
		AdminID:              testOwnerID,
		SessionID:            session1,
		ExpectedGeneration:   1,
		ProofDigest:          proof1Digest,
		PendingEncryptedSeed: []byte("cancelled-new-seed"),
		ProofBinding:         binding1,
		CreatedAt:            now,
		ExpiresAt:            now.Add(domain.EnrollmentWindow),
	}); err != nil {
		t.Fatal(err)
	}
	if _, err := repo.CancelReplacementEnrollment(ctx, CancelReplacementRequest{
		EnrollmentID:       enroll1ID,
		AdminID:            testOwnerID,
		SessionID:          session1,
		ExpectedGeneration: 1,
		ProofBinding:       binding1,
		Now:                now,
	}); err != nil {
		t.Fatal(err)
	}
	afterCancel, err := repo.GetOwnerFactorState(ctx, now)
	if err != nil {
		t.Fatal(err)
	}
	if afterCancel.Admin.ActiveGeneration != 1 || afterCancel.RemainingRecoveryCodes() != 9 || !bytes.Equal(afterCancel.Active.EncryptedSeed, oldSeed) {
		t.Fatalf("cancel altered active state: gen=%d rem=%d", afterCancel.Admin.ActiveGeneration, afterCancel.RemainingRecoveryCodes())
	}

	// Consumed proof1 cannot start another replacement.
	if _, err := repo.BeginReplacementEnrollment(ctx, BeginReplacementEnrollmentRequest{
		ID:                   domain.EnrollmentID(syntheticUUID(t)),
		AdminID:              testOwnerID,
		SessionID:            session1,
		ExpectedGeneration:   1,
		ProofDigest:          proof1Digest,
		PendingEncryptedSeed: []byte("reuse-proof-seed"),
		ProofBinding:         syntheticDigest("repl-binding-reuse"),
		CreatedAt:            now,
		ExpiresAt:            now.Add(domain.EnrollmentWindow),
	}); !errors.Is(err, ErrReplacementProofUsed) {
		t.Fatalf("expected ErrReplacementProofUsed, got %v", err)
	}

	// Step 3: Start a second replacement with a fresh session/proof and EXPIRE it.
	// Still 9 remaining codes and old authenticator intact.
	session2 := domain.SessionID(syntheticUUID(t))
	proof2Digest := syntheticDigest("proof-2")
	step2Now := now.Add(30 * time.Second)
	step2, _ := domain.TOTPStep(step2Now)
	if _, err := repo.ConsumeTOTPStepWithTx(ctx, ConsumeTOTPStepRequest{
		AdminID:            testOwnerID,
		ExpectedGeneration: 1,
		MatchedStep:        step2,
		Now:                step2Now,
	}, func(ctx context.Context, tx pgx.Tx, auth domain.Authenticator) error {
		return insertAdminSessionTx(t, ctx, tx, session2, testOwnerID, step2Now, "totp-login-2")
	}); err != nil {
		t.Fatal(err)
	}
	if _, err := repo.IssueReplacementProof(ctx, IssueReplacementProofRequest{
		ProofDigest: proof2Digest,
		AdminID:     testOwnerID,
		SessionID:   session2,
		Generation:  1,
		IssuedAt:    step2Now,
	}); err != nil {
		t.Fatal(err)
	}
	enroll2ID := domain.EnrollmentID(syntheticUUID(t))
	binding2 := syntheticDigest("repl-binding-2")
	pending2, err := repo.BeginReplacementEnrollment(ctx, BeginReplacementEnrollmentRequest{
		ID:                   enroll2ID,
		AdminID:              testOwnerID,
		SessionID:            session2,
		ExpectedGeneration:   1,
		ProofDigest:          proof2Digest,
		PendingEncryptedSeed: []byte("expired-new-seed"),
		ProofBinding:         binding2,
		CreatedAt:            step2Now,
		ExpiresAt:            step2Now.Add(domain.EnrollmentWindow),
	})
	if err != nil {
		t.Fatal(err)
	}
	// Attempting to confirm AT exact expiry fails and destroys pending seed.
	gen2Codes := generateSyntheticCodes(t, ctx, testOwnerID, 2)
	expStep, _ := domain.TOTPStep(pending2.ExpiresAt)
	repo.clock = func() time.Time { return pending2.ExpiresAt }
	if _, err := repo.ConfirmReplacementEnrollment(ctx, ConfirmReplacementRequest{
		EnrollmentID:       enroll2ID,
		AdminID:            testOwnerID,
		SessionID:          session2,
		ExpectedGeneration: 1,
		ProofBinding:       binding2,
		ActivationStep:     expStep,
		RecoveryCodes:      gen2Codes.Records,
		Now:                pending2.ExpiresAt,
	}); !errors.Is(err, domain.ErrEnrollmentExpired) {
		t.Fatalf("expected ErrEnrollmentExpired at exact expiry, got %v", err)
	}
	storedExp, err := repo.GetEnrollment(ctx, enroll2ID)
	if err != nil || storedExp.State != domain.EnrollmentExpired || len(storedExp.PendingEncryptedSeed) != 0 {
		t.Fatalf("expired seed not cleared: state=%s len=%d err=%v", storedExp.State, len(storedExp.PendingEncryptedSeed), err)
	}
	statusAfterExp, err := repo.GetActiveGenerationStatus(ctx)
	if err != nil || statusAfterExp.Generation != 1 || statusAfterExp.RemainingCodes != 9 || statusAfterExp.HasPendingReplacement {
		t.Fatalf("unexpected status after expiry: %+v err=%v", statusAfterExp, err)
	}

	// Step 4: Successful replacement rotates atomically to generation 2 with 10 fresh codes.
	session3 := domain.SessionID(syntheticUUID(t))
	proof3Digest := syntheticDigest("proof-3")
	step3Now := step2Now.Add(30 * time.Second)
	if err := db.WithinTx(ctx, func(tx pgx.Tx) error {
		return insertAdminSessionTx(t, ctx, tx, session3, testOwnerID, step3Now, "login-3")
	}); err != nil {
		t.Fatal(err)
	}
	if _, err := repo.IssueReplacementProof(ctx, IssueReplacementProofRequest{
		ProofDigest: proof3Digest,
		AdminID:     testOwnerID,
		SessionID:   session3,
		Generation:  1,
		IssuedAt:    step3Now,
	}); err != nil {
		t.Fatal(err)
	}
	enroll3ID := domain.EnrollmentID(syntheticUUID(t))
	binding3 := syntheticDigest("repl-binding-3")
	newSeed := []byte("sealed-seed-gen-2")
	pending3, err := repo.BeginReplacementEnrollment(ctx, BeginReplacementEnrollmentRequest{
		ID:                   enroll3ID,
		AdminID:              testOwnerID,
		SessionID:            session3,
		ExpectedGeneration:   1,
		ProofDigest:          proof3Digest,
		PendingEncryptedSeed: newSeed,
		ProofBinding:         binding3,
		CreatedAt:            step3Now,
		ExpiresAt:            step3Now.Add(domain.EnrollmentWindow),
	})
	if err != nil {
		t.Fatal(err)
	}

	// While replacement is pending, old authenticator MUST still be active.
	statusPending, err := repo.GetActiveGenerationStatus(ctx)
	if err != nil || statusPending.Generation != 1 || statusPending.RemainingCodes != 9 || !statusPending.HasPendingReplacement {
		t.Fatalf("pending replacement altered active view: %+v err=%v", statusPending, err)
	}

	// Only 1 pending replacement allowed per owner.
	session4 := domain.SessionID(syntheticUUID(t))
	proof4Digest := syntheticDigest("proof-4")
	if err := db.WithinTx(ctx, func(tx pgx.Tx) error {
		return insertAdminSessionTx(t, ctx, tx, session4, testOwnerID, step3Now, "login-4")
	}); err != nil {
		t.Fatal(err)
	}
	if _, err := repo.IssueReplacementProof(ctx, IssueReplacementProofRequest{
		ProofDigest: proof4Digest,
		AdminID:     testOwnerID,
		SessionID:   session4,
		Generation:  1,
		IssuedAt:    step3Now,
	}); err != nil {
		t.Fatal(err)
	}
	if _, err := repo.BeginReplacementEnrollment(ctx, BeginReplacementEnrollmentRequest{
		ID:                   domain.EnrollmentID(syntheticUUID(t)),
		AdminID:              testOwnerID,
		SessionID:            session4,
		ExpectedGeneration:   1,
		ProofDigest:          proof4Digest,
		PendingEncryptedSeed: []byte("second-pending"),
		ProofBinding:         syntheticDigest("second-pending-bind"),
		CreatedAt:            step3Now,
		ExpiresAt:            step3Now.Add(domain.EnrollmentWindow),
	}); !errors.Is(err, domain.ErrPendingExists) {
		t.Fatalf("expected ErrPendingExists for second pending replacement, got %v", err)
	}

	// Confirm right at expires_at - 1ns succeeds!
	confirmAt := pending3.ExpiresAt.Add(-time.Nanosecond)
	gen2Step, _ := domain.TOTPStep(confirmAt)
	sessionsBefore := countTable(t, ctx, db, `SELECT count(*) FROM sessions`)
	repo.clock = func() time.Time { return confirmAt }
	confirmRes, err := repo.ConfirmReplacementEnrollment(ctx, ConfirmReplacementRequest{
		EnrollmentID:       enroll3ID,
		AdminID:            testOwnerID,
		SessionID:          session3,
		ExpectedGeneration: 1,
		ProofBinding:       binding3,
		ActivationStep:     gen2Step,
		RecoveryCodes:      gen2Codes.Records,
		Now:                confirmAt,
	})
	if err != nil {
		t.Fatal(err)
	}
	if confirmRes.State.Admin.ActiveGeneration != 2 || confirmRes.State.RemainingRecoveryCodes() != 10 {
		t.Fatalf("unexpected rotated state: gen=%d rem=%d", confirmRes.State.Admin.ActiveGeneration, confirmRes.State.RemainingRecoveryCodes())
	}
	if !bytes.Equal(confirmRes.State.Active.EncryptedSeed, newSeed) || confirmRes.Enrollment.State != domain.EnrollmentConsumed || len(confirmRes.Enrollment.PendingEncryptedSeed) != 0 {
		t.Fatalf("unexpected rotated authenticator or enrollment state")
	}
	// Replacement must NOT create or delete any session.
	if sessionsAfter := countTable(t, ctx, db, `SELECT count(*) FROM sessions`); sessionsAfter != sessionsBefore {
		t.Fatalf("replacement altered session count: before=%d after=%d", sessionsBefore, sessionsAfter)
	}

	// Lost response replay: repeating the exact confirmation must fail and NOT rotate again.
	gen3Codes := generateSyntheticCodes(t, ctx, testOwnerID, 3)
	if _, err := repo.ConfirmReplacementEnrollment(ctx, ConfirmReplacementRequest{
		EnrollmentID:       enroll3ID,
		AdminID:            testOwnerID,
		SessionID:          session3,
		ExpectedGeneration: 1,
		ProofBinding:       binding3,
		ActivationStep:     gen2Step,
		RecoveryCodes:      gen3Codes.Records,
		Now:                confirmAt,
	}); !errors.Is(err, ErrStaleEnrollment) {
		t.Fatalf("expected ErrStaleEnrollment on confirmation replay, got %v", err)
	}

	// Committed generation and single 10-code set remain unchanged.
	statusAfterReplay, err := repo.GetActiveGenerationStatus(ctx)
	if err != nil || statusAfterReplay.Generation != 2 || statusAfterReplay.RemainingCodes != 10 || statusAfterReplay.HasPendingReplacement {
		t.Fatalf("replay altered state: %+v err=%v", statusAfterReplay, err)
	}

	// All 9 old unused recovery codes from generation 1 are invalidated.
	if _, err := repo.GetRecoverySet(ctx, testOwnerID, 1); !errors.Is(err, domain.ErrStaleGeneration) {
		t.Fatalf("expected ErrStaleGeneration reading retired recovery set, got %v", err)
	}
	if _, err := repo.ConsumeRecoveryCodeWithTx(ctx, ConsumeRecoveryCodeRequest{
		AdminID:            testOwnerID,
		ExpectedGeneration: 1,
		SetID:              gen1Codes.SetID,
		Slot:               2,
		Now:                confirmAt,
	}, func(ctx context.Context, tx pgx.Tx, res RecoveryConsumeResult) error {
		return nil
	}); !errors.Is(err, domain.ErrStaleGeneration) {
		t.Fatalf("expected ErrStaleGeneration consuming old code, got %v", err)
	}

	// Old replacement proof4 bound to generation 1 cannot start replacement on generation 2.
	if _, err := repo.BeginReplacementEnrollment(ctx, BeginReplacementEnrollmentRequest{
		ID:                   domain.EnrollmentID(syntheticUUID(t)),
		AdminID:              testOwnerID,
		SessionID:            session4,
		ExpectedGeneration:   1,
		ProofDigest:          proof4Digest,
		PendingEncryptedSeed: []byte("stale-gen-proof-seed"),
		ProofBinding:         syntheticDigest("stale-gen-proof-bind"),
		CreatedAt:            step3Now,
		ExpiresAt:            step3Now.Add(domain.EnrollmentWindow),
	}); !errors.Is(err, domain.ErrStaleGeneration) {
		t.Fatalf("expected ErrStaleGeneration for stale proof generation, got %v", err)
	}
}

func TestFactorRepoReplacementProofRestrictionsAndCleanup(t *testing.T) {
	ctx, db, repo := factorFixture(t)
	now := time.Now().UTC().Truncate(time.Microsecond)
	activateSyntheticOwner(t, ctx, repo, now)

	sessionA := domain.SessionID(syntheticUUID(t))
	sessionB := domain.SessionID(syntheticUUID(t))
	if err := db.WithinTx(ctx, func(tx pgx.Tx) error {
		if err := insertAdminSessionTx(t, ctx, tx, sessionA, testOwnerID, now, "sess-a"); err != nil {
			return err
		}
		return insertAdminSessionTx(t, ctx, tx, sessionB, testOwnerID, now, "sess-b")
	}); err != nil {
		t.Fatal(err)
	}

	proofA := syntheticDigest("proof-a")
	auth, err := repo.IssueReplacementProof(ctx, IssueReplacementProofRequest{
		ProofDigest: proofA,
		AdminID:     testOwnerID,
		SessionID:   sessionA,
		Generation:  1,
		IssuedAt:    now,
	})
	if err != nil {
		t.Fatal(err)
	}

	// Wrong session binding must fail without consuming proofA.
	if _, err := repo.BeginReplacementEnrollment(ctx, BeginReplacementEnrollmentRequest{
		ID:                   domain.EnrollmentID(syntheticUUID(t)),
		AdminID:              testOwnerID,
		SessionID:            sessionB,
		ExpectedGeneration:   1,
		ProofDigest:          proofA,
		PendingEncryptedSeed: []byte("wrong-sess-seed"),
		ProofBinding:         syntheticDigest("wrong-sess-bind"),
		CreatedAt:            now,
		ExpiresAt:            now.Add(domain.EnrollmentWindow),
	}); !errors.Is(err, ErrReplacementProofInvalid) {
		t.Fatalf("expected ErrReplacementProofInvalid for wrong session, got %v", err)
	}

	// Before issued_at must fail (using a valid 5-minute enrollment window).
	if _, err := repo.BeginReplacementEnrollment(ctx, BeginReplacementEnrollmentRequest{
		ID:                   domain.EnrollmentID(syntheticUUID(t)),
		AdminID:              testOwnerID,
		SessionID:            sessionA,
		ExpectedGeneration:   1,
		ProofDigest:          proofA,
		PendingEncryptedSeed: []byte("early-proof-seed"),
		ProofBinding:         syntheticDigest("early-proof-bind"),
		CreatedAt:            auth.IssuedAt.Add(-time.Nanosecond),
		ExpiresAt:            auth.IssuedAt.Add(domain.EnrollmentWindow - time.Nanosecond),
	}); !errors.Is(err, ErrReplacementProofInvalid) {
		t.Fatalf("expected ErrReplacementProofInvalid before issued_at, got %v", err)
	}

	// Duplicate proof issuance for the same session or wrong generation must fail.
	if _, err := repo.IssueReplacementProof(ctx, IssueReplacementProofRequest{
		ProofDigest: syntheticDigest("proof-a-dup"),
		AdminID:     testOwnerID,
		SessionID:   sessionA,
		Generation:  1,
		IssuedAt:    now,
	}); !errors.Is(err, ErrReplacementProofInvalid) {
		t.Fatalf("expected ErrReplacementProofInvalid for second proof on same session, got %v", err)
	}
	if _, err := repo.IssueReplacementProof(ctx, IssueReplacementProofRequest{
		ProofDigest: syntheticDigest("proof-b-bad-gen"),
		AdminID:     testOwnerID,
		SessionID:   sessionB,
		Generation:  2,
		IssuedAt:    now,
	}); !errors.Is(err, ErrReplacementProofInvalid) {
		t.Fatalf("expected ErrReplacementProofInvalid for wrong generation, got %v", err)
	}

	// At exact expires_at must fail as expired.
	if _, err := repo.BeginReplacementEnrollment(ctx, BeginReplacementEnrollmentRequest{
		ID:                   domain.EnrollmentID(syntheticUUID(t)),
		AdminID:              testOwnerID,
		SessionID:            sessionA,
		ExpectedGeneration:   1,
		ProofDigest:          proofA,
		PendingEncryptedSeed: []byte("exp-proof-seed"),
		ProofBinding:         syntheticDigest("exp-proof-bind"),
		CreatedAt:            auth.ExpiresAt,
		ExpiresAt:            auth.ExpiresAt.Add(time.Minute),
	}); !errors.Is(err, ErrReplacementProofExpired) {
		t.Fatalf("expected ErrReplacementProofExpired at exact expiry, got %v", err)
	}

	// Revoked session invalidates proofA.
	if err := db.WithinTx(ctx, func(tx pgx.Tx) error {
		_, err := tx.Exec(ctx, `UPDATE sessions SET revoked_at = $2, revocation_reason = 'logout' WHERE session_id = $1`, string(sessionA), now)
		return err
	}); err != nil {
		t.Fatal(err)
	}
	if _, err := repo.BeginReplacementEnrollment(ctx, BeginReplacementEnrollmentRequest{
		ID:                   domain.EnrollmentID(syntheticUUID(t)),
		AdminID:              testOwnerID,
		SessionID:            sessionA,
		ExpectedGeneration:   1,
		ProofDigest:          proofA,
		PendingEncryptedSeed: []byte("revoked-proof-seed"),
		ProofBinding:         syntheticDigest("revoked-proof-bind"),
		CreatedAt:            now,
		ExpiresAt:            now.Add(domain.EnrollmentWindow),
	}); !errors.Is(err, ErrReplacementProofInvalid) {
		t.Fatalf("expected ErrReplacementProofInvalid for revoked session, got %v", err)
	}

	// Premature cleanup must NOT remove live replacement authorization proofA.
	deleted, err := repo.CleanupExpiredReplacementProofs(ctx, now.Add(time.Minute))
	if err != nil || deleted != 0 {
		t.Fatalf("premature cleanup deleted=%d err=%v, want 0", deleted, err)
	}
	if proofs := countTable(t, ctx, db, `SELECT count(*) FROM replacement_authorizations`); proofs != 1 {
		t.Fatalf("expected 1 proof retained before expiry, got %d", proofs)
	}

	// Seed an actually expired proof using sessionC (trigger temporarily disabled only for seeding).
	sessionC := domain.SessionID(syntheticUUID(t))
	pastIssued := now.Add(-6 * time.Minute)
	pastExpires := pastIssued.Add(5 * time.Minute)
	proofC := syntheticDigest("proof-c-expired")
	if err := db.WithinTx(ctx, func(tx pgx.Tx) error {
		if err := insertAdminSessionTx(t, ctx, tx, sessionC, testOwnerID, pastIssued, "sess-c"); err != nil {
			return err
		}
		if _, err := tx.Exec(ctx, `ALTER TABLE replacement_authorizations DISABLE TRIGGER validate_replacement_proof`); err != nil {
			return err
		}
		if _, err := tx.Exec(ctx, `INSERT INTO replacement_authorizations (proof_digest, admin_id, session_id, generation, issued_at, expires_at)
			VALUES ($1, $2, $3, 1, $4, $5)`, proofC, string(testOwnerID), string(sessionC), pastIssued, pastExpires); err != nil {
			return err
		}
		_, err := tx.Exec(ctx, `ALTER TABLE replacement_authorizations ENABLE TRIGGER validate_replacement_proof`)
		return err
	}); err != nil {
		t.Fatal(err)
	}
	deleted, err = repo.CleanupExpiredReplacementProofs(ctx, now)
	if err != nil || deleted != 1 {
		t.Fatalf("expired cleanup deleted=%d err=%v, want 1", deleted, err)
	}

	// Exact proof.ExpiresAt - 1ns boundary succeeds for a live proof on sessionB.
	proofB := syntheticDigest("proof-b-boundary")
	authB, err := repo.IssueReplacementProof(ctx, IssueReplacementProofRequest{
		ProofDigest: proofB,
		AdminID:     testOwnerID,
		SessionID:   sessionB,
		Generation:  1,
		IssuedAt:    now,
	})
	if err != nil {
		t.Fatal(err)
	}
	nearExpiry := authB.ExpiresAt.Add(-time.Nanosecond)
	pendingB, err := repo.BeginReplacementEnrollment(ctx, BeginReplacementEnrollmentRequest{
		ID:                   domain.EnrollmentID(syntheticUUID(t)),
		AdminID:              testOwnerID,
		SessionID:            sessionB,
		ExpectedGeneration:   1,
		ProofDigest:          proofB,
		PendingEncryptedSeed: []byte("boundary-proof-seed"),
		ProofBinding:         syntheticDigest("boundary-proof-bind"),
		CreatedAt:            nearExpiry,
		ExpiresAt:            nearExpiry.Add(domain.EnrollmentWindow),
	})
	if err != nil {
		t.Fatalf("expected proof accepted at expires_at - 1ns, got %v", err)
	}
	// ExpireEnrollment must reject before expires_at and clear seed at expires_at.
	if _, err := repo.ExpireEnrollment(ctx, pendingB.ID, pendingB.ExpiresAt.Add(-time.Nanosecond)); !errors.Is(err, domain.ErrInvalidEnrollment) {
		t.Fatalf("expected ErrInvalidEnrollment before enrollment expiry, got %v", err)
	}
	expiredB, err := repo.ExpireEnrollment(ctx, pendingB.ID, pendingB.ExpiresAt)
	if err != nil || expiredB.State != domain.EnrollmentExpired || len(expiredB.PendingEncryptedSeed) != 0 {
		t.Fatalf("expected expired enrollment with cleared seed, got %+v err=%v", expiredB, err)
	}
}

func TestFactorRepoConcurrentBeginAndConfirmReplacement(t *testing.T) {
	ctx, db, repo1 := factorFixture(t)
	peerPool := openPeerPool(t, ctx, db)
	repo2, err := NewFactorRepository(peerPool)
	if err != nil {
		t.Fatal(err)
	}
	now := time.Now().UTC().Truncate(time.Microsecond)
	activateSyntheticOwner(t, ctx, repo1, now)
	sessionID := domain.SessionID(syntheticUUID(t))
	if err := db.WithinTx(ctx, func(tx pgx.Tx) error {
		return insertAdminSessionTx(t, ctx, tx, sessionID, testOwnerID, now, "repl-race-sess")
	}); err != nil {
		t.Fatal(err)
	}
	proofDigest := syntheticDigest("repl-race-proof")
	if _, err := repo1.IssueReplacementProof(ctx, IssueReplacementProofRequest{
		ProofDigest: proofDigest,
		AdminID:     testOwnerID,
		SessionID:   sessionID,
		Generation:  1,
		IssuedAt:    now,
	}); err != nil {
		t.Fatal(err)
	}

	// Race two BeginReplacementEnrollment calls sharing the same proof digest.
	start := make(chan struct{})
	beginErrs := make(chan error, 2)
	beginIDs := make(chan domain.EnrollmentID, 2)
	var wg sync.WaitGroup
	for i, r := range []*FactorRepository{repo1, repo2} {
		wg.Add(1)
		go func(idx int, repo *FactorRepository) {
			defer wg.Done()
			<-start
			id := domain.EnrollmentID(syntheticUUID(t))
			_, err := repo.BeginReplacementEnrollment(ctx, BeginReplacementEnrollmentRequest{
				ID:                   id,
				AdminID:              testOwnerID,
				SessionID:            sessionID,
				ExpectedGeneration:   1,
				ProofDigest:          proofDigest,
				PendingEncryptedSeed: []byte(fmt.Sprintf("race-seed-%d", idx)),
				ProofBinding:         syntheticDigest("shared-repl-binding"),
				CreatedAt:            now,
				ExpiresAt:            now.Add(domain.EnrollmentWindow),
			})
			if err == nil {
				beginIDs <- id
			}
			beginErrs <- err
		}(i, r)
	}
	close(start)
	wg.Wait()
	close(beginErrs)
	close(beginIDs)
	var beginWins, beginUsed int
	for err := range beginErrs {
		switch {
		case err == nil:
			beginWins++
		case errors.Is(err, ErrReplacementProofUsed):
			beginUsed++
		default:
			t.Fatalf("unexpected concurrent begin error: %v", err)
		}
	}
	if beginWins != 1 || beginUsed != 1 {
		t.Fatalf("begin wins=%d used=%d, want 1 and 1", beginWins, beginUsed)
	}
	winningID := <-beginIDs

	// Race two ConfirmReplacementEnrollment calls on the same pending enrollment.
	step, _ := domain.TOTPStep(now)
	codesA := generateSyntheticCodes(t, ctx, testOwnerID, 2)
	codesB := generateSyntheticCodes(t, ctx, testOwnerID, 2)
	start = make(chan struct{})
	confirmErrs := make(chan error, 2)
	for i, r := range []*FactorRepository{repo1, repo2} {
		rc := codesA.Records
		if i == 1 {
			rc = codesB.Records
		}
		wg.Add(1)
		go func(repo *FactorRepository, records []domain.RecoveryCode) {
			defer wg.Done()
			<-start
			_, err := repo.ConfirmReplacementEnrollment(ctx, ConfirmReplacementRequest{
				EnrollmentID:       winningID,
				AdminID:            testOwnerID,
				SessionID:          sessionID,
				ExpectedGeneration: 1,
				ProofBinding:       syntheticDigest("shared-repl-binding"),
				ActivationStep:     step,
				RecoveryCodes:      records,
				Now:                now,
			})
			confirmErrs <- err
		}(r, rc)
	}
	close(start)
	wg.Wait()
	close(confirmErrs)
	var confirmWins, confirmStale int
	for err := range confirmErrs {
		switch {
		case err == nil:
			confirmWins++
		case errors.Is(err, ErrStaleEnrollment):
			confirmStale++
		default:
			t.Fatalf("unexpected concurrent confirm error: %v", err)
		}
	}
	if confirmWins != 1 || confirmStale != 1 {
		t.Fatalf("confirm wins=%d stale=%d, want 1 and 1", confirmWins, confirmStale)
	}
	if sets := countTable(t, ctx, db, `SELECT count(DISTINCT set_id) FROM recovery_codes`); sets != 1 {
		t.Fatalf("expected 1 recovery set, got %d", sets)
	}
	if codes := countTable(t, ctx, db, `SELECT count(*) FROM recovery_codes WHERE generation = 2 AND used_at IS NULL`); codes != 10 {
		t.Fatalf("expected 10 unused gen-2 recovery codes, got %d", codes)
	}
}

func TestFactorRepoConcurrentConfirmAndCancel(t *testing.T) {
	ctx, db, repo1 := factorFixture(t)
	peerPool := openPeerPool(t, ctx, db)
	repo2, err := NewFactorRepository(peerPool)
	if err != nil {
		t.Fatal(err)
	}
	now := time.Now().UTC().Truncate(time.Microsecond)
	activateSyntheticOwner(t, ctx, repo1, now)
	sessionID := domain.SessionID(syntheticUUID(t))
	if err := db.WithinTx(ctx, func(tx pgx.Tx) error {
		return insertAdminSessionTx(t, ctx, tx, sessionID, testOwnerID, now, "race-sess")
	}); err != nil {
		t.Fatal(err)
	}
	proofDigest := syntheticDigest("race-proof")
	if _, err := repo1.IssueReplacementProof(ctx, IssueReplacementProofRequest{
		ProofDigest: proofDigest,
		AdminID:     testOwnerID,
		SessionID:   sessionID,
		Generation:  1,
		IssuedAt:    now,
	}); err != nil {
		t.Fatal(err)
	}
	enrollID := domain.EnrollmentID(syntheticUUID(t))
	binding := syntheticDigest("race-binding")
	if _, err := repo1.BeginReplacementEnrollment(ctx, BeginReplacementEnrollmentRequest{
		ID:                   enrollID,
		AdminID:              testOwnerID,
		SessionID:            sessionID,
		ExpectedGeneration:   1,
		ProofDigest:          proofDigest,
		PendingEncryptedSeed: []byte("race-new-seed"),
		ProofBinding:         binding,
		CreatedAt:            now,
		ExpiresAt:            now.Add(domain.EnrollmentWindow),
	}); err != nil {
		t.Fatal(err)
	}
	step, _ := domain.TOTPStep(now)
	gen2Codes := generateSyntheticCodes(t, ctx, testOwnerID, 2)

	start := make(chan struct{})
	confirmRes := make(chan error, 1)
	cancelRes := make(chan error, 1)
	var wg sync.WaitGroup
	wg.Add(2)
	go func() {
		defer wg.Done()
		<-start
		_, err := repo1.ConfirmReplacementEnrollment(ctx, ConfirmReplacementRequest{
			EnrollmentID:       enrollID,
			AdminID:            testOwnerID,
			SessionID:          sessionID,
			ExpectedGeneration: 1,
			ProofBinding:       binding,
			ActivationStep:     step,
			RecoveryCodes:      gen2Codes.Records,
			Now:                now,
		})
		confirmRes <- err
	}()
	go func() {
		defer wg.Done()
		<-start
		_, err := repo2.CancelReplacementEnrollment(ctx, CancelReplacementRequest{
			EnrollmentID:       enrollID,
			AdminID:            testOwnerID,
			SessionID:          sessionID,
			ExpectedGeneration: 1,
			ProofBinding:       binding,
			Now:                now,
		})
		cancelRes <- err
	}()
	close(start)
	wg.Wait()

	cErr := <-confirmRes
	xErr := <-cancelRes
	switch {
	case cErr == nil && errors.Is(xErr, ErrStaleEnrollment):
		st, err := repo1.GetActiveGenerationStatus(ctx)
		if err != nil || st.Generation != 2 || st.RemainingCodes != 10 || st.HasPendingReplacement {
			t.Fatalf("unexpected state when confirm won: %+v err=%v", st, err)
		}
	case xErr == nil && errors.Is(cErr, ErrStaleEnrollment):
		st, err := repo1.GetActiveGenerationStatus(ctx)
		if err != nil || st.Generation != 1 || st.RemainingCodes != 10 || st.HasPendingReplacement {
			t.Fatalf("unexpected state when cancel won: %+v err=%v", st, err)
		}
	default:
		t.Fatalf("unexpected race outcome: confirmErr=%v cancelErr=%v", cErr, xErr)
	}
}

// H1 regressions: replacement confirmation and cancellation revalidate the
// exact initiating active owner session inside the transaction while keeping
// the initial authorization lifetime distinct from the enrollment window.
func TestFactorRepoH1SessionRevalidation(t *testing.T) {
	t.Run("revoked different idle-expired sessions rejected and state preserved", func(t *testing.T) {
		ctx, db, repo := factorFixture(t)
		now := time.Now().UTC().Truncate(time.Microsecond)
		initState, _, gen1Codes := activateSyntheticOwner(t, ctx, repo, now)
		oldSeed := initState.Active.EncryptedSeed

		// Spend one recovery code so 9 remain.
		sessionA := domain.SessionID(syntheticUUID(t))
		sessionB := domain.SessionID(syntheticUUID(t))
		if _, err := repo.ConsumeRecoveryCodeWithTx(ctx, ConsumeRecoveryCodeRequest{
			AdminID:            testOwnerID,
			ExpectedGeneration: 1,
			SetID:              gen1Codes.SetID,
			Slot:               1,
			Now:                now,
		}, func(ctx context.Context, tx pgx.Tx, res RecoveryConsumeResult) error {
			return insertAdminSessionTx(t, ctx, tx, sessionA, testOwnerID, now, "h1-sess-a")
		}); err != nil {
			t.Fatal(err)
		}
		if err := db.WithinTx(ctx, func(tx pgx.Tx) error {
			return insertAdminSessionTx(t, ctx, tx, sessionB, testOwnerID, now, "h1-sess-b")
		}); err != nil {
			t.Fatal(err)
		}
		proofDigest := syntheticDigest("h1-proof-a")
		if _, err := repo.IssueReplacementProof(ctx, IssueReplacementProofRequest{
			ProofDigest: proofDigest,
			AdminID:     testOwnerID,
			SessionID:   sessionA,
			Generation:  1,
			IssuedAt:    now,
		}); err != nil {
			t.Fatal(err)
		}
		enrollID := domain.EnrollmentID(syntheticUUID(t))
		binding := syntheticDigest("h1-binding-a")
		if _, err := repo.BeginReplacementEnrollment(ctx, BeginReplacementEnrollmentRequest{
			ID:                   enrollID,
			AdminID:              testOwnerID,
			SessionID:            sessionA,
			ExpectedGeneration:   1,
			ProofDigest:          proofDigest,
			PendingEncryptedSeed: []byte("h1-pending-seed"),
			ProofBinding:         binding,
			CreatedAt:            now,
			ExpiresAt:            now.Add(domain.EnrollmentWindow),
		}); err != nil {
			t.Fatal(err)
		}

		// Confirming from a different valid session of the same owner must fail.
		step, _ := domain.TOTPStep(now)
		gen2Codes := generateSyntheticCodes(t, ctx, testOwnerID, 2)
		if _, err := repo.ConfirmReplacementEnrollment(ctx, ConfirmReplacementRequest{
			EnrollmentID:       enrollID,
			AdminID:            testOwnerID,
			SessionID:          sessionB,
			ExpectedGeneration: 1,
			ProofBinding:       binding,
			ActivationStep:     step,
			RecoveryCodes:      gen2Codes.Records,
			Now:                now,
		}); !errors.Is(err, ErrEnrollmentContextMismatch) {
			t.Fatalf("expected ErrEnrollmentContextMismatch for different session confirm, got %v", err)
		}

		// Cancelling via initial CancelEnrollment or from a different session must fail.
		if _, err := repo.CancelEnrollment(ctx, enrollID, testOwnerID, binding); !errors.Is(err, ErrEnrollmentContextMismatch) {
			t.Fatalf("expected ErrEnrollmentContextMismatch calling CancelEnrollment on replacement, got %v", err)
		}
		if _, err := repo.CancelReplacementEnrollment(ctx, CancelReplacementRequest{
			EnrollmentID:       enrollID,
			AdminID:            testOwnerID,
			SessionID:          sessionB,
			ExpectedGeneration: 1,
			ProofBinding:       binding,
			Now:                now,
		}); !errors.Is(err, ErrEnrollmentContextMismatch) {
			t.Fatalf("expected ErrEnrollmentContextMismatch cancelling from different session, got %v", err)
		}

		// Idle-expired initiating session must be rejected on both confirm and cancel.
		expiredIdle := now.Add(domain.AdministratorIdleTimeout)
		repo.clock = func() time.Time { return expiredIdle }
		defer func() { repo.clock = time.Now }()
		if _, err := repo.ConfirmReplacementEnrollment(ctx, ConfirmReplacementRequest{
			EnrollmentID:       enrollID,
			AdminID:            testOwnerID,
			SessionID:          sessionA,
			ExpectedGeneration: 1,
			ProofBinding:       binding,
			ActivationStep:     step,
			RecoveryCodes:      gen2Codes.Records,
			Now:                expiredIdle,
		}); !errors.Is(err, domain.ErrSessionExpired) {
			t.Fatalf("expected ErrSessionExpired for idle-expired confirm, got %v", err)
		}
		if _, err := repo.CancelReplacementEnrollment(ctx, CancelReplacementRequest{
			EnrollmentID:       enrollID,
			AdminID:            testOwnerID,
			SessionID:          sessionA,
			ExpectedGeneration: 1,
			ProofBinding:       binding,
			Now:                expiredIdle,
		}); !errors.Is(err, domain.ErrSessionExpired) {
			t.Fatalf("expected ErrSessionExpired for idle-expired cancel, got %v", err)
		}

		// Revoke initiating session A: both confirm and cancel must fail with ErrSessionRevoked.
		if err := db.WithinTx(ctx, func(tx pgx.Tx) error {
			_, err := tx.Exec(ctx, `UPDATE sessions SET revoked_at = $2, revocation_reason = 'logout' WHERE session_id = $1`, string(sessionA), now)
			return err
		}); err != nil {
			t.Fatal(err)
		}
		if _, err := repo.ConfirmReplacementEnrollment(ctx, ConfirmReplacementRequest{
			EnrollmentID:       enrollID,
			AdminID:            testOwnerID,
			SessionID:          sessionA,
			ExpectedGeneration: 1,
			ProofBinding:       binding,
			ActivationStep:     step,
			RecoveryCodes:      gen2Codes.Records,
			Now:                now,
		}); !errors.Is(err, domain.ErrSessionRevoked) {
			t.Fatalf("expected ErrSessionRevoked after session logout on confirm, got %v", err)
		}
		if _, err := repo.CancelReplacementEnrollment(ctx, CancelReplacementRequest{
			EnrollmentID:       enrollID,
			AdminID:            testOwnerID,
			SessionID:          sessionA,
			ExpectedGeneration: 1,
			ProofBinding:       binding,
			Now:                now,
		}); !errors.Is(err, domain.ErrSessionRevoked) {
			t.Fatalf("expected ErrSessionRevoked after session logout on cancel, got %v", err)
		}

		// Active authenticator and 9 remaining codes must be completely intact.
		after, err := repo.GetOwnerFactorState(ctx, now)
		if err != nil {
			t.Fatal(err)
		}
		if after.Admin.ActiveGeneration != 1 || after.RemainingRecoveryCodes() != 9 || !bytes.Equal(after.Active.EncryptedSeed, oldSeed) {
			t.Fatalf("active state altered after rejected confirm/cancel: gen=%d rem=%d", after.Admin.ActiveGeneration, after.RemainingRecoveryCodes())
		}
		if after.PendingReplacement == nil || after.PendingReplacement.State != domain.EnrollmentPending {
			t.Fatalf("pending enrollment unexpectedly altered: %+v", after.PendingReplacement)
		}
	})

	t.Run("original valid session confirms after initial authorization expired and cleaned up", func(t *testing.T) {
		ctx, db, repo := factorFixture(t)
		now := time.Now().UTC().Truncate(time.Microsecond)
		activateSyntheticOwner(t, ctx, repo, now)

		// Session issued 4m50s ago; proof expires in ~10s, enrollment gets its own 5m window.
		pastIssued := now.Add(-4*time.Minute - 50*time.Second)
		sessionID := domain.SessionID(syntheticUUID(t))
		proofDigest := syntheticDigest("h1-decoupled-proof")
		if err := db.WithinTx(ctx, func(tx pgx.Tx) error {
			return insertAdminSessionTx(t, ctx, tx, sessionID, testOwnerID, pastIssued, "h1-decoupled-sess")
		}); err != nil {
			t.Fatal(err)
		}
		if _, err := repo.IssueReplacementProof(ctx, IssueReplacementProofRequest{
			ProofDigest: proofDigest,
			AdminID:     testOwnerID,
			SessionID:   sessionID,
			Generation:  1,
			IssuedAt:    pastIssued,
		}); err != nil {
			t.Fatal(err)
		}
		enrollID := domain.EnrollmentID(syntheticUUID(t))
		binding := syntheticDigest("h1-decoupled-bind")
		pending, err := repo.BeginReplacementEnrollment(ctx, BeginReplacementEnrollmentRequest{
			ID:                   enrollID,
			AdminID:              testOwnerID,
			SessionID:            sessionID,
			ExpectedGeneration:   1,
			ProofDigest:          proofDigest,
			PendingEncryptedSeed: []byte("h1-decoupled-seed"),
			ProofBinding:         binding,
			CreatedAt:            now,
			ExpiresAt:            now.Add(domain.EnrollmentWindow),
		})
		if err != nil {
			t.Fatal(err)
		}

		// Simulate the original authorization having expired and been purged while
		// the enrollment's own 5-minute window is still open (trigger disabled only for seeding).
		if err := db.WithinTx(ctx, func(tx pgx.Tx) error {
			if _, err := tx.Exec(ctx, `ALTER TABLE replacement_authorizations DISABLE TRIGGER validate_replacement_proof`); err != nil {
				return err
			}
			if _, err := tx.Exec(ctx, `DELETE FROM replacement_authorizations WHERE proof_digest = $1`, proofDigest); err != nil {
				return err
			}
			_, err := tx.Exec(ctx, `ALTER TABLE replacement_authorizations ENABLE TRIGGER validate_replacement_proof`)
			return err
		}); err != nil {
			t.Fatal(err)
		}
		confirmAt := pending.ExpiresAt.Add(-time.Second)
		step, _ := domain.TOTPStep(confirmAt)
		gen2Codes := generateSyntheticCodes(t, ctx, testOwnerID, 2)
		repo.clock = func() time.Time { return confirmAt }
		res, err := repo.ConfirmReplacementEnrollment(ctx, ConfirmReplacementRequest{
			EnrollmentID:       enrollID,
			AdminID:            testOwnerID,
			SessionID:          sessionID,
			ExpectedGeneration: 1,
			ProofBinding:       binding,
			ActivationStep:     step,
			RecoveryCodes:      gen2Codes.Records,
			Now:                confirmAt,
		})
		if err != nil {
			t.Fatalf("expected original valid session to confirm after proof cleanup, got %v", err)
		}
		if res.State.Admin.ActiveGeneration != 2 || res.State.RemainingRecoveryCodes() != 10 {
			t.Fatalf("unexpected rotated state: gen=%d rem=%d", res.State.Admin.ActiveGeneration, res.State.RemainingRecoveryCodes())
		}
	})

	t.Run("deterministic revocation commits before confirmation", func(t *testing.T) {
		ctx, db, repo := factorFixture(t)
		now := time.Now().UTC().Truncate(time.Microsecond)
		_, _, gen1Codes := activateSyntheticOwner(t, ctx, repo, now)
		sessionID := domain.SessionID(syntheticUUID(t))
		if _, err := repo.ConsumeRecoveryCodeWithTx(ctx, ConsumeRecoveryCodeRequest{
			AdminID:            testOwnerID,
			ExpectedGeneration: 1,
			SetID:              gen1Codes.SetID,
			Slot:               1,
			Now:                now,
		}, func(ctx context.Context, tx pgx.Tx, res RecoveryConsumeResult) error {
			return insertAdminSessionTx(t, ctx, tx, sessionID, testOwnerID, now, "h1-case-a-sess")
		}); err != nil {
			t.Fatal(err)
		}
		proofDigest := syntheticDigest("h1-case-a-proof")
		if _, err := repo.IssueReplacementProof(ctx, IssueReplacementProofRequest{
			ProofDigest: proofDigest,
			AdminID:     testOwnerID,
			SessionID:   sessionID,
			Generation:  1,
			IssuedAt:    now,
		}); err != nil {
			t.Fatal(err)
		}
		enrollID := domain.EnrollmentID(syntheticUUID(t))
		binding := syntheticDigest("h1-case-a-bind")
		if _, err := repo.BeginReplacementEnrollment(ctx, BeginReplacementEnrollmentRequest{
			ID:                   enrollID,
			AdminID:              testOwnerID,
			SessionID:            sessionID,
			ExpectedGeneration:   1,
			ProofDigest:          proofDigest,
			PendingEncryptedSeed: []byte("h1-case-a-seed"),
			ProofBinding:         binding,
			CreatedAt:            now,
			ExpiresAt:            now.Add(domain.EnrollmentWindow),
		}); err != nil {
			t.Fatal(err)
		}

		// Hold the session row lock inside an uncommitted revocation tx.
		revokeTx, revokePID := beginWithPID(t, ctx, db)
		defer func() { _ = revokeTx.Rollback(ctx) }()
		if _, err := revokeTx.Exec(ctx, `UPDATE sessions SET revoked_at = $2, revocation_reason = 'logout' WHERE session_id = $1`, string(sessionID), now); err != nil {
			t.Fatal(err)
		}
		step, _ := domain.TOTPStep(now)
		gen2Codes := generateSyntheticCodes(t, ctx, testOwnerID, 2)
		confirmCh := make(chan error, 1)
		go func() {
			_, err := repo.ConfirmReplacementEnrollment(ctx, ConfirmReplacementRequest{
				EnrollmentID:       enrollID,
				AdminID:            testOwnerID,
				SessionID:          sessionID,
				ExpectedGeneration: 1,
				ProofBinding:       binding,
				ActivationStep:     step,
				RecoveryCodes:      gen2Codes.Records,
				Now:                now,
			})
			confirmCh <- err
		}()
		waitBlockedBy(t, ctx, db, revokePID, "transactionid", 1)
		if err := revokeTx.Commit(ctx); err != nil {
			t.Fatal(err)
		}
		if err := <-confirmCh; !errors.Is(err, domain.ErrSessionRevoked) {
			t.Fatalf("expected ErrSessionRevoked when revocation commits first, got %v", err)
		}
		st, err := repo.GetActiveGenerationStatus(ctx)
		if err != nil || st.Generation != 1 || st.RemainingCodes != 9 || !st.HasPendingReplacement {
			t.Fatalf("expected gen=1 rem=9 pending=true after revocation won, got %+v err=%v", st, err)
		}
	})

	t.Run("deterministic confirmation commits before revocation", func(t *testing.T) {
		ctx, db, repo := factorFixture(t)
		peerPool := openPeerPool(t, ctx, db)
		now := time.Now().UTC().Truncate(time.Microsecond)
		_, _, gen1Codes := activateSyntheticOwner(t, ctx, repo, now)
		sessionID := domain.SessionID(syntheticUUID(t))
		if _, err := repo.ConsumeRecoveryCodeWithTx(ctx, ConsumeRecoveryCodeRequest{
			AdminID:            testOwnerID,
			ExpectedGeneration: 1,
			SetID:              gen1Codes.SetID,
			Slot:               1,
			Now:                now,
		}, func(ctx context.Context, tx pgx.Tx, res RecoveryConsumeResult) error {
			return insertAdminSessionTx(t, ctx, tx, sessionID, testOwnerID, now, "h1-case-b-sess")
		}); err != nil {
			t.Fatal(err)
		}
		proofDigest := syntheticDigest("h1-case-b-proof")
		if _, err := repo.IssueReplacementProof(ctx, IssueReplacementProofRequest{
			ProofDigest: proofDigest,
			AdminID:     testOwnerID,
			SessionID:   sessionID,
			Generation:  1,
			IssuedAt:    now,
		}); err != nil {
			t.Fatal(err)
		}
		enrollID := domain.EnrollmentID(syntheticUUID(t))
		binding := syntheticDigest("h1-case-b-bind")
		if _, err := repo.BeginReplacementEnrollment(ctx, BeginReplacementEnrollmentRequest{
			ID:                   enrollID,
			AdminID:              testOwnerID,
			SessionID:            sessionID,
			ExpectedGeneration:   1,
			ProofDigest:          proofDigest,
			PendingEncryptedSeed: []byte("h1-case-b-seed"),
			ProofBinding:         binding,
			CreatedAt:            now,
			ExpiresAt:            now.Add(domain.EnrollmentWindow),
		}); err != nil {
			t.Fatal(err)
		}

		// Gate confirmation AFTER it has acquired FOR UPDATE on sessions so the
		// concurrent revocation deterministically blocks behind confirmation.
		if err := db.WithinTx(ctx, func(tx pgx.Tx) error {
			_, err := tx.Exec(ctx, `CREATE FUNCTION test_confirm_gate() RETURNS trigger
				LANGUAGE plpgsql AS $$
				BEGIN
					PERFORM pg_advisory_xact_lock(hashtextextended(current_schema() || '|test|confirm-gate', 0));
					RETURN NEW;
				END;
				$$;
				CREATE TRIGGER aaa_test_confirm_gate
					BEFORE INSERT ON recovery_codes
					FOR EACH ROW EXECUTE FUNCTION test_confirm_gate();`)
			return err
		}); err != nil {
			t.Fatal(err)
		}
		t.Cleanup(func() {
			_, _ = db.Pool.Exec(context.Background(), `DROP TRIGGER IF EXISTS aaa_test_confirm_gate ON recovery_codes;
				DROP FUNCTION IF EXISTS test_confirm_gate();`)
		})

		gateTx, gatePID := beginWithPID(t, ctx, db)
		defer func() { _ = gateTx.Rollback(ctx) }()
		if _, err := gateTx.Exec(ctx, `SELECT pg_advisory_xact_lock(hashtextextended(current_schema() || '|test|confirm-gate', 0))`); err != nil {
			t.Fatal(err)
		}
		step, _ := domain.TOTPStep(now)
		gen2Codes := generateSyntheticCodes(t, ctx, testOwnerID, 2)
		confirmCh := make(chan error, 1)
		go func() {
			_, err := repo.ConfirmReplacementEnrollment(ctx, ConfirmReplacementRequest{
				EnrollmentID:       enrollID,
				AdminID:            testOwnerID,
				SessionID:          sessionID,
				ExpectedGeneration: 1,
				ProofBinding:       binding,
				ActivationStep:     step,
				RecoveryCodes:      gen2Codes.Records,
				Now:                now,
			})
			confirmCh <- err
		}()
		waitBlockedBy(t, ctx, db, gatePID, "advisory", 1)
		var confirmPID int32
		if err := db.Pool.QueryRow(ctx, `SELECT DISTINCT pid FROM pg_locks
			WHERE locktype = 'advisory' AND NOT granted AND $1 = ANY(pg_blocking_pids(pid))`, gatePID).Scan(&confirmPID); err != nil {
			t.Fatal(err)
		}

		revokeCh := make(chan error, 1)
		go func() {
			_, err := peerPool.Exec(ctx, `UPDATE sessions SET revoked_at = $2, revocation_reason = 'logout' WHERE session_id = $1`, string(sessionID), now)
			revokeCh <- err
		}()
		waitBlockedBy(t, ctx, db, confirmPID, "transactionid", 1)
		if err := gateTx.Commit(ctx); err != nil {
			t.Fatal(err)
		}
		if err := <-confirmCh; err != nil {
			t.Fatalf("expected confirmation committing first to succeed, got %v", err)
		}
		if err := <-revokeCh; err != nil {
			t.Fatalf("expected trailing revocation to succeed, got %v", err)
		}
		st, err := repo.GetActiveGenerationStatus(ctx)
		if err != nil || st.Generation != 2 || st.RemainingCodes != 10 || st.HasPendingReplacement {
			t.Fatalf("expected gen=2 rem=10 pending=false after confirmation won, got %+v err=%v", st, err)
		}
		var revoked bool
		if err := db.Pool.QueryRow(ctx, `SELECT revoked_at IS NOT NULL FROM sessions WHERE session_id = $1`, string(sessionID)).Scan(&revoked); err != nil || !revoked {
			t.Fatalf("expected session revoked afterward, got %v err=%v", revoked, err)
		}
	})
}

// H2 behavioral regression: IssueReplacementProof and enrollments handle
// sub-microsecond nanoseconds (e.g. .123456789Z) and non-UTC offsets cleanly
// without breaking legitimate sessions or extending expiry windows.
func TestFactorRepoH2SubMicrosecondSessionIssuedAt(t *testing.T) {
	ctx, db, repo := factorFixture(t)
	nowBase := time.Now().UTC().Truncate(time.Microsecond)
	activateSyntheticOwner(t, ctx, repo, nowBase)

	lima, err := time.LoadLocation("America/Lima")
	if err != nil {
		t.Fatal(err)
	}
	// Replicate a live Go clock instant with non-zero sub-microsecond nanoseconds.
	sessionIssuedAt := nowBase.Add(789 * time.Nanosecond).In(lima)
	sessionID := domain.SessionID(syntheticUUID(t))
	if err := db.WithinTx(ctx, func(tx pgx.Tx) error {
		return insertAdminSessionTx(t, ctx, tx, sessionID, testOwnerID, sessionIssuedAt, "h2-subus-sess")
	}); err != nil {
		t.Fatal(err)
	}

	var storedIssuedAt time.Time
	if err := db.Pool.QueryRow(ctx, `SELECT issued_at FROM sessions WHERE session_id = $1`, string(sessionID)).Scan(&storedIssuedAt); err != nil {
		t.Fatal(err)
	}
	if !storedIssuedAt.Equal(sessionIssuedAt.UTC().Truncate(time.Microsecond)) {
		t.Fatalf("unexpected PostgreSQL timestamptz truncation: got %v, want %v", storedIssuedAt, sessionIssuedAt.UTC().Truncate(time.Microsecond))
	}

	// Issuing a proof with the exact Go instant that created the session must succeed
	// without extending the five-minute expiry beyond sessionIssuedAt + 5m.
	proof, err := repo.IssueReplacementProof(ctx, IssueReplacementProofRequest{
		ProofDigest: syntheticDigest("h2-subus-proof"),
		AdminID:     testOwnerID,
		SessionID:   sessionID,
		Generation:  1,
		IssuedAt:    sessionIssuedAt,
	})
	if err != nil {
		t.Fatalf("legitimate session with sub-microsecond issued_at rejected: %v", err)
	}
	if proof.ExpiresAt.After(sessionIssuedAt.Add(domain.EnrollmentWindow)) {
		t.Fatalf("normalization extended proof expiry: got %v > %v", proof.ExpiresAt, sessionIssuedAt.Add(domain.EnrollmentWindow))
	}

	// An issued_at differing by a real microsecond must still be rejected.
	otherSession := domain.SessionID(syntheticUUID(t))
	if err := db.WithinTx(ctx, func(tx pgx.Tx) error {
		return insertAdminSessionTx(t, ctx, tx, otherSession, testOwnerID, nowBase, "h2-other-sess")
	}); err != nil {
		t.Fatal(err)
	}
	if _, err := repo.IssueReplacementProof(ctx, IssueReplacementProofRequest{
		ProofDigest: syntheticDigest("h2-wrong-us-proof"),
		AdminID:     testOwnerID,
		SessionID:   otherSession,
		Generation:  1,
		IssuedAt:    nowBase.Add(time.Microsecond),
	}); !errors.Is(err, ErrReplacementProofInvalid) {
		t.Fatalf("expected ErrReplacementProofInvalid for 1us mismatch, got %v", err)
	}

	// Exact fixed timestamp regression matching Codex's example: 2026-12-21T10:00:00.123456789Z.
	fixed := time.Date(2026, 12, 21, 10, 0, 0, 123456789, time.UTC)
	fixedUS := time.Date(2026, 12, 21, 10, 0, 0, 123456000, time.UTC)
	if !toPGTime(fixed).Equal(fixedUS) {
		t.Fatalf("toPGTime(%v) = %v, want %v", fixed, toPGTime(fixed), fixedUS)
	}
	// Enrollment created 1s after session start with sub-microsecond instant must
	// never extend expiry, and confirms before CreatedAt fail with ErrInvalidEnrollment
	// while the session itself is already valid.
	enrCreatedAt := sessionIssuedAt.Add(time.Second)
	enr, err := repo.BeginReplacementEnrollment(ctx, BeginReplacementEnrollmentRequest{
		ID:                   domain.EnrollmentID(syntheticUUID(t)),
		AdminID:              testOwnerID,
		SessionID:            sessionID,
		ExpectedGeneration:   1,
		ProofDigest:          syntheticDigest("h2-subus-proof"),
		PendingEncryptedSeed: []byte("h2-subus-seed"),
		ProofBinding:         syntheticDigest("h2-subus-bind"),
		CreatedAt:            enrCreatedAt,
		ExpiresAt:            enrCreatedAt.Add(domain.EnrollmentWindow),
	})
	if err != nil {
		t.Fatalf("BeginReplacementEnrollment with sub-microsecond CreatedAt failed: %v", err)
	}
	if enr.ExpiresAt.After(enrCreatedAt.Add(domain.EnrollmentWindow)) {
		t.Fatalf("enrollment expiry extended beyond raw CreatedAt + 5m: %v > %v", enr.ExpiresAt, enrCreatedAt.Add(domain.EnrollmentWindow))
	}
	// Confirm before stored CreatedAt (by 1ns) must fail; confirm at ExpiresAt - 1ns succeeds.
	step, _ := domain.TOTPStep(enr.CreatedAt)
	gen2Codes := generateSyntheticCodes(t, ctx, testOwnerID, 2)
	repo.clock = func() time.Time { return enr.CreatedAt.Add(-time.Nanosecond) }
	if _, err := repo.ConfirmReplacementEnrollment(ctx, ConfirmReplacementRequest{
		EnrollmentID:       enr.ID,
		AdminID:            testOwnerID,
		SessionID:          sessionID,
		ExpectedGeneration: 1,
		ProofBinding:       syntheticDigest("h2-subus-bind"),
		ActivationStep:     step,
		RecoveryCodes:      gen2Codes.Records,
		Now:                enr.CreatedAt.Add(-time.Nanosecond),
	}); !errors.Is(err, domain.ErrInvalidEnrollment) {
		t.Fatalf("expected ErrInvalidEnrollment before created_at, got %v", err)
	}
	confirmAt := enr.ExpiresAt.Add(-time.Nanosecond)
	stepEnd, _ := domain.TOTPStep(confirmAt)
	repo.clock = func() time.Time { return confirmAt }
	if _, err := repo.ConfirmReplacementEnrollment(ctx, ConfirmReplacementRequest{
		EnrollmentID:       enr.ID,
		AdminID:            testOwnerID,
		SessionID:          sessionID,
		ExpectedGeneration: 1,
		ProofBinding:       syntheticDigest("h2-subus-bind"),
		ActivationStep:     stepEnd,
		RecoveryCodes:      gen2Codes.Records,
		Now:                confirmAt,
	}); err != nil {
		t.Fatalf("expected confirmation at expires_at - 1ns to succeed, got %v", err)
	}
}

// H3 regressions: recover from SQLSTATE 23514 via savepoint before reclassifying
// trigger errors on replacement_authorizations so expired, used, invalid, and
// real infrastructure errors remain cleanly separated without aborted tx (25P02).
func TestFactorRepoH3ProofTriggerErrorClassification(t *testing.T) {
	t.Run("proof expires between validation and update", func(t *testing.T) {
		ctx, db, repo := factorFixture(t)
		now := time.Now().UTC().Truncate(time.Microsecond)
		activateSyntheticOwner(t, ctx, repo, now)

		sessionID := domain.SessionID(syntheticUUID(t))
		pastIssued := now.Add(-5*time.Minute + 250*time.Millisecond)
		nearExpiry := pastIssued.Add(domain.EnrollmentWindow)
		proofDigest := syntheticDigest("h3-race-expiry-proof")

		if err := db.WithinTx(ctx, func(tx pgx.Tx) error {
			if err := insertAdminSessionTx(t, ctx, tx, sessionID, testOwnerID, pastIssued, "h3-sess"); err != nil {
				return err
			}
			if _, err := tx.Exec(ctx, `INSERT INTO replacement_authorizations
				(proof_digest, admin_id, session_id, generation, issued_at, expires_at)
				VALUES ($1, $2, $3, 1, $4, $5)`,
				proofDigest, string(testOwnerID), string(sessionID), pastIssued, nearExpiry); err != nil {
				return err
			}
			if _, err := tx.Exec(ctx, `CREATE FUNCTION test_wait_past_proof_expiry() RETURNS trigger
				LANGUAGE plpgsql AS $$
				BEGIN
					WHILE clock_timestamp() < NEW.expires_at LOOP
						PERFORM pg_sleep(0.01);
					END LOOP;
					RETURN NEW;
				END;
				$$;
				CREATE TRIGGER aaa_test_wait_past_proof_expiry
					BEFORE UPDATE ON replacement_authorizations
					FOR EACH ROW EXECUTE FUNCTION test_wait_past_proof_expiry();`); err != nil {
				return err
			}
			return nil
		}); err != nil {
			t.Fatal(err)
		}
		t.Cleanup(func() {
			_, _ = db.Pool.Exec(context.Background(), `DROP TRIGGER IF EXISTS aaa_test_wait_past_proof_expiry ON replacement_authorizations;
				DROP FUNCTION IF EXISTS test_wait_past_proof_expiry();`)
		})

		_, err := repo.BeginReplacementEnrollment(ctx, BeginReplacementEnrollmentRequest{
			ID:                   domain.EnrollmentID(syntheticUUID(t)),
			AdminID:              testOwnerID,
			SessionID:            sessionID,
			ExpectedGeneration:   1,
			ProofDigest:          proofDigest,
			PendingEncryptedSeed: []byte("h3-seed"),
			ProofBinding:         syntheticDigest("h3-bind"),
			CreatedAt:            now,
			ExpiresAt:            now.Add(domain.EnrollmentWindow),
		})
		if !errors.Is(err, ErrReplacementProofExpired) {
			t.Fatalf("expected ErrReplacementProofExpired when trigger expires proof during update, got %v", err)
		}
		if enrollments := countTable(t, ctx, db, `SELECT count(*) FROM enrollments WHERE purpose = 'replacement'`); enrollments != 0 {
			t.Fatalf("expected 0 partial replacement enrollments, got %d", enrollments)
		}
		status, err := repo.GetActiveGenerationStatus(ctx)
		if err != nil || status.Generation != 1 || status.RemainingCodes != 10 || status.HasPendingReplacement {
			t.Fatalf("active factor altered after aborted replacement start: %+v err=%v", status, err)
		}
	})

	t.Run("non-expiry 23514 trigger failure classifies as invalid", func(t *testing.T) {
		ctx, db, repo := factorFixture(t)
		now := time.Now().UTC().Truncate(time.Microsecond)
		activateSyntheticOwner(t, ctx, repo, now)

		sessionID := domain.SessionID(syntheticUUID(t))
		proofDigest := syntheticDigest("h3-non-expiry-proof")
		if err := db.WithinTx(ctx, func(tx pgx.Tx) error {
			return insertAdminSessionTx(t, ctx, tx, sessionID, testOwnerID, now, "h3-non-exp-sess")
		}); err != nil {
			t.Fatal(err)
		}
		if _, err := repo.IssueReplacementProof(ctx, IssueReplacementProofRequest{
			ProofDigest: proofDigest,
			AdminID:     testOwnerID,
			SessionID:   sessionID,
			Generation:  1,
			IssuedAt:    now,
		}); err != nil {
			t.Fatal(err)
		}
		if err := db.WithinTx(ctx, func(tx pgx.Tx) error {
			_, err := tx.Exec(ctx, `CREATE FUNCTION test_reject_proof_update() RETURNS trigger
				LANGUAGE plpgsql AS $$
				BEGIN
					RAISE EXCEPTION 'simulated invalid proof transition' USING ERRCODE = '23514';
				END;
				$$;
				CREATE TRIGGER aaa_test_reject_proof_update
					BEFORE UPDATE ON replacement_authorizations
					FOR EACH ROW EXECUTE FUNCTION test_reject_proof_update();`)
			return err
		}); err != nil {
			t.Fatal(err)
		}
		t.Cleanup(func() {
			_, _ = db.Pool.Exec(context.Background(), `DROP TRIGGER IF EXISTS aaa_test_reject_proof_update ON replacement_authorizations;
				DROP FUNCTION IF EXISTS test_reject_proof_update();`)
		})

		_, err := repo.BeginReplacementEnrollment(ctx, BeginReplacementEnrollmentRequest{
			ID:                   domain.EnrollmentID(syntheticUUID(t)),
			AdminID:              testOwnerID,
			SessionID:            sessionID,
			ExpectedGeneration:   1,
			ProofDigest:          proofDigest,
			PendingEncryptedSeed: []byte("h3-non-exp-seed"),
			ProofBinding:         syntheticDigest("h3-non-exp-bind"),
			CreatedAt:            now,
			ExpiresAt:            now.Add(domain.EnrollmentWindow),
		})
		if !errors.Is(err, ErrReplacementProofInvalid) {
			t.Fatalf("expected ErrReplacementProofInvalid for non-expiry 23514, got %v", err)
		}
		if enrollments := countTable(t, ctx, db, `SELECT count(*) FROM enrollments WHERE purpose = 'replacement'`); enrollments != 0 {
			t.Fatalf("expected 0 partial replacement enrollments, got %d", enrollments)
		}
		status, err := repo.GetActiveGenerationStatus(ctx)
		if err != nil || status.Generation != 1 || status.RemainingCodes != 10 || status.HasPendingReplacement {
			t.Fatalf("active factor altered after rejected replacement start: %+v err=%v", status, err)
		}
	})
}
