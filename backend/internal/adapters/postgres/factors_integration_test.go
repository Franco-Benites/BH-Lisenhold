//go:build integration

package postgres

import (
	"bytes"
	"context"
	"crypto/rand"
	"crypto/sha256"
	"errors"
	"fmt"
	"os"
	"sync"
	"testing"
	"time"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"

	"github.com/Franco-Benites/BH-Lisenhold/backend/internal/adapters/security"
	"github.com/Franco-Benites/BH-Lisenhold/backend/internal/identity/domain"
)

const (
	testOwnerID      domain.AdministratorID = "00000000-0000-4000-8000-000000000010"
	testOtherAdminID domain.AdministratorID = "00000000-0000-4000-8000-000000000099"
	testOwnerEmail                          = "synthetic-owner@example.invalid"
	testVerifier                            = "$argon2id$v=19$m=19456,t=2,p=1$c3ludGhldGljc2FsdA$c3ludGhldGljZGlnZXN0MTIzNDU2Nzg5MDEy"
)

func factorFixture(t *testing.T) (context.Context, *IdentityTestDB, *FactorRepository) {
	t.Helper()
	ctx, cancel := context.WithTimeout(context.Background(), 30*time.Second)
	t.Cleanup(cancel)
	db := openIdentityFixture(t, ctx)
	repo, err := NewFactorRepository(db.Pool)
	if err != nil {
		t.Fatal(err)
	}
	return ctx, db, repo
}

// openPeerPool creates a second independent connection pool targeting the same
// isolated test schema so concurrency tests span distinct repository instances.
func openPeerPool(t *testing.T, ctx context.Context, db *IdentityTestDB) *pgxpool.Pool {
	t.Helper()
	cfg, err := pgxpool.ParseConfig(os.Getenv("TEST_DATABASE_URL"))
	if err != nil {
		t.Fatal(err)
	}
	cfg.ConnConfig.RuntimeParams = map[string]string{"search_path": db.schema}
	pool, err := pgxpool.NewWithConfig(ctx, cfg)
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(pool.Close)
	return pool
}

func syntheticUUID(t *testing.T) string {
	t.Helper()
	var buf [16]byte
	if _, err := rand.Read(buf[:]); err != nil {
		t.Fatal(err)
	}
	buf[6] = (buf[6] & 0x0f) | 0x40
	buf[8] = (buf[8] & 0x3f) | 0x80
	return fmt.Sprintf("%08x-%04x-%04x-%04x-%012x", buf[0:4], buf[4:6], buf[6:8], buf[8:10], buf[10:16])
}

func syntheticDigest(label string) []byte {
	sum := sha256.Sum256([]byte("bh-lisenhold-t037:" + label))
	return sum[:]
}

func generateSyntheticCodes(t *testing.T, ctx context.Context, adminID domain.AdministratorID, generation int64) security.RecoveryIssuance {
	t.Helper()
	gen := security.NewDefaultRecoveryCodeGenerator()
	issuance, err := gen.GenerateSet(ctx, adminID, generation)
	if err != nil {
		t.Fatal(err)
	}
	return issuance
}

func activateSyntheticOwner(t *testing.T, ctx context.Context, repo *FactorRepository, now time.Time) (domain.OwnerFactorState, domain.Enrollment, security.RecoveryIssuance) {
	t.Helper()
	enrollmentID := domain.EnrollmentID(syntheticUUID(t))
	binding := syntheticDigest("initial-proof-" + string(enrollmentID))
	seed := []byte("encrypted-initial-seed-v1")
	pending, err := repo.BeginInitialEnrollment(ctx, BeginInitialEnrollmentRequest{
		ID:                   enrollmentID,
		Subject:              testOwnerID,
		PendingEncryptedSeed: seed,
		ProofBinding:         binding,
		CreatedAt:            now,
		ExpiresAt:            now.Add(domain.EnrollmentWindow),
	})
	if err != nil {
		t.Fatal(err)
	}
	step, err := domain.TOTPStep(now)
	if err != nil {
		t.Fatal(err)
	}
	issuance := generateSyntheticCodes(t, ctx, testOwnerID, 1)
	state, consumed, err := repo.ActivateInitialOwner(ctx, ActivateInitialOwnerRequest{
		EnrollmentID:     pending.ID,
		Subject:          testOwnerID,
		ProofBinding:     binding,
		Email:            testOwnerEmail,
		PasswordVerifier: testVerifier,
		ActivationStep:   step,
		RecoveryCodes:    issuance.Records,
		Now:              now,
	})
	if err != nil {
		t.Fatal(err)
	}
	return state, consumed, issuance
}

func insertAdminSessionTx(t *testing.T, ctx context.Context, tx pgx.Tx, sessionID domain.SessionID, adminID domain.AdministratorID, issuedAt time.Time, label string) error {
	t.Helper()
	_, err := tx.Exec(ctx, `INSERT INTO sessions
		(session_id, token_digest, csrf_binding, role, admin_id, issued_at, last_action_at)
		VALUES ($1, $2, $3, 'admin', $4, $5, $5)`,
		string(sessionID), syntheticDigest("tok-"+label), syntheticDigest("csrf-"+label), string(adminID), issuedAt)
	return err
}

func countTable(t *testing.T, ctx context.Context, db *IdentityTestDB, query string, args ...any) int {
	t.Helper()
	var n int
	if err := db.Pool.QueryRow(ctx, query, args...).Scan(&n); err != nil {
		t.Fatal(err)
	}
	return n
}

func TestFactorRepoInitialActivationAndDuplicateRejection(t *testing.T) {
	ctx, db, repo := factorFixture(t)
	now := time.Now().UTC().Truncate(time.Microsecond)

	if _, err := repo.GetOwner(ctx); !errors.Is(err, ErrOwnerNotFound) {
		t.Fatalf("expected ErrOwnerNotFound before setup, got %v", err)
	}
	if _, err := repo.GetActiveGenerationStatus(ctx); !errors.Is(err, ErrOwnerNotFound) {
		t.Fatalf("expected ErrOwnerNotFound for status before setup, got %v", err)
	}

	enrollmentID := domain.EnrollmentID(syntheticUUID(t))
	binding := syntheticDigest("init-binding")
	seed := []byte("sealed-seed-gen-1")

	pending, err := repo.BeginInitialEnrollment(ctx, BeginInitialEnrollmentRequest{
		ID:                   enrollmentID,
		Subject:              testOwnerID,
		PendingEncryptedSeed: seed,
		ProofBinding:         binding,
		CreatedAt:            now,
		ExpiresAt:            now.Add(domain.EnrollmentWindow),
	})
	if err != nil {
		t.Fatal(err)
	}
	if pending.Purpose != domain.EnrollmentInitial || pending.ExpectedGeneration != 0 || pending.State != domain.EnrollmentPending {
		t.Fatalf("unexpected pending enrollment: %+v", pending)
	}

	// Second initial enrollment while one is pending must be rejected.
	if _, err := repo.BeginInitialEnrollment(ctx, BeginInitialEnrollmentRequest{
		ID:                   domain.EnrollmentID(syntheticUUID(t)),
		Subject:              testOtherAdminID,
		PendingEncryptedSeed: []byte("other-seed"),
		ProofBinding:         syntheticDigest("other-binding"),
		CreatedAt:            now,
		ExpiresAt:            now.Add(domain.EnrollmentWindow),
	}); !errors.Is(err, domain.ErrPendingExists) {
		t.Fatalf("expected ErrPendingExists for duplicate initial enrollment, got %v", err)
	}

	step, err := domain.TOTPStep(now)
	if err != nil {
		t.Fatal(err)
	}
	issuance := generateSyntheticCodes(t, ctx, testOwnerID, 1)

	// Wrong subject or proof binding must fail without activating.
	if _, _, err := repo.ActivateInitialOwner(ctx, ActivateInitialOwnerRequest{
		EnrollmentID:     pending.ID,
		Subject:          testOtherAdminID,
		ProofBinding:     binding,
		Email:            testOwnerEmail,
		PasswordVerifier: testVerifier,
		ActivationStep:   step,
		RecoveryCodes:    issuance.Records,
		Now:              now,
	}); !errors.Is(err, ErrEnrollmentContextMismatch) {
		t.Fatalf("expected ErrEnrollmentContextMismatch for wrong subject, got %v", err)
	}
	if _, _, err := repo.ActivateInitialOwner(ctx, ActivateInitialOwnerRequest{
		EnrollmentID:     pending.ID,
		Subject:          testOwnerID,
		ProofBinding:     syntheticDigest("wrong-binding"),
		Email:            testOwnerEmail,
		PasswordVerifier: testVerifier,
		ActivationStep:   step,
		RecoveryCodes:    issuance.Records,
		Now:              now,
	}); !errors.Is(err, ErrEnrollmentContextMismatch) {
		t.Fatalf("expected ErrEnrollmentContextMismatch for wrong binding, got %v", err)
	}

	// Valid activation.
	state, consumed, err := repo.ActivateInitialOwner(ctx, ActivateInitialOwnerRequest{
		EnrollmentID:     pending.ID,
		Subject:          testOwnerID,
		ProofBinding:     binding,
		Email:            testOwnerEmail,
		PasswordVerifier: testVerifier,
		ActivationStep:   step,
		RecoveryCodes:    issuance.Records,
		Now:              now,
	})
	if err != nil {
		t.Fatal(err)
	}
	if state.Admin.ID != testOwnerID || !state.Admin.SingletonKey || state.Admin.ActiveGeneration != 1 {
		t.Fatalf("unexpected admin state: %+v", state.Admin)
	}
	if state.Active == nil || state.Active.LastAcceptedStep != step || !bytes.Equal(state.Active.EncryptedSeed, seed) {
		t.Fatalf("unexpected authenticator state: %+v", state.Active)
	}
	if len(state.RecoveryCodes) != 10 || state.RemainingRecoveryCodes() != 10 {
		t.Fatalf("expected 10 unused recovery codes, got len=%d remaining=%d", len(state.RecoveryCodes), state.RemainingRecoveryCodes())
	}
	if consumed.State != domain.EnrollmentConsumed || len(consumed.PendingEncryptedSeed) != 0 {
		t.Fatalf("expected consumed enrollment with cleared seed, got state=%s seedLen=%d", consumed.State, len(consumed.PendingEncryptedSeed))
	}

	// Initial activation must NOT create any session.
	if sessions := countTable(t, ctx, db, `SELECT count(*) FROM sessions`); sessions != 0 {
		t.Fatalf("expected 0 sessions after initial activation, got %d", sessions)
	}

	// Verify seed is NULL in PostgreSQL too.
	var seedIsNull bool
	if err := db.Pool.QueryRow(ctx, `SELECT pending_encrypted_seed IS NULL FROM enrollments WHERE enrollment_id = $1`, string(pending.ID)).Scan(&seedIsNull); err != nil || !seedIsNull {
		t.Fatalf("expected pending_encrypted_seed IS NULL, got %v err=%v", seedIsNull, err)
	}

	// Duplicate initial enrollment and activation must fail.
	if _, err := repo.BeginInitialEnrollment(ctx, BeginInitialEnrollmentRequest{
		ID:                   domain.EnrollmentID(syntheticUUID(t)),
		Subject:              testOtherAdminID,
		PendingEncryptedSeed: []byte("second-seed"),
		ProofBinding:         syntheticDigest("second-binding"),
		CreatedAt:            now,
		ExpiresAt:            now.Add(domain.EnrollmentWindow),
	}); !errors.Is(err, ErrOwnerAlreadyExists) {
		t.Fatalf("expected ErrOwnerAlreadyExists for second initial enrollment, got %v", err)
	}
	if _, _, err := repo.ActivateInitialOwner(ctx, ActivateInitialOwnerRequest{
		EnrollmentID:     pending.ID,
		Subject:          testOwnerID,
		ProofBinding:     binding,
		Email:            testOwnerEmail,
		PasswordVerifier: testVerifier,
		ActivationStep:   step,
		RecoveryCodes:    generateSyntheticCodes(t, ctx, testOwnerID, 1).Records,
		Now:              now,
	}); !errors.Is(err, ErrOwnerAlreadyExists) {
		t.Fatalf("expected ErrOwnerAlreadyExists for duplicate activation, got %v", err)
	}

	// Status exposes generation and count without secrets.
	status, err := repo.GetActiveGenerationStatus(ctx)
	if err != nil {
		t.Fatal(err)
	}
	if status.AdminID != testOwnerID || status.Generation != 1 || status.RemainingCodes != 10 || status.HasPendingReplacement {
		t.Fatalf("unexpected generation status: %+v", status)
	}
}

func TestFactorRepoInitialEnrollmentRejectedStates(t *testing.T) {
	t.Run("expired confirmation clears seed", func(t *testing.T) {
		ctx, db, repo := factorFixture(t)
		now := time.Now().UTC().Truncate(time.Microsecond)
		id := domain.EnrollmentID(syntheticUUID(t))
		binding := syntheticDigest("expired-init")
		pending, err := repo.BeginInitialEnrollment(ctx, BeginInitialEnrollmentRequest{
			ID:                   id,
			Subject:              testOwnerID,
			PendingEncryptedSeed: []byte("sealed-seed"),
			ProofBinding:         binding,
			CreatedAt:            now,
			ExpiresAt:            now.Add(domain.EnrollmentWindow),
		})
		if err != nil {
			t.Fatal(err)
		}
		atExpiry := pending.ExpiresAt
		step, _ := domain.TOTPStep(atExpiry)
		_, _, err = repo.ActivateInitialOwner(ctx, ActivateInitialOwnerRequest{
			EnrollmentID:     id,
			Subject:          testOwnerID,
			ProofBinding:     binding,
			Email:            testOwnerEmail,
			PasswordVerifier: testVerifier,
			ActivationStep:   step,
			RecoveryCodes:    generateSyntheticCodes(t, ctx, testOwnerID, 1).Records,
			Now:              atExpiry,
		})
		if !errors.Is(err, domain.ErrEnrollmentExpired) {
			t.Fatalf("expected ErrEnrollmentExpired, got %v", err)
		}
		stored, err := repo.GetEnrollment(ctx, id)
		if err != nil {
			t.Fatal(err)
		}
		if stored.State != domain.EnrollmentExpired || len(stored.PendingEncryptedSeed) != 0 {
			t.Fatalf("expected expired enrollment with cleared seed, got %s len=%d", stored.State, len(stored.PendingEncryptedSeed))
		}
		if admins := countTable(t, ctx, db, `SELECT count(*) FROM administrators`); admins != 0 {
			t.Fatalf("expected 0 administrators, got %d", admins)
		}
	})

	t.Run("cancelled confirmation rejected and seed cleared", func(t *testing.T) {
		ctx, db, repo := factorFixture(t)
		now := time.Now().UTC().Truncate(time.Microsecond)
		id := domain.EnrollmentID(syntheticUUID(t))
		binding := syntheticDigest("cancel-init")
		if _, err := repo.BeginInitialEnrollment(ctx, BeginInitialEnrollmentRequest{
			ID:                   id,
			Subject:              testOwnerID,
			PendingEncryptedSeed: []byte("sealed-seed"),
			ProofBinding:         binding,
			CreatedAt:            now,
			ExpiresAt:            now.Add(domain.EnrollmentWindow),
		}); err != nil {
			t.Fatal(err)
		}
		cancelled, err := repo.CancelEnrollment(ctx, id, testOwnerID, binding)
		if err != nil {
			t.Fatal(err)
		}
		if cancelled.State != domain.EnrollmentCancelled || len(cancelled.PendingEncryptedSeed) != 0 {
			t.Fatalf("expected cancelled enrollment with cleared seed, got %+v", cancelled)
		}
		step, _ := domain.TOTPStep(now)
		if _, _, err := repo.ActivateInitialOwner(ctx, ActivateInitialOwnerRequest{
			EnrollmentID:     id,
			Subject:          testOwnerID,
			ProofBinding:     binding,
			Email:            testOwnerEmail,
			PasswordVerifier: testVerifier,
			ActivationStep:   step,
			RecoveryCodes:    generateSyntheticCodes(t, ctx, testOwnerID, 1).Records,
			Now:              now,
		}); !errors.Is(err, ErrStaleEnrollment) {
			t.Fatalf("expected ErrStaleEnrollment for cancelled enrollment, got %v", err)
		}
		if admins := countTable(t, ctx, db, `SELECT count(*) FROM administrators`); admins != 0 {
			t.Fatalf("expected 0 administrators, got %d", admins)
		}
	})

	t.Run("confirmation before created_at rejected", func(t *testing.T) {
		ctx, db, repo := factorFixture(t)
		now := time.Now().UTC().Truncate(time.Microsecond)
		id := domain.EnrollmentID(syntheticUUID(t))
		binding := syntheticDigest("early-init")
		if _, err := repo.BeginInitialEnrollment(ctx, BeginInitialEnrollmentRequest{
			ID:                   id,
			Subject:              testOwnerID,
			PendingEncryptedSeed: []byte("sealed-seed"),
			ProofBinding:         binding,
			CreatedAt:            now,
			ExpiresAt:            now.Add(domain.EnrollmentWindow),
		}); err != nil {
			t.Fatal(err)
		}
		before := now.Add(-time.Nanosecond)
		step, _ := domain.TOTPStep(now)
		if _, _, err := repo.ActivateInitialOwner(ctx, ActivateInitialOwnerRequest{
			EnrollmentID:     id,
			Subject:          testOwnerID,
			ProofBinding:     binding,
			Email:            testOwnerEmail,
			PasswordVerifier: testVerifier,
			ActivationStep:   step,
			RecoveryCodes:    generateSyntheticCodes(t, ctx, testOwnerID, 1).Records,
			Now:              before,
		}); !errors.Is(err, domain.ErrInvalidEnrollment) {
			t.Fatalf("expected ErrInvalidEnrollment before created_at, got %v", err)
		}
		if admins := countTable(t, ctx, db, `SELECT count(*) FROM administrators`); admins != 0 {
			t.Fatalf("expected 0 administrators, got %d", admins)
		}
	})
}

func TestFactorRepoConcurrentInitialProvisioning(t *testing.T) {
	ctx, db, repo1 := factorFixture(t)
	peerPool := openPeerPool(t, ctx, db)
	repo2, err := NewFactorRepository(peerPool)
	if err != nil {
		t.Fatal(err)
	}
	now := time.Now().UTC().Truncate(time.Microsecond)

	// Race two BeginInitialEnrollment calls when no administrator row exists yet.
	start := make(chan struct{})
	beginErrs := make(chan error, 2)
	var wg sync.WaitGroup
	for i, r := range []*FactorRepository{repo1, repo2} {
		wg.Add(1)
		go func(idx int, repo *FactorRepository) {
			defer wg.Done()
			<-start
			_, err := repo.BeginInitialEnrollment(ctx, BeginInitialEnrollmentRequest{
				ID:                   domain.EnrollmentID(syntheticUUID(t)),
				Subject:              testOwnerID,
				PendingEncryptedSeed: []byte(fmt.Sprintf("seed-%d", idx)),
				ProofBinding:         syntheticDigest(fmt.Sprintf("bind-%d", idx)),
				CreatedAt:            now,
				ExpiresAt:            now.Add(domain.EnrollmentWindow),
			})
			beginErrs <- err
		}(i, r)
	}
	close(start)
	wg.Wait()
	close(beginErrs)
	var beginWins, beginDups int
	for err := range beginErrs {
		switch {
		case err == nil:
			beginWins++
		case errors.Is(err, domain.ErrPendingExists):
			beginDups++
		default:
			t.Fatalf("unexpected begin error: %v", err)
		}
	}
	if beginWins != 1 || beginDups != 1 {
		t.Fatalf("begin wins=%d dups=%d, want 1 and 1", beginWins, beginDups)
	}

	// Fetch the single winning pending enrollment and race two confirmations across two pools.
	var enrollmentIDStr string
	var binding []byte
	if err := db.Pool.QueryRow(ctx, `SELECT enrollment_id::text, proof_binding FROM enrollments WHERE state = 'pending'`).Scan(&enrollmentIDStr, &binding); err != nil {
		t.Fatal(err)
	}
	step, _ := domain.TOTPStep(now)
	codesA := generateSyntheticCodes(t, ctx, testOwnerID, 1)
	codesB := generateSyntheticCodes(t, ctx, testOwnerID, 1)

	start = make(chan struct{})
	confirmErrs := make(chan error, 2)
	for i, r := range []*FactorRepository{repo1, repo2} {
		codes := codesA.Records
		if i == 1 {
			codes = codesB.Records
		}
		wg.Add(1)
		go func(repo *FactorRepository, rc []domain.RecoveryCode) {
			defer wg.Done()
			<-start
			_, _, err := repo.ActivateInitialOwner(ctx, ActivateInitialOwnerRequest{
				EnrollmentID:     domain.EnrollmentID(enrollmentIDStr),
				Subject:          testOwnerID,
				ProofBinding:     binding,
				Email:            testOwnerEmail,
				PasswordVerifier: testVerifier,
				ActivationStep:   step,
				RecoveryCodes:    rc,
				Now:              now,
			})
			confirmErrs <- err
		}(r, codes)
	}
	close(start)
	wg.Wait()
	close(confirmErrs)
	var confirmWins, confirmDup int
	for err := range confirmErrs {
		switch {
		case err == nil:
			confirmWins++
		case errors.Is(err, ErrOwnerAlreadyExists) || errors.Is(err, ErrStaleEnrollment):
			confirmDup++
		default:
			t.Fatalf("unexpected confirm error: %v", err)
		}
	}
	if confirmWins != 1 || confirmDup != 1 {
		t.Fatalf("confirm wins=%d dup=%d, want 1 and 1", confirmWins, confirmDup)
	}
	if admins := countTable(t, ctx, db, `SELECT count(*) FROM administrators`); admins != 1 {
		t.Fatalf("administrators=%d, want 1", admins)
	}
	if codes := countTable(t, ctx, db, `SELECT count(*) FROM recovery_codes`); codes != 10 {
		t.Fatalf("recovery_codes=%d, want 10", codes)
	}
	if sessions := countTable(t, ctx, db, `SELECT count(*) FROM sessions`); sessions != 0 {
		t.Fatalf("sessions=%d, want 0", sessions)
	}
}

func TestFactorRepoTOTPStepSingleUseAndActivationReuseBlocked(t *testing.T) {
	ctx, db, repo1 := factorFixture(t)
	peerPool := openPeerPool(t, ctx, db)
	repo2, err := NewFactorRepository(peerPool)
	if err != nil {
		t.Fatal(err)
	}
	baseNow := time.Now().UTC().Truncate(time.Microsecond)
	state, _, _ := activateSyntheticOwner(t, ctx, repo1, baseNow)
	activationStep := state.Active.LastAcceptedStep

	// Reusing the activation step must fail and create no session.
	sessionCalled := false
	_, err = repo1.ConsumeTOTPStepWithTx(ctx, ConsumeTOTPStepRequest{
		AdminID:            testOwnerID,
		ExpectedGeneration: 1,
		MatchedStep:        activationStep,
		Now:                baseNow,
	}, func(ctx context.Context, tx pgx.Tx, auth domain.Authenticator) error {
		sessionCalled = true
		return insertAdminSessionTx(t, ctx, tx, domain.SessionID(syntheticUUID(t)), testOwnerID, baseNow, "reuse-act")
	})
	if !errors.Is(err, domain.ErrInvalidTOTPStep) || sessionCalled {
		t.Fatalf("expected ErrInvalidTOTPStep without session callback, got err=%v called=%v", err, sessionCalled)
	}

	// Next step succeeds concurrently for exactly one caller across two repositories.
	nextNow := baseNow.Add(30 * time.Second)
	nextStep, _ := domain.TOTPStep(nextNow)
	start := make(chan struct{})
	errs := make(chan error, 2)
	var wg sync.WaitGroup
	for i, r := range []*FactorRepository{repo1, repo2} {
		wg.Add(1)
		go func(idx int, repo *FactorRepository) {
			defer wg.Done()
			<-start
			_, err := repo.ConsumeTOTPStepWithTx(ctx, ConsumeTOTPStepRequest{
				AdminID:            testOwnerID,
				ExpectedGeneration: 1,
				MatchedStep:        nextStep,
				Now:                nextNow,
			}, func(ctx context.Context, tx pgx.Tx, auth domain.Authenticator) error {
				return insertAdminSessionTx(t, ctx, tx, domain.SessionID(syntheticUUID(t)), testOwnerID, nextNow, fmt.Sprintf("totp-race-%d", idx))
			})
			errs <- err
		}(i, r)
	}
	close(start)
	wg.Wait()
	close(errs)
	var wins, rejected int
	for err := range errs {
		switch {
		case err == nil:
			wins++
		case errors.Is(err, domain.ErrInvalidTOTPStep):
			rejected++
		default:
			t.Fatalf("unexpected TOTP race error: %v", err)
		}
	}
	if wins != 1 || rejected != 1 {
		t.Fatalf("wins=%d rejected=%d, want 1 and 1", wins, rejected)
	}
	if sessions := countTable(t, ctx, db, `SELECT count(*) FROM sessions WHERE role = 'admin'`); sessions != 1 {
		t.Fatalf("expected 1 admin session, got %d", sessions)
	}

	// Stale generation rejection creates no session.
	staleStep := nextStep + 1
	staleNow := nextNow.Add(30 * time.Second)
	_, err = repo1.ConsumeTOTPStepWithTx(ctx, ConsumeTOTPStepRequest{
		AdminID:            testOwnerID,
		ExpectedGeneration: 99,
		MatchedStep:        staleStep,
		Now:                staleNow,
	}, func(ctx context.Context, tx pgx.Tx, auth domain.Authenticator) error {
		return insertAdminSessionTx(t, ctx, tx, domain.SessionID(syntheticUUID(t)), testOwnerID, staleNow, "stale-gen")
	})
	if !errors.Is(err, domain.ErrStaleGeneration) {
		t.Fatalf("expected ErrStaleGeneration, got %v", err)
	}
	if sessions := countTable(t, ctx, db, `SELECT count(*) FROM sessions`); sessions != 1 {
		t.Fatalf("expected still 1 session, got %d", sessions)
	}
}

func TestFactorRepoRecoveryCodeSingleUseRaceAndRollback(t *testing.T) {
	ctx, db, repo1 := factorFixture(t)
	peerPool := openPeerPool(t, ctx, db)
	repo2, err := NewFactorRepository(peerPool)
	if err != nil {
		t.Fatal(err)
	}
	now := time.Now().UTC().Truncate(time.Microsecond)
	_, _, issuance := activateSyntheticOwner(t, ctx, repo1, now)

	// Session creation failure must roll back recovery code consumption.
	injected := errors.New("simulated session write failure")
	_, err = repo1.ConsumeRecoveryCodeWithTx(ctx, ConsumeRecoveryCodeRequest{
		AdminID:            testOwnerID,
		ExpectedGeneration: 1,
		SetID:              issuance.SetID,
		Slot:               1,
		Now:                now,
	}, func(ctx context.Context, tx pgx.Tx, res RecoveryConsumeResult) error {
		return injected
	})
	if !errors.Is(err, injected) {
		t.Fatalf("expected injected error, got %v", err)
	}
	status, err := repo1.GetActiveGenerationStatus(ctx)
	if err != nil || status.RemainingCodes != 10 {
		t.Fatalf("expected 10 remaining codes after rollback, got %+v err=%v", status, err)
	}

	// Race two independent pools consuming the same recovery code slot 1.
	start := make(chan struct{})
	errs := make(chan error, 2)
	var wg sync.WaitGroup
	for i, r := range []*FactorRepository{repo1, repo2} {
		wg.Add(1)
		go func(idx int, repo *FactorRepository) {
			defer wg.Done()
			<-start
			_, err := repo.ConsumeRecoveryCodeWithTx(ctx, ConsumeRecoveryCodeRequest{
				AdminID:            testOwnerID,
				ExpectedGeneration: 1,
				SetID:              issuance.SetID,
				Slot:               1,
				Now:                now,
			}, func(ctx context.Context, tx pgx.Tx, res RecoveryConsumeResult) error {
				return insertAdminSessionTx(t, ctx, tx, domain.SessionID(syntheticUUID(t)), testOwnerID, now, fmt.Sprintf("rec-race-%d", idx))
			})
			errs <- err
		}(i, r)
	}
	close(start)
	wg.Wait()
	close(errs)
	var wins, used int
	for err := range errs {
		switch {
		case err == nil:
			wins++
		case errors.Is(err, domain.ErrRecoveryCodeUsed):
			used++
		default:
			t.Fatalf("unexpected recovery race error: %v", err)
		}
	}
	if wins != 1 || used != 1 {
		t.Fatalf("wins=%d used=%d, want 1 and 1", wins, used)
	}
	if remaining := countTable(t, ctx, db, `SELECT count(*) FROM recovery_codes WHERE used_at IS NULL`); remaining != 9 {
		t.Fatalf("remaining=%d, want 9", remaining)
	}
	if sessions := countTable(t, ctx, db, `SELECT count(*) FROM sessions`); sessions != 1 {
		t.Fatalf("sessions=%d, want 1", sessions)
	}

	// Stale set ID rejected without spending any code or creating a session.
	_, err = repo1.ConsumeRecoveryCodeWithTx(ctx, ConsumeRecoveryCodeRequest{
		AdminID:            testOwnerID,
		ExpectedGeneration: 1,
		SetID:              domain.RecoverySetID(syntheticUUID(t)),
		Slot:               2,
		Now:                now,
	}, func(ctx context.Context, tx pgx.Tx, res RecoveryConsumeResult) error {
		return insertAdminSessionTx(t, ctx, tx, domain.SessionID(syntheticUUID(t)), testOwnerID, now, "stale-set")
	})
	if !errors.Is(err, domain.ErrStaleGeneration) {
		t.Fatalf("expected ErrStaleGeneration for wrong set_id, got %v", err)
	}
	if remaining := countTable(t, ctx, db, `SELECT count(*) FROM recovery_codes WHERE used_at IS NULL`); remaining != 9 {
		t.Fatalf("remaining=%d, want 9", remaining)
	}
}

func TestFactorRepoCommitAtomicityDeferredFailureAndContextCancel(t *testing.T) {
	t.Run("TOTP rollback on session failure and deferred commit failure", func(t *testing.T) {
		ctx, db, repo := factorFixture(t)
		now := time.Now().UTC().Truncate(time.Microsecond)
		state, _, _ := activateSyntheticOwner(t, ctx, repo, now)
		stepNow := now.Add(30 * time.Second)
		step, _ := domain.TOTPStep(stepNow)

		// Session failure rolls back TOTP step.
		sessionErr := errors.New("session insert aborted")
		_, err := repo.ConsumeTOTPStepWithTx(ctx, ConsumeTOTPStepRequest{
			AdminID:            testOwnerID,
			ExpectedGeneration: 1,
			MatchedStep:        step,
			Now:                stepNow,
		}, func(ctx context.Context, tx pgx.Tx, auth domain.Authenticator) error {
			return sessionErr
		})
		if !errors.Is(err, sessionErr) {
			t.Fatalf("expected sessionErr, got %v", err)
		}
		var storedStep int64
		if err := db.Pool.QueryRow(ctx, `SELECT last_accepted_step FROM authenticators`).Scan(&storedStep); err != nil || storedStep != state.Active.LastAcceptedStep {
			t.Fatalf("step changed despite rollback: got %d want %d err=%v", storedStep, state.Active.LastAcceptedStep, err)
		}

		// Deferred constraint failure at COMMIT rolls back BOTH TOTP step and session insert.
		_, err = repo.ConsumeTOTPStepWithTx(ctx, ConsumeTOTPStepRequest{
			AdminID:            testOwnerID,
			ExpectedGeneration: 1,
			MatchedStep:        step,
			Now:                stepNow,
		}, func(ctx context.Context, tx pgx.Tx, auth domain.Authenticator) error {
			if err := insertAdminSessionTx(t, ctx, tx, domain.SessionID(syntheticUUID(t)), testOwnerID, stepNow, "deferred-totp"); err != nil {
				return err
			}
			// Violate deferred FK owner_active_factor at COMMIT time only.
			_, err := tx.Exec(ctx, `UPDATE administrators SET active_generation = 999 WHERE admin_id = $1`, string(testOwnerID))
			return err
		})
		if err == nil {
			t.Fatal("expected deferred commit failure")
		}
		if err := db.Pool.QueryRow(ctx, `SELECT last_accepted_step FROM authenticators`).Scan(&storedStep); err != nil || storedStep != state.Active.LastAcceptedStep {
			t.Fatalf("step persisted after deferred commit failure: got %d want %d err=%v", storedStep, state.Active.LastAcceptedStep, err)
		}
		if sessions := countTable(t, ctx, db, `SELECT count(*) FROM sessions`); sessions != 0 {
			t.Fatalf("session persisted after deferred commit failure: %d", sessions)
		}
	})

	t.Run("recovery rollback on deferred commit failure and context cancellation", func(t *testing.T) {
		ctx, db, repo := factorFixture(t)
		now := time.Now().UTC().Truncate(time.Microsecond)
		_, _, issuance := activateSyntheticOwner(t, ctx, repo, now)

		// Deferred failure at COMMIT rolls back recovery consumption and session creation.
		_, err := repo.ConsumeRecoveryCodeWithTx(ctx, ConsumeRecoveryCodeRequest{
			AdminID:            testOwnerID,
			ExpectedGeneration: 1,
			SetID:              issuance.SetID,
			Slot:               2,
			Now:                now,
		}, func(ctx context.Context, tx pgx.Tx, res RecoveryConsumeResult) error {
			if err := insertAdminSessionTx(t, ctx, tx, domain.SessionID(syntheticUUID(t)), testOwnerID, now, "deferred-rec"); err != nil {
				return err
			}
			_, err := tx.Exec(ctx, `UPDATE administrators SET active_generation = 999 WHERE admin_id = $1`, string(testOwnerID))
			return err
		})
		if err == nil {
			t.Fatal("expected deferred commit failure")
		}
		if remaining := countTable(t, ctx, db, `SELECT count(*) FROM recovery_codes WHERE used_at IS NULL`); remaining != 10 {
			t.Fatalf("remaining=%d, want 10", remaining)
		}
		if sessions := countTable(t, ctx, db, `SELECT count(*) FROM sessions`); sessions != 0 {
			t.Fatalf("sessions=%d, want 0", sessions)
		}

		// Context canceled inside callback before commit rolls back both writes.
		cancelCtx, cancel := context.WithCancel(ctx)
		_, err = repo.ConsumeRecoveryCodeWithTx(cancelCtx, ConsumeRecoveryCodeRequest{
			AdminID:            testOwnerID,
			ExpectedGeneration: 1,
			SetID:              issuance.SetID,
			Slot:               3,
			Now:                now,
		}, func(cbCtx context.Context, tx pgx.Tx, res RecoveryConsumeResult) error {
			if err := insertAdminSessionTx(t, cbCtx, tx, domain.SessionID(syntheticUUID(t)), testOwnerID, now, "cancel-rec"); err != nil {
				return err
			}
			cancel()
			return nil
		})
		if err == nil {
			t.Fatal("expected error after context cancellation before commit")
		}
		if remaining := countTable(t, ctx, db, `SELECT count(*) FROM recovery_codes WHERE used_at IS NULL`); remaining != 10 {
			t.Fatalf("remaining=%d, want 10 after cancel", remaining)
		}
		if sessions := countTable(t, ctx, db, `SELECT count(*) FROM sessions`); sessions != 0 {
			t.Fatalf("sessions=%d, want 0 after cancel", sessions)
		}
	})
}

func TestFactorRepoSubMicrosecondRejectionAndSecurityAdapterIntegration(t *testing.T) {
	ctx, _, repo := factorFixture(t)
	now := time.Now().UTC().Truncate(time.Microsecond)

	// Sub-microsecond enrollment lifetime is persisted and reloaded accurately via *_subus_ns.
	subCreated := now.Add(100 * time.Nanosecond)
	subExpires := now.Add(600 * time.Nanosecond)
	subID := domain.EnrollmentID(syntheticUUID(t))
	subSaved, err := repo.BeginInitialEnrollment(ctx, BeginInitialEnrollmentRequest{
		ID:                   subID,
		Subject:              testOwnerID,
		PendingEncryptedSeed: []byte("subus-seed"),
		ProofBinding:         syntheticDigest("subus-bind"),
		CreatedAt:            subCreated,
		ExpiresAt:            subExpires,
	})
	if err != nil {
		t.Fatalf("expected sub-microsecond window to persist cleanly, got %v", err)
	}
	if !subSaved.CreatedAt.Equal(subCreated) || !subSaved.ExpiresAt.Equal(subExpires) {
		t.Fatalf("sub-microsecond window lost precision: got %v..%v, want %v..%v", subSaved.CreatedAt, subSaved.ExpiresAt, subCreated, subExpires)
	}
	if _, err := repo.CancelEnrollment(ctx, subID, testOwnerID, syntheticDigest("subus-bind")); err != nil {
		t.Fatal(err)
	}
	// Zero-duration and 5m+1ns windows must still be rejected cleanly.
	if _, err := repo.BeginInitialEnrollment(ctx, BeginInitialEnrollmentRequest{
		ID:                   domain.EnrollmentID(syntheticUUID(t)),
		Subject:              testOwnerID,
		PendingEncryptedSeed: []byte("subus-zero-seed"),
		ProofBinding:         syntheticDigest("subus-zero-bind"),
		CreatedAt:            subCreated,
		ExpiresAt:            subCreated,
	}); !errors.Is(err, domain.ErrInvalidEnrollment) {
		t.Fatalf("expected ErrInvalidEnrollment for zero duration, got %v", err)
	}
	if _, err := repo.BeginInitialEnrollment(ctx, BeginInitialEnrollmentRequest{
		ID:                   domain.EnrollmentID(syntheticUUID(t)),
		Subject:              testOwnerID,
		PendingEncryptedSeed: []byte("subus-over-seed"),
		ProofBinding:         syntheticDigest("subus-over-bind"),
		CreatedAt:            subCreated,
		ExpiresAt:            subCreated.Add(domain.EnrollmentWindow + time.Nanosecond),
	}); !errors.Is(err, domain.ErrInvalidEnrollment) {
		t.Fatalf("expected ErrInvalidEnrollment for 5m+1ns window, got %v", err)
	}

	// End-to-end integration with real security adapters (no RFC 6238 inside postgres).
	key := make([]byte, 32)
	if _, err := rand.Read(key); err != nil {
		t.Fatal(err)
	}
	cipher := security.NewTOTPSecretCipher("k1", map[string][]byte{"k1": key}, "owner-totp")
	generated, err := security.GenerateTOTPEnrollment(security.TOTPEnrollmentOptions{
		Issuer:      "BH-Lisenhold-Test",
		AccountName: testOwnerEmail,
	})
	if err != nil {
		t.Fatal(err)
	}
	sealedSeed, err := cipher.Encrypt(ctx, testOwnerID, 1, generated.Seed)
	if err != nil {
		t.Fatal(err)
	}

	enrollID := domain.EnrollmentID(syntheticUUID(t))
	binding := syntheticDigest("real-totp-bind")
	pending, err := repo.BeginInitialEnrollment(ctx, BeginInitialEnrollmentRequest{
		ID:                   enrollID,
		Subject:              testOwnerID,
		PendingEncryptedSeed: sealedSeed,
		ProofBinding:         binding,
		CreatedAt:            now,
		ExpiresAt:            now.Add(domain.EnrollmentWindow),
	})
	if err != nil {
		t.Fatal(err)
	}
	step, _ := domain.TOTPStep(now)
	issuance := generateSyntheticCodes(t, ctx, testOwnerID, 1)
	if _, _, err := repo.ActivateInitialOwner(ctx, ActivateInitialOwnerRequest{
		EnrollmentID:     pending.ID,
		Subject:          testOwnerID,
		ProofBinding:     binding,
		Email:            testOwnerEmail,
		PasswordVerifier: testVerifier,
		ActivationStep:   step,
		RecoveryCodes:    issuance.Records,
		Now:              now,
	}); err != nil {
		t.Fatal(err)
	}

	// Verify a recovery code using security.MatchRecoveryCode against persisted hashed records.
	persistedCodes, err := repo.GetRecoverySet(ctx, testOwnerID, 1)
	if err != nil {
		t.Fatal(err)
	}
	slot, matched, err := security.MatchRecoveryCode(issuance.Printable[4], persistedCodes)
	if err != nil || !matched || slot != 5 {
		t.Fatalf("MatchRecoveryCode slot=%d matched=%v err=%v", slot, matched, err)
	}
	// Ensure persisted seed decrypts cleanly with the exact owner & generation binding.
	state, err := repo.GetOwnerFactorState(ctx, now)
	if err != nil {
		t.Fatal(err)
	}
	roundTripSeed, err := cipher.Decrypt(ctx, testOwnerID, 1, state.Active.EncryptedSeed)
	if err != nil || !bytes.Equal(roundTripSeed, generated.Seed) {
		t.Fatalf("seed round-trip failed: match=%v err=%v", bytes.Equal(roundTripSeed, generated.Seed), err)
	}
}

// H2 exact-nanosecond regressions: preserve the caller's original CreatedAt and
// ExpiresAt across PostgreSQL persistence without truncating or extending windows.
// All expected boundaries are derived from the caller's original variables, never
// from timestamps returned by the repository.
func TestFactorRepoH2EnrollmentExactNanosecondBoundaries(t *testing.T) {
	newInitialCase := func(t *testing.T) (context.Context, *IdentityTestDB, *FactorRepository, domain.EnrollmentID, []byte, time.Time, time.Time) {
		t.Helper()
		ctx, db, repo := factorFixture(t)
		createdAt := time.Date(2026, 12, 21, 10, 0, 0, 123456789, time.UTC)
		expiresAt := createdAt.Add(domain.EnrollmentWindow)
		id := domain.EnrollmentID(syntheticUUID(t))
		binding := syntheticDigest("h2-init-exact-" + string(id))
		if _, err := repo.BeginInitialEnrollment(ctx, BeginInitialEnrollmentRequest{
			ID:                   id,
			Subject:              testOwnerID,
			PendingEncryptedSeed: []byte("h2-init-seed"),
			ProofBinding:         binding,
			CreatedAt:            createdAt,
			ExpiresAt:            expiresAt,
		}); err != nil {
			t.Fatal(err)
		}
		return ctx, db, repo, id, binding, createdAt, expiresAt
	}

	newReplacementCase := func(t *testing.T) (context.Context, *IdentityTestDB, *FactorRepository, domain.EnrollmentID, domain.SessionID, []byte, time.Time, time.Time) {
		t.Helper()
		ctx, db, repo := factorFixture(t)
		// Preserve exact .123456789Z fractional second while keeping the replacement
		// authorization live against PostgreSQL clock_timestamp().
		createdAt := time.Now().UTC().Truncate(time.Second).Add(123456789 * time.Nanosecond)
		expiresAt := createdAt.Add(domain.EnrollmentWindow)
		sessionIssuedAt := createdAt.Add(-time.Second)
		activateSyntheticOwner(t, ctx, repo, sessionIssuedAt.Add(-time.Second))

		sessionID := domain.SessionID(syntheticUUID(t))
		if err := db.WithinTx(ctx, func(tx pgx.Tx) error {
			return insertAdminSessionTx(t, ctx, tx, sessionID, testOwnerID, sessionIssuedAt, "h2-repl-sess")
		}); err != nil {
			t.Fatal(err)
		}
		proofDigest := syntheticDigest("h2-repl-proof-" + string(sessionID))
		if _, err := repo.IssueReplacementProof(ctx, IssueReplacementProofRequest{
			ProofDigest: proofDigest,
			AdminID:     testOwnerID,
			SessionID:   sessionID,
			Generation:  1,
			IssuedAt:    sessionIssuedAt,
		}); err != nil {
			t.Fatal(err)
		}
		id := domain.EnrollmentID(syntheticUUID(t))
		binding := syntheticDigest("h2-repl-bind-" + string(id))
		if _, err := repo.BeginReplacementEnrollment(ctx, BeginReplacementEnrollmentRequest{
			ID:                   id,
			AdminID:              testOwnerID,
			SessionID:            sessionID,
			ExpectedGeneration:   1,
			ProofDigest:          proofDigest,
			PendingEncryptedSeed: []byte("h2-repl-seed"),
			ProofBinding:         binding,
			CreatedAt:            createdAt,
			ExpiresAt:            expiresAt,
		}); err != nil {
			t.Fatal(err)
		}
		return ctx, db, repo, id, sessionID, binding, createdAt, expiresAt
	}

	t.Run("initial reload preserves exact nanoseconds", func(t *testing.T) {
		ctx, _, repo, id, _, createdAt, expiresAt := newInitialCase(t)
		got, err := repo.GetEnrollment(ctx, id)
		if err != nil {
			t.Fatal(err)
		}
		if !got.CreatedAt.Equal(createdAt) || !got.ExpiresAt.Equal(expiresAt) {
			t.Fatalf("reload truncated enrollment instants: got created=%v expires=%v, want created=%v expires=%v",
				got.CreatedAt, got.ExpiresAt, createdAt, expiresAt)
		}
	})

	t.Run("initial before createdAt rejected and exact createdAt accepted", func(t *testing.T) {
		ctx, db, repo, id, binding, createdAt, _ := newInitialCase(t)
		step, _ := domain.TOTPStep(createdAt)
		codes := generateSyntheticCodes(t, ctx, testOwnerID, 1)
		if _, _, err := repo.ActivateInitialOwner(ctx, ActivateInitialOwnerRequest{
			EnrollmentID:     id,
			Subject:          testOwnerID,
			ProofBinding:     binding,
			Email:            testOwnerEmail,
			PasswordVerifier: testVerifier,
			ActivationStep:   step,
			RecoveryCodes:    codes.Records,
			Now:              createdAt.Add(-time.Nanosecond),
		}); !errors.Is(err, domain.ErrInvalidEnrollment) {
			t.Fatalf("expected ErrInvalidEnrollment at createdAt-1ns, got %v", err)
		}
		if admins := countTable(t, ctx, db, `SELECT count(*) FROM administrators`); admins != 0 {
			t.Fatalf("owner activated before createdAt")
		}
		state, done, err := repo.ActivateInitialOwner(ctx, ActivateInitialOwnerRequest{
			EnrollmentID:     id,
			Subject:          testOwnerID,
			ProofBinding:     binding,
			Email:            testOwnerEmail,
			PasswordVerifier: testVerifier,
			ActivationStep:   step,
			RecoveryCodes:    codes.Records,
			Now:              createdAt,
		})
		if err != nil {
			t.Fatalf("expected activation at exact createdAt to succeed, got %v", err)
		}
		if state.Admin.ActiveGeneration != 1 || done.State != domain.EnrollmentConsumed || len(done.PendingEncryptedSeed) != 0 {
			t.Fatalf("unexpected initial activation state: %+v %+v", state.Admin, done)
		}
	})

	t.Run("initial expiresAt-1ns accepted", func(t *testing.T) {
		ctx, _, repo, id, binding, _, expiresAt := newInitialCase(t)
		at := expiresAt.Add(-time.Nanosecond)
		step, _ := domain.TOTPStep(at)
		codes := generateSyntheticCodes(t, ctx, testOwnerID, 1)
		if _, done, err := repo.ActivateInitialOwner(ctx, ActivateInitialOwnerRequest{
			EnrollmentID:     id,
			Subject:          testOwnerID,
			ProofBinding:     binding,
			Email:            testOwnerEmail,
			PasswordVerifier: testVerifier,
			ActivationStep:   step,
			RecoveryCodes:    codes.Records,
			Now:              at,
		}); err != nil {
			t.Fatalf("expected activation at original expiresAt-1ns to succeed, got %v", err)
		} else if done.State != domain.EnrollmentConsumed {
			t.Fatalf("expected consumed, got %s", done.State)
		}
	})

	for _, tc := range []struct {
		name   string
		offset time.Duration
	}{
		{"initial exact expiresAt rejected", 0},
		{"initial expiresAt+1ns rejected", time.Nanosecond},
	} {
		t.Run(tc.name, func(t *testing.T) {
			ctx, db, repo, id, binding, _, expiresAt := newInitialCase(t)
			at := expiresAt.Add(tc.offset)
			step, _ := domain.TOTPStep(at)
			codes := generateSyntheticCodes(t, ctx, testOwnerID, 1)
			if _, _, err := repo.ActivateInitialOwner(ctx, ActivateInitialOwnerRequest{
				EnrollmentID:     id,
				Subject:          testOwnerID,
				ProofBinding:     binding,
				Email:            testOwnerEmail,
				PasswordVerifier: testVerifier,
				ActivationStep:   step,
				RecoveryCodes:    codes.Records,
				Now:              at,
			}); !errors.Is(err, domain.ErrEnrollmentExpired) {
				t.Fatalf("expected ErrEnrollmentExpired at %v, got %v", tc.offset, err)
			}
			stored, err := repo.GetEnrollment(ctx, id)
			if err != nil || stored.State != domain.EnrollmentExpired || len(stored.PendingEncryptedSeed) != 0 {
				t.Fatalf("expected expired enrollment with cleared seed, got %+v err=%v", stored, err)
			}
			if admins := countTable(t, ctx, db, `SELECT count(*) FROM administrators`); admins != 0 {
				t.Fatalf("owner unexpectedly activated")
			}
		})
	}

	t.Run("initial ExpireEnrollment rejects before original expiresAt and keeps seed", func(t *testing.T) {
		ctx, _, repo, id, _, _, expiresAt := newInitialCase(t)
		if _, err := repo.ExpireEnrollment(ctx, id, expiresAt.Add(-time.Nanosecond)); !errors.Is(err, domain.ErrInvalidEnrollment) {
			t.Fatalf("expected ErrInvalidEnrollment at expiresAt-1ns, got %v", err)
		}
		stillPending, err := repo.GetEnrollment(ctx, id)
		if err != nil || stillPending.State != domain.EnrollmentPending || len(stillPending.PendingEncryptedSeed) == 0 {
			t.Fatalf("pending seed prematurely cleared: %+v err=%v", stillPending, err)
		}
		expired, err := repo.ExpireEnrollment(ctx, id, expiresAt)
		if err != nil || expired.State != domain.EnrollmentExpired || len(expired.PendingEncryptedSeed) != 0 {
			t.Fatalf("expected expired enrollment with cleared seed, got %+v err=%v", expired, err)
		}
	})

	t.Run("replacement reload preserves exact nanoseconds", func(t *testing.T) {
		ctx, _, repo, id, _, _, createdAt, expiresAt := newReplacementCase(t)
		got, err := repo.GetEnrollment(ctx, id)
		if err != nil {
			t.Fatal(err)
		}
		if !got.CreatedAt.Equal(createdAt) || !got.ExpiresAt.Equal(expiresAt) {
			t.Fatalf("reload truncated replacement instants: got created=%v expires=%v, want created=%v expires=%v",
				got.CreatedAt, got.ExpiresAt, createdAt, expiresAt)
		}
	})

	t.Run("replacement before createdAt rejected and exact createdAt accepted", func(t *testing.T) {
		ctx, _, repo, id, sessionID, binding, createdAt, _ := newReplacementCase(t)
		step, _ := domain.TOTPStep(createdAt)
		codes := generateSyntheticCodes(t, ctx, testOwnerID, 2)
		repo.clock = func() time.Time { return createdAt.Add(-time.Nanosecond) }
		if _, err := repo.ConfirmReplacementEnrollment(ctx, ConfirmReplacementRequest{
			EnrollmentID:       id,
			AdminID:            testOwnerID,
			SessionID:          sessionID,
			ExpectedGeneration: 1,
			ProofBinding:       binding,
			ActivationStep:     step,
			RecoveryCodes:      codes.Records,
			Now:                createdAt.Add(-time.Nanosecond),
		}); !errors.Is(err, domain.ErrInvalidEnrollment) {
			t.Fatalf("expected ErrInvalidEnrollment at createdAt-1ns, got %v", err)
		}
		st, err := repo.GetActiveGenerationStatus(ctx)
		if err != nil || st.Generation != 1 || !st.HasPendingReplacement {
			t.Fatalf("active state altered before createdAt: %+v err=%v", st, err)
		}
		repo.clock = func() time.Time { return createdAt }
		res, err := repo.ConfirmReplacementEnrollment(ctx, ConfirmReplacementRequest{
			EnrollmentID:       id,
			AdminID:            testOwnerID,
			SessionID:          sessionID,
			ExpectedGeneration: 1,
			ProofBinding:       binding,
			ActivationStep:     step,
			RecoveryCodes:      codes.Records,
			Now:                createdAt,
		})
		if err != nil {
			t.Fatalf("expected confirmation at exact createdAt to succeed, got %v", err)
		}
		if res.State.Admin.ActiveGeneration != 2 || res.Enrollment.State != domain.EnrollmentConsumed {
			t.Fatalf("unexpected rotated state: %+v %+v", res.State.Admin, res.Enrollment)
		}
	})

	t.Run("replacement expiresAt-1ns accepted", func(t *testing.T) {
		ctx, _, repo, id, sessionID, binding, _, expiresAt := newReplacementCase(t)
		at := expiresAt.Add(-time.Nanosecond)
		step, _ := domain.TOTPStep(at)
		codes := generateSyntheticCodes(t, ctx, testOwnerID, 2)
		repo.clock = func() time.Time { return at }
		res, err := repo.ConfirmReplacementEnrollment(ctx, ConfirmReplacementRequest{
			EnrollmentID:       id,
			AdminID:            testOwnerID,
			SessionID:          sessionID,
			ExpectedGeneration: 1,
			ProofBinding:       binding,
			ActivationStep:     step,
			RecoveryCodes:      codes.Records,
			Now:                at,
		})
		if err != nil {
			t.Fatalf("expected confirmation at original expiresAt-1ns to succeed, got %v", err)
		}
		if res.State.Admin.ActiveGeneration != 2 {
			t.Fatalf("expected generation 2, got %d", res.State.Admin.ActiveGeneration)
		}
	})

	for _, tc := range []struct {
		name   string
		offset time.Duration
	}{
		{"replacement exact expiresAt rejected", 0},
		{"replacement expiresAt+1ns rejected", time.Nanosecond},
	} {
		t.Run(tc.name, func(t *testing.T) {
			ctx, _, repo, id, sessionID, binding, _, expiresAt := newReplacementCase(t)
			at := expiresAt.Add(tc.offset)
			step, _ := domain.TOTPStep(at)
			codes := generateSyntheticCodes(t, ctx, testOwnerID, 2)
			repo.clock = func() time.Time { return at }
			if _, err := repo.ConfirmReplacementEnrollment(ctx, ConfirmReplacementRequest{
				EnrollmentID:       id,
				AdminID:            testOwnerID,
				SessionID:          sessionID,
				ExpectedGeneration: 1,
				ProofBinding:       binding,
				ActivationStep:     step,
				RecoveryCodes:      codes.Records,
				Now:                at,
			}); !errors.Is(err, domain.ErrEnrollmentExpired) {
				t.Fatalf("expected ErrEnrollmentExpired at %v, got %v", tc.offset, err)
			}
			stored, err := repo.GetEnrollment(ctx, id)
			if err != nil || stored.State != domain.EnrollmentExpired || len(stored.PendingEncryptedSeed) != 0 {
				t.Fatalf("expected expired replacement with cleared seed, got %+v err=%v", stored, err)
			}
			st, err := repo.GetActiveGenerationStatus(ctx)
			if err != nil || st.Generation != 1 || st.RemainingCodes != 10 || st.HasPendingReplacement {
				t.Fatalf("unexpected active state after expired replacement: %+v err=%v", st, err)
			}
		})
	}

	t.Run("replacement ExpireEnrollment rejects before original expiresAt and keeps seed", func(t *testing.T) {
		ctx, _, repo, id, _, _, _, expiresAt := newReplacementCase(t)
		if _, err := repo.ExpireEnrollment(ctx, id, expiresAt.Add(-time.Nanosecond)); !errors.Is(err, domain.ErrInvalidEnrollment) {
			t.Fatalf("expected ErrInvalidEnrollment at expiresAt-1ns, got %v", err)
		}
		stillPending, err := repo.GetEnrollment(ctx, id)
		if err != nil || stillPending.State != domain.EnrollmentPending || len(stillPending.PendingEncryptedSeed) == 0 {
			t.Fatalf("pending seed prematurely cleared: %+v err=%v", stillPending, err)
		}
		expired, err := repo.ExpireEnrollment(ctx, id, expiresAt)
		if err != nil || expired.State != domain.EnrollmentExpired || len(expired.PendingEncryptedSeed) != 0 {
			t.Fatalf("expected expired enrollment with cleared seed, got %+v err=%v", expired, err)
		}
	})
}

func TestFactorRepoR1AbandonedInitialEnrollment(t *testing.T) {
	ctx, db, repo1 := factorFixture(t)
	peerPool := openPeerPool(t, ctx, db)
	repo2, err := NewFactorRepository(peerPool)
	if err != nil {
		t.Fatal(err)
	}
	base := time.Date(2026, 12, 21, 10, 0, 0, 123456789, time.UTC)
	expires := base.Add(domain.EnrollmentWindow)
	oldID := domain.EnrollmentID(syntheticUUID(t))
	if _, err := repo1.BeginInitialEnrollment(ctx, BeginInitialEnrollmentRequest{
		ID: oldID, Subject: testOwnerID, PendingEncryptedSeed: []byte("old-seed"),
		ProofBinding: syntheticDigest("r1-old"), CreatedAt: base, ExpiresAt: expires,
	}); err != nil {
		t.Fatal(err)
	}
	// 1ns before expiry: still active and must block a new setup.
	if _, err := repo1.BeginInitialEnrollment(ctx, BeginInitialEnrollmentRequest{
		ID: domain.EnrollmentID(syntheticUUID(t)), Subject: testOtherAdminID, PendingEncryptedSeed: []byte("early-seed"),
		ProofBinding: syntheticDigest("r1-early"), CreatedAt: expires.Add(-time.Nanosecond), ExpiresAt: expires.Add(domain.EnrollmentWindow - time.Nanosecond),
	}); !errors.Is(err, domain.ErrPendingExists) {
		t.Fatalf("expected ErrPendingExists at expires-1ns, got %v", err)
	}
	if old, err := repo1.GetEnrollment(ctx, oldID); err != nil || old.State != domain.EnrollmentPending || len(old.PendingEncryptedSeed) == 0 {
		t.Fatalf("active enrollment altered early: %+v err=%v", old, err)
	}
	// At exact expiry: race two concurrent restarts with a different subject and no old ID.
	start := make(chan struct{})
	errs := make(chan error, 2)
	var wg sync.WaitGroup
	for i, r := range []*FactorRepository{repo1, repo2} {
		wg.Add(1)
		go func(idx int, repo *FactorRepository) {
			defer wg.Done()
			<-start
			_, err := repo.BeginInitialEnrollment(ctx, BeginInitialEnrollmentRequest{
				ID: domain.EnrollmentID(syntheticUUID(t)), Subject: testOtherAdminID,
				PendingEncryptedSeed: []byte(fmt.Sprintf("new-%d", idx)),
				ProofBinding:         syntheticDigest(fmt.Sprintf("r1-new-%d", idx)),
				CreatedAt:            expires, ExpiresAt: expires.Add(domain.EnrollmentWindow),
			})
			errs <- err
		}(i, r)
	}
	close(start)
	wg.Wait()
	close(errs)
	wins, dups := 0, 0
	for err := range errs {
		if err == nil {
			wins++
		} else if errors.Is(err, domain.ErrPendingExists) {
			dups++
		} else {
			t.Fatalf("unexpected restart error: %v", err)
		}
	}
	if wins != 1 || dups != 1 {
		t.Fatalf("restart wins=%d dups=%d, want 1 and 1", wins, dups)
	}
	old, err := repo1.GetEnrollment(ctx, oldID)
	if err != nil || old.State != domain.EnrollmentExpired || len(old.PendingEncryptedSeed) != 0 {
		t.Fatalf("abandoned enrollment not expired/cleared: %+v err=%v", old, err)
	}
	if pending := countTable(t, ctx, db, `SELECT count(*) FROM enrollments WHERE purpose='initial' AND state='pending'`); pending != 1 {
		t.Fatalf("pending initial enrollments=%d, want 1", pending)
	}
}

func TestFactorRepoR1ConfirmFreshClockAfterLock(t *testing.T) {
	setup := func(t *testing.T, startOffset, endOffset time.Duration) (context.Context, *IdentityTestDB, *FactorRepository, domain.EnrollmentID, domain.SessionID, []byte, time.Time) {
		t.Helper()
		ctx, db, repo := factorFixture(t)
		now := time.Now().UTC().Truncate(time.Microsecond)
		activateSyntheticOwner(t, ctx, repo, now)
		sessionID := domain.SessionID(syntheticUUID(t))
		if err := db.WithinTx(ctx, func(tx pgx.Tx) error {
			return insertAdminSessionTx(t, ctx, tx, sessionID, testOwnerID, now, "r1-002-sess")
		}); err != nil {
			t.Fatal(err)
		}
		enrollID := domain.EnrollmentID(syntheticUUID(t))
		binding := syntheticDigest("r1-002-bind-" + string(enrollID))
		if err := db.WithinTx(ctx, func(tx pgx.Tx) error {
			_, err := insertEnrollmentTx(ctx, tx, domain.Enrollment{
				ID: enrollID, Purpose: domain.EnrollmentReplacement, Subject: testOwnerID, ExpectedGeneration: 1,
				PendingEncryptedSeed: []byte("r1-002-seed"),
				ProofBinding:         bindReplacementProof(sessionID, testOwnerID, 1, binding),
				CreatedAt:            now.Add(startOffset), ExpiresAt: now.Add(endOffset), State: domain.EnrollmentPending,
			})
			return err
		}); err != nil {
			t.Fatal(err)
		}
		return ctx, db, repo, enrollID, sessionID, binding, now
	}
	for _, tc := range []struct {
		name               string
		startOff, endOff   time.Duration
		afterWaitOff       time.Duration
		wantErr            error
		wantEnrollState    domain.EnrollmentState
		wantGen            int64
		wantHasPending     bool
		wantPendingCleared bool
	}{
		{"enrollment expires during lock wait", 0, 5 * time.Minute, 5 * time.Minute, domain.ErrEnrollmentExpired, domain.EnrollmentExpired, 1, false, true},
		{"session expires during lock wait", 56 * time.Minute, 61 * time.Minute, 60 * time.Minute, domain.ErrSessionExpired, domain.EnrollmentPending, 1, true, false},
		{"both valid after lock wait", 0, 5 * time.Minute, time.Second, nil, domain.EnrollmentConsumed, 2, false, true},
	} {
		t.Run(tc.name, func(t *testing.T) {
			ctx, db, repo, enrollID, sessionID, binding, start := setup(t, tc.startOff, tc.endOff)
			var mu sync.Mutex
			clockNow := start
			repo.clock = func() time.Time { mu.Lock(); defer mu.Unlock(); return clockNow }
			lockTx, lockPID := beginWithPID(t, ctx, db)
			defer func() { _ = lockTx.Rollback(ctx) }()
			if _, err := lockTx.Exec(ctx, `SELECT 1 FROM sessions WHERE session_id=$1 FOR UPDATE`, string(sessionID)); err != nil {
				t.Fatal(err)
			}
			step, _ := domain.TOTPStep(start.Add(tc.afterWaitOff))
			codes := generateSyntheticCodes(t, ctx, testOwnerID, 2)
			ch := make(chan error, 1)
			go func() {
				_, err := repo.ConfirmReplacementEnrollment(ctx, ConfirmReplacementRequest{
					EnrollmentID: enrollID, AdminID: testOwnerID, SessionID: sessionID,
					ExpectedGeneration: 1, ProofBinding: binding, ActivationStep: step,
					RecoveryCodes: codes.Records, Now: start,
				})
				ch <- err
			}()
			waitBlockedBy(t, ctx, db, lockPID, "transactionid", 1)
			mu.Lock()
			clockNow = start.Add(tc.afterWaitOff)
			mu.Unlock()
			if err := lockTx.Commit(ctx); err != nil {
				t.Fatal(err)
			}
			if err := <-ch; !errors.Is(err, tc.wantErr) {
				t.Fatalf("got err=%v, want %v", err, tc.wantErr)
			}
			e, err := repo.GetEnrollment(ctx, enrollID)
			if err != nil || e.State != tc.wantEnrollState || (len(e.PendingEncryptedSeed) == 0) != tc.wantPendingCleared {
				t.Fatalf("enrollment=%+v err=%v, want state=%s cleared=%t", e, err, tc.wantEnrollState, tc.wantPendingCleared)
			}
			if st, err := repo.GetActiveGenerationStatus(ctx); err != nil || st.Generation != tc.wantGen || st.RemainingCodes != 10 || st.HasPendingReplacement != tc.wantHasPending {
				t.Fatalf("status=%+v err=%v, want gen=%d pending=%t", st, err, tc.wantGen, tc.wantHasPending)
			}
		})
	}
}
