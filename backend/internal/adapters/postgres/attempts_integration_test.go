//go:build integration

package postgres

import (
	"context"
	"errors"
	"fmt"
	"net/netip"
	"sync"
	"testing"
	"time"

	"github.com/jackc/pgx/v5"

	"github.com/Franco-Benites/BH-Lisenhold/backend/internal/identity/domain"
)

func newAttemptRepoForTest(t *testing.T, db *IdentityTestDB, policy LimitPolicy) *AttemptRepository {
	t.Helper()
	repo, err := NewAttemptRepository(db.Pool, policy)
	if err != nil {
		t.Fatalf("NewAttemptRepository: %v", err)
	}
	return repo
}

func makePendingAttempt(t *testing.T, id string, role domain.Role, now time.Time) domain.SignInAttempt {
	t.Helper()
	a, err := domain.NewSignInAttempt(domain.AttemptID(id), []byte("pre-auth-binding"), role, now, now.Add(domain.AttemptWindow))
	if err != nil {
		t.Fatalf("NewSignInAttempt: %v", err)
	}
	return a
}

// These tests exercise the implemented AttemptRepository against PostgreSQL 17,
// distinct from the direct SQL constraint probes in auth_integration_test.go.

func TestAttemptRepoConcurrentWidgetReservationAcrossForms(t *testing.T) {
	ctx, db := accessFixture(t)
	repoA := newAttemptRepoForTest(t, db, DefaultLimitPolicy())
	repoB := newAttemptRepoForTest(t, db, DefaultLimitPolicy())
	now := time.Now().UTC()

	adminAttempt := makePendingAttempt(t, "00000000-0000-4000-8000-000000000101", domain.RoleAdministrator, now)
	unitAttempt := makePendingAttempt(t, "00000000-0000-4000-8000-000000000102", domain.RoleUnit, now)
	if err := repoA.CreateAttempt(ctx, adminAttempt); err != nil {
		t.Fatal(err)
	}
	if err := repoB.CreateAttempt(ctx, unitAttempt); err != nil {
		t.Fatal(err)
	}

	sharedDigest := []byte("shared-turnstile-token-digest-001")
	start := make(chan struct{})
	type outcome struct {
		err error
	}
	results := make(chan outcome, 2)
	var wg sync.WaitGroup
	for _, tc := range []struct {
		repo *AttemptRepository
		id   domain.AttemptID
	}{
		{repoA, adminAttempt.ID},
		{repoB, unitAttempt.ID},
	} {
		wg.Add(1)
		go func() {
			defer wg.Done()
			<-start
			_, err := tc.repo.ReserveWidgetToken(ctx, tc.id, sharedDigest, now)
			results <- outcome{err: err}
		}()
	}
	close(start)
	wg.Wait()
	close(results)

	var wins, replays int
	for res := range results {
		switch {
		case res.err == nil:
			wins++
		case errors.Is(res.err, ErrWidgetTokenReplayed):
			replays++
		default:
			t.Fatalf("unexpected reservation error: %v", res.err)
		}
	}
	if wins != 1 || replays != 1 {
		t.Fatalf("wins=%d replays=%d, want 1 and 1", wins, replays)
	}
}

func TestAttemptRepoTwoInstancesCompeteForLastAccountAndIPSlot(t *testing.T) {
	ctx, db := accessFixture(t)
	policy := DefaultLimitPolicy()
	policy.IPSubmissions = 60
	repoA := newAttemptRepoForTest(t, db, policy)
	repoB := newAttemptRepoForTest(t, db, policy)
	base := time.Now().UTC().Truncate(time.Millisecond)
	ip := netip.MustParseAddr("192.0.2.77")
	subject := AccountLimitKey(domain.RoleUnit, "PROP001-DEP101")

	t.Run("last account capacity slot", func(t *testing.T) {
		for i := 0; i < 4; i++ {
			adm, err := repoA.Admit(ctx, AdmitRequest{
				SourceIP:      ip,
				SubjectDigest: subject,
				Stage:         StagePassword,
				Now:           base.Add(time.Duration(i) * time.Second),
			})
			if err != nil || !adm.Allowed {
				t.Fatalf("seed admit %d: %+v err=%v", i, adm, err)
			}
			if _, err := repoA.RecordFailure(ctx, FailureRequest{
				SubjectDigest: subject,
				Stage:         StagePassword,
				ReservationID: adm.ReservationID,
				Now:           base.Add(time.Duration(i)*time.Second + 100*time.Millisecond),
			}); err != nil {
				t.Fatalf("seed failure %d: %v", i, err)
			}
		}

		start := make(chan struct{})
		results := make(chan Admission, 2)
		errs := make(chan error, 2)
		var wg sync.WaitGroup
		for _, repo := range []*AttemptRepository{repoA, repoB} {
			wg.Add(1)
			go func() {
				defer wg.Done()
				<-start
				adm, err := repo.Admit(ctx, AdmitRequest{
					SourceIP:      ip,
					SubjectDigest: subject,
					Stage:         StagePassword,
					Now:           base.Add(10 * time.Second),
				})
				results <- adm
				errs <- err
			}()
		}
		close(start)
		wg.Wait()
		close(results)
		close(errs)
		for err := range errs {
			if err != nil {
				t.Fatal(err)
			}
		}
		var allowed, denied int
		for adm := range results {
			if adm.Allowed {
				allowed++
			} else {
				denied++
				if adm.RetryAfterSeconds <= 0 {
					t.Fatalf("expected positive RetryAfterSeconds on contention, got %+v", adm)
				}
			}
		}
		if allowed != 1 || denied != 1 {
			t.Fatalf("allowed=%d denied=%d, want 1 and 1", allowed, denied)
		}
	})

	t.Run("last IP slot 60 vs 61", func(t *testing.T) {
		sharedIP := netip.MustParseAddr("192.0.2.88")
		for i := 0; i < 59; i++ {
			sub := AccountLimitKey(domain.RoleUnit, fmt.Sprintf("UNIT-%03d", i))
			adm, err := repoA.Admit(ctx, AdmitRequest{
				SourceIP:      sharedIP,
				SubjectDigest: sub,
				Stage:         StagePassword,
				Now:           base,
			})
			if err != nil || !adm.Allowed {
				t.Fatalf("seed IP admit %d: %+v err=%v", i, adm, err)
			}
			if err := repoA.ReleaseReservation(ctx, adm.ReservationID); err != nil {
				t.Fatal(err)
			}
		}

		start := make(chan struct{})
		results := make(chan Admission, 2)
		errs := make(chan error, 2)
		var wg sync.WaitGroup
		for i, repo := range []*AttemptRepository{repoA, repoB} {
			wg.Add(1)
			go func() {
				defer wg.Done()
				<-start
				adm, err := repo.Admit(ctx, AdmitRequest{
					SourceIP:      sharedIP,
					SubjectDigest: AccountLimitKey(domain.RoleUnit, fmt.Sprintf("RACE-%d", i)),
					Stage:         StagePassword,
					Now:           base.Add(5 * time.Second),
				})
				results <- adm
				errs <- err
			}()
		}
		close(start)
		wg.Wait()
		close(results)
		close(errs)
		for err := range errs {
			if err != nil {
				t.Fatal(err)
			}
		}
		var allowed, denied int
		for adm := range results {
			if adm.Allowed {
				allowed++
			} else {
				denied++
				if adm.RetryAfterSeconds != 55 {
					t.Fatalf("RetryAfterSeconds=%d, want 55 (until oldest admission at +60s)", adm.RetryAfterSeconds)
				}
			}
		}
		if allowed != 1 || denied != 1 {
			t.Fatalf("allowed=%d denied=%d, want 1 and 1", allowed, denied)
		}

		// At exact +60s the oldest admissions leave the window and a fresh request succeeds.
		after, err := repoB.Admit(ctx, AdmitRequest{
			SourceIP:      sharedIP,
			SubjectDigest: AccountLimitKey(domain.RoleUnit, "AFTER-WINDOW"),
			Stage:         StagePassword,
			Now:           base.Add(60 * time.Second),
		})
		if err != nil || !after.Allowed {
			t.Fatalf("expected admission at exact window expiry: %+v err=%v", after, err)
		}
	})
}

func TestAttemptRepoIPv6ZonesShareIPLimit(t *testing.T) {
	ctx, db := accessFixture(t)
	policy := DefaultLimitPolicy()
	policy.IPSubmissions = 1
	repo := newAttemptRepoForTest(t, db, policy)
	now := time.Now().UTC().Truncate(time.Microsecond)
	req := AdmitRequest{
		SourceIP:      netip.MustParseAddr("fe80::1%test0"),
		SubjectDigest: AccountLimitKey(domain.RoleUnit, "PROP001-DEP101"),
		Stage:         StagePassword,
		Now:           now,
	}
	first, err := repo.Admit(ctx, req)
	if err != nil || !first.Allowed {
		t.Fatalf("scoped IPv6 admission: %+v err=%v", first, err)
	}
	for _, ip := range []string{"fe80::1%test1", "fe80::1"} {
		req.SourceIP = netip.MustParseAddr(ip)
		got, err := repo.Admit(ctx, req)
		if err != nil || got.Allowed || got.Reason != LimitIPExceeded ||
			!got.RetryUntil.Equal(now.Add(policy.IPWindow)) {
			t.Fatalf("admission for %s: %+v err=%v, want shared IP limit", ip, got, err)
		}
	}
}

func TestAttemptRepoRetryAfterUsesLatestReleaseDuringShortPause(t *testing.T) {
	for _, tc := range []struct {
		name     string
		ipWindow time.Duration
		reason   LimitReason
		wait     time.Duration
	}{
		{"account capacity lasts longest", time.Minute, LimitAccountCapacity, 15 * time.Minute},
		{"IP limit lasts longest", 20 * time.Minute, LimitIPExceeded, 20 * time.Minute},
	} {
		t.Run(tc.name, func(t *testing.T) {
			ctx, db := accessFixture(t)
			policy := DefaultLimitPolicy()
			policy.Password.Pause = 5 * time.Minute
			policy.IPSubmissions, policy.IPWindow = 5, tc.ipWindow
			repo := newAttemptRepoForTest(t, db, policy)
			base := time.Now().UTC().Truncate(time.Microsecond)
			req := AdmitRequest{
				SourceIP:      netip.MustParseAddr("192.0.2.81"),
				SubjectDigest: AccountLimitKey(domain.RoleUnit, "PROP001-DEP101"),
				Stage:         StagePassword,
			}
			for i := 0; i < 5; i++ {
				req.Now = base.Add(time.Duration(i) * time.Second)
				adm, err := repo.Admit(ctx, req)
				if err != nil || !adm.Allowed {
					t.Fatalf("admission %d: %+v err=%v", i+1, adm, err)
				}
				_, err = repo.RecordFailure(ctx, FailureRequest{
					SubjectDigest: req.SubjectDigest, Stage: req.Stage, ReservationID: adm.ReservationID, Now: req.Now,
				})
				mustNoErr(t, err)
			}
			req.Now = base.Add(10*time.Second + 500*time.Millisecond)
			denied, err := repo.Admit(ctx, req)
			mustNoErr(t, err)
			want := base.Add(tc.wait)
			wantSeconds := int64(tc.wait/time.Second) - 10
			if denied.Allowed || denied.Reason != tc.reason || !denied.RetryUntil.Equal(want) || denied.RetryAfterSeconds != wantSeconds {
				t.Fatalf("got %+v, want %s until %v with seconds rounded up", denied, tc.reason, want)
			}
			req.Now = want
			adm, err := repo.Admit(ctx, req)
			if err != nil || !adm.Allowed {
				t.Fatalf("at advertised release: %+v err=%v", adm, err)
			}
		})
	}
}

func TestAttemptRepoFifthFailureFixedPenaltyAndExactExpiry(t *testing.T) {
	ctx, db := accessFixture(t)
	repo := newAttemptRepoForTest(t, db, DefaultLimitPolicy())
	base := time.Now().UTC().Truncate(time.Millisecond)
	subject := AccountLimitKey(domain.RoleUnit, "PROP001-DEP101")
	otherUnit := AccountLimitKey(domain.RoleUnit, "PROP001-DEP102")

	var fifthAt time.Time
	for i := 1; i <= 5; i++ {
		at := base.Add(time.Duration(i) * 10 * time.Second)
		ip := netip.MustParseAddr(fmt.Sprintf("198.51.100.%d", i))
		adm, err := repo.Admit(ctx, AdmitRequest{
			SourceIP:      ip,
			SubjectDigest: subject,
			Stage:         StagePassword,
			Now:           at,
		})
		if err != nil || !adm.Allowed {
			t.Fatalf("attempt %d should be admitted: %+v err=%v", i, adm, err)
		}
		out, err := repo.RecordFailure(ctx, FailureRequest{
			SubjectDigest: subject,
			Stage:         StagePassword,
			ReservationID: adm.ReservationID,
			Now:           at,
		})
		if err != nil {
			t.Fatalf("failure %d: %v", i, err)
		}
		if i < 5 && out.Blocked {
			t.Fatalf("failure %d prematurely blocked", i)
		}
		if i == 5 {
			fifthAt = at
			if !out.Blocked || !out.BlockedUntil.Equal(at.Add(15*time.Minute)) {
				t.Fatalf("fifth failure outcome=%+v", out)
			}
		}
	}

	// Sixth request from a new IP is denied without extending the penalty or consuming IP allowance.
	sixth, err := repo.Admit(ctx, AdmitRequest{
		SourceIP:      netip.MustParseAddr("198.51.100.200"),
		SubjectDigest: subject,
		Stage:         StagePassword,
		Now:           fifthAt.Add(30*time.Second + 100*time.Millisecond),
	})
	if err != nil || sixth.Allowed || sixth.Reason != LimitAccountBlocked {
		t.Fatalf("sixth=%+v err=%v", sixth, err)
	}
	wantDeadline := fifthAt.Add(15 * time.Minute)
	if !sixth.RetryUntil.Equal(wantDeadline) || sixth.RetryAfterSeconds != 870 {
		t.Fatalf("sixth RetryUntil=%v RetryAfter=%d, want %v / 870", sixth.RetryUntil, sixth.RetryAfterSeconds, wantDeadline)
	}

	// Another unit from the same IP remains unaffected.
	peer, err := repo.Admit(ctx, AdmitRequest{
		SourceIP:      netip.MustParseAddr("198.51.100.200"),
		SubjectDigest: otherUnit,
		Stage:         StagePassword,
		Now:           fifthAt.Add(31 * time.Second),
	})
	if err != nil || !peer.Allowed {
		t.Fatalf("peer unit blocked: %+v err=%v", peer, err)
	}

	// Repeat rejection near deadline must not extend the penalty.
	beforeExpiry, err := repo.Admit(ctx, AdmitRequest{
		SourceIP:      netip.MustParseAddr("198.51.100.201"),
		SubjectDigest: subject,
		Stage:         StagePassword,
		Now:           wantDeadline.Add(-1500 * time.Millisecond),
	})
	if err != nil || beforeExpiry.Allowed || !beforeExpiry.RetryUntil.Equal(wantDeadline) || beforeExpiry.RetryAfterSeconds != 2 {
		t.Fatalf("beforeExpiry=%+v err=%v", beforeExpiry, err)
	}

	// No IP admission was stored for the blocked sixth attempt.
	var blockedIPRows int
	if err := db.Pool.QueryRow(ctx, `SELECT count(*) FROM ip_admissions WHERE source_ip = '198.51.100.201'::inet`).Scan(&blockedIPRows); err != nil || blockedIPRows != 0 {
		t.Fatalf("blockedIPRows=%d err=%v", blockedIPRows, err)
	}

	// Exact expiry releases the account.
	atExpiry, err := repo.Admit(ctx, AdmitRequest{
		SourceIP:      netip.MustParseAddr("198.51.100.202"),
		SubjectDigest: subject,
		Stage:         StagePassword,
		Now:           wantDeadline,
	})
	if err != nil || !atExpiry.Allowed {
		t.Fatalf("atExpiry=%+v err=%v", atExpiry, err)
	}
}

func TestAttemptRepoSharedFactorPenaltyAndReleaseWithoutFailure(t *testing.T) {
	ctx, db := accessFixture(t)
	repo := newAttemptRepoForTest(t, db, DefaultLimitPolicy())
	base := time.Now().UTC().Truncate(time.Millisecond)
	owner := AccountLimitKey(domain.RoleAdministrator, "owner@example.test")

	// Three TOTP failures and two recovery failures share the same StageFactor limit.
	for i := 0; i < 5; i++ {
		adm, err := repo.Admit(ctx, AdmitRequest{
			SourceIP:      netip.MustParseAddr(fmt.Sprintf("203.0.113.%d", i+1)),
			SubjectDigest: owner,
			Stage:         StageFactor,
			Now:           base.Add(time.Duration(i) * time.Second),
		})
		if err != nil || !adm.Allowed {
			t.Fatalf("factor admit %d: %+v err=%v", i, adm, err)
		}
		if _, err := repo.RecordFailure(ctx, FailureRequest{
			SubjectDigest: owner,
			Stage:         StageFactor,
			ReservationID: adm.ReservationID,
			Now:           base.Add(time.Duration(i) * time.Second),
		}); err != nil {
			t.Fatalf("factor failure %d: %v", i, err)
		}
	}

	blocked, err := repo.Admit(ctx, AdmitRequest{
		SourceIP:      netip.MustParseAddr("203.0.113.99"),
		SubjectDigest: owner,
		Stage:         StageFactor,
		Now:           base.Add(10 * time.Second),
	})
	if err != nil || blocked.Allowed || blocked.Reason != LimitAccountBlocked {
		t.Fatalf("expected shared factor block: %+v err=%v", blocked, err)
	}

	// Password stage remains independent, and releasing reservations (outage/cancel/vacancy)
	// does not record failures or block the account.
	for i := 0; i < 7; i++ {
		adm, err := repo.Admit(ctx, AdmitRequest{
			SourceIP:      netip.MustParseAddr("203.0.113.50"),
			SubjectDigest: owner,
			Stage:         StagePassword,
			Now:           base.Add(time.Duration(i) * time.Second),
		})
		if err != nil || !adm.Allowed {
			t.Fatalf("password admit %d after releases: %+v err=%v", i, adm, err)
		}
		if err := repo.ReleaseReservation(ctx, adm.ReservationID); err != nil {
			t.Fatal(err)
		}
	}
	// Idempotent release does not error.
	if err := repo.ReleaseReservation(ctx, 999999); err != nil {
		t.Fatalf("expected idempotent release, got %v", err)
	}
}

func TestAttemptRepoChallengeAtPostgresPrecision(t *testing.T) {
	ctx, db := accessFixture(t)
	repo := newAttemptRepoForTest(t, db, DefaultLimitPolicy())
	base := time.Now().UTC().Truncate(time.Microsecond).Add(37 * time.Nanosecond)
	attempt := makePendingAttempt(t, "00000000-0000-4000-8000-000000000205", domain.RoleAdministrator, base)
	admin := domain.AdministratorID("00000000-0000-4000-8000-000000000099")
	mustNoErr(t, repo.CreateAttempt(ctx, attempt))
	_, err := repo.ReserveWidgetToken(ctx, attempt.ID, []byte("precision-token-digest"), base)
	mustNoErr(t, err)

	// Keep the first invalid deadline in the same PostgreSQL microsecond.
	verifiedAt := base.Add(15*time.Second + 420*time.Nanosecond)
	verified, err := repo.MarkVerified(ctx, attempt.ID, verifiedAt)
	mustNoErr(t, err)
	loaded, err := repo.GetAttempt(ctx, attempt.ID)
	mustNoErr(t, err)
	if verified.VerifiedAt == nil || loaded.VerifiedAt == nil ||
		!verified.VerifiedAt.Equal(verifiedAt) || !loaded.VerifiedAt.Equal(verifiedAt) {
		t.Fatalf("verification returned %v, reloaded %v, want %v", verified.VerifiedAt, loaded.VerifiedAt, verifiedAt)
	}
	if !loaded.CreatedAt.Equal(base) || !loaded.ExpiresAt.Equal(attempt.ExpiresAt) {
		t.Fatal("attempt window lost precision")
	}

	deadline := verifiedAt.Add(domain.AttemptWindow)
	now := verifiedAt.Add(time.Second)
	for _, invalid := range []time.Time{deadline.Add(time.Nanosecond), now} {
		if _, err := repo.StartChallenge(ctx, attempt.ID, admin, 2, invalid, now); !errors.Is(err, domain.ErrInvalidAttempt) {
			t.Fatalf("deadline %v: got %v, want invalid attempt", invalid, err)
		}
	}
	challenge, err := repo.StartChallenge(ctx, attempt.ID, admin, 2, deadline, now)
	mustNoErr(t, err)
	// The database also rejects an extension within the same microsecond.
	unitWrite(t, ctx, db, `UPDATE sign_in_attempts
		SET expires_at_subus_ns = expires_at_subus_ns + 1 WHERE state = 'challenge'`, "23514")
	loaded, err = repo.GetAttempt(ctx, attempt.ID)
	mustNoErr(t, err)
	for _, got := range []domain.SignInAttempt{challenge, loaded} {
		if got.State != domain.AttemptChallenge || got.VerifiedAt == nil || !got.VerifiedAt.Equal(verifiedAt) ||
			!got.ExpiresAt.Equal(deadline) {
			t.Fatalf("unexpected challenge anchor %v or expiry %v", got.VerifiedAt, got.ExpiresAt)
		}
	}
}

func TestAttemptRepoCleanupAtExactNanosecond(t *testing.T) {
	ctx, db := accessFixture(t)
	repo := newAttemptRepoForTest(t, db, DefaultLimitPolicy())
	base := time.Now().UTC().Truncate(time.Microsecond).Add(999 * time.Nanosecond)
	attempt := makePendingAttempt(t, "00000000-0000-4000-8000-000000000206", domain.RoleUnit, base)
	mustNoErr(t, repo.CreateAttempt(ctx, attempt))
	before, err := repo.CleanupExpired(ctx, attempt.ExpiresAt.Add(-time.Nanosecond))
	mustNoErr(t, err)
	if before.DeletedAttempts != 0 {
		t.Fatal("cleanup deleted a live attempt")
	}
	at, err := repo.CleanupExpired(ctx, attempt.ExpiresAt)
	mustNoErr(t, err)
	if at.DeletedAttempts != 1 {
		t.Fatal("cleanup did not delete the attempt at its exact deadline")
	}
}

func TestAttemptRepoChallengeBindingPreservesWidgetReservation(t *testing.T) {
	ctx, db := accessFixture(t)
	repo := newAttemptRepoForTest(t, db, DefaultLimitPolicy())
	now := time.Now().UTC().Truncate(time.Millisecond)
	verifiedAt := now.Add(15 * time.Second)
	adminID := domain.AdministratorID("00000000-0000-4000-8000-000000000099")
	attempt := makePendingAttempt(t, "00000000-0000-4000-8000-000000000201", domain.RoleAdministrator, now)
	if err := repo.CreateAttempt(ctx, attempt); err != nil {
		t.Fatal(err)
	}
	reserved, err := repo.ReserveWidgetToken(ctx, attempt.ID, []byte("owner-token-digest"), now)
	if err != nil {
		t.Fatal(err)
	}
	// StartChallenge must reject a pending attempt that has not been verified yet.
	if _, err := repo.StartChallenge(ctx, attempt.ID, adminID, 2, verifiedAt.Add(domain.AttemptWindow), verifiedAt); !errors.Is(err, domain.ErrAttemptTransition) {
		t.Fatalf("StartChallenge on pending attempt: got err=%v, want domain.ErrAttemptTransition", err)
	}
	stillPending, err := repo.GetAttempt(ctx, attempt.ID)
	if err != nil || stillPending.State != domain.AttemptPending || stillPending.VerifiedAt != nil || stillPending.Subject != "" || stillPending.Generation != 0 {
		t.Fatalf("rejected StartChallenge mutated pending attempt: %+v err=%v", stillPending, err)
	}

	verified, err := repo.MarkVerified(ctx, attempt.ID, verifiedAt)
	if err != nil {
		t.Fatal(err)
	}
	if verified.VerifiedAt == nil || !verified.VerifiedAt.Equal(verifiedAt) {
		t.Fatalf("MarkVerified VerifiedAt=%v, want %v", verified.VerifiedAt, verifiedAt)
	}
	// Deadline beyond verifiedAt + AttemptWindow must be rejected using the persisted VerifiedAt.
	if _, err := repo.StartChallenge(ctx, attempt.ID, adminID, 2, verifiedAt.Add(domain.AttemptWindow+time.Second), verifiedAt.Add(time.Second)); !errors.Is(err, domain.ErrInvalidAttempt) {
		t.Fatalf("expected ErrInvalidAttempt for challenge deadline past verifiedAt+5m, got %v", err)
	}

	challengeExpires := verifiedAt.Add(domain.AttemptWindow)
	challenge, err := repo.StartChallenge(ctx, attempt.ID, adminID, 2, challengeExpires, verifiedAt.Add(time.Second))
	if err != nil {
		t.Fatal(err)
	}
	if challenge.State != domain.AttemptChallenge || challenge.Subject != string(adminID) || challenge.Generation != 2 {
		t.Fatalf("unexpected challenge: %+v", challenge)
	}
	if challenge.VerifiedAt == nil || !challenge.VerifiedAt.Equal(verifiedAt) {
		t.Fatalf("challenge VerifiedAt=%v, want %v", challenge.VerifiedAt, verifiedAt)
	}
	if challenge.ReservedUntil == nil || !challenge.ReservedUntil.Equal(*reserved.ReservedUntil) {
		t.Fatalf("challenge altered widget reservation deadline: %v vs %v", challenge.ReservedUntil, reserved.ReservedUntil)
	}
	loaded, err := repo.GetAttempt(ctx, attempt.ID)
	if err != nil {
		t.Fatal(err)
	}
	if loaded.State != domain.AttemptChallenge || loaded.Generation != 2 || len(loaded.TokenDigest) == 0 ||
		loaded.VerifiedAt == nil || !loaded.VerifiedAt.Equal(verifiedAt) {
		t.Fatalf("unexpected restored challenge: %+v", loaded)
	}
	// While the widget reservation is live, no other attempt may reuse the same digest.
	competing := makePendingAttempt(t, "00000000-0000-4000-8000-000000000202", domain.RoleUnit, verifiedAt)
	if err := repo.CreateAttempt(ctx, competing); err != nil {
		t.Fatal(err)
	}
	if _, err := repo.ReserveWidgetToken(ctx, competing.ID, []byte("owner-token-digest"), verifiedAt); !errors.Is(err, ErrWidgetTokenReplayed) {
		t.Fatalf("expected ErrWidgetTokenReplayed during live window, got %v", err)
	}
}

func TestAttemptRepoChallengeRemainsValidAfterWidgetReservationExpires(t *testing.T) {
	ctx, db := accessFixture(t)
	repo := newAttemptRepoForTest(t, db, DefaultLimitPolicy())
	now := time.Now().UTC().Truncate(time.Millisecond)
	verifiedAt := now.Add(30 * time.Second)
	adminID := domain.AdministratorID("00000000-0000-4000-8000-000000000099")
	digest := []byte("expiring-widget-digest")

	attempt := makePendingAttempt(t, "00000000-0000-4000-8000-000000000211", domain.RoleAdministrator, now)
	if err := repo.CreateAttempt(ctx, attempt); err != nil {
		t.Fatal(err)
	}
	if _, err := repo.ReserveWidgetToken(ctx, attempt.ID, digest, now); err != nil {
		t.Fatal(err)
	}
	if _, err := repo.MarkVerified(ctx, attempt.ID, verifiedAt); err != nil {
		t.Fatal(err)
	}
	challengeExpires := verifiedAt.Add(domain.AttemptWindow)
	if _, err := repo.StartChallenge(ctx, attempt.ID, adminID, 1, challengeExpires, verifiedAt); err != nil {
		t.Fatal(err)
	}

	// Simulate elapsed widget reservation window without sleeping 5 minutes;
	// the challenge itself is still inside its own window.
	if err := db.WithinTx(ctx, func(tx pgx.Tx) error {
		if _, err := tx.Exec(ctx, `ALTER TABLE sign_in_attempts DISABLE TRIGGER reserve_widget_digest`); err != nil {
			return err
		}
		if _, err := tx.Exec(ctx, `UPDATE sign_in_attempts SET reserved_until = clock_timestamp() - interval '1 second' WHERE attempt_id = $1`, string(attempt.ID)); err != nil {
			return err
		}
		_, err := tx.Exec(ctx, `ALTER TABLE sign_in_attempts ENABLE TRIGGER reserve_widget_digest`)
		return err
	}); err != nil {
		t.Fatal(err)
	}

	// Cleanup releases the expired digest without deleting the live challenge.
	checkNow := now.Add(5*time.Minute + time.Second)
	if _, err := repo.CleanupExpired(ctx, checkNow); err != nil {
		t.Fatal(err)
	}
	loaded, err := repo.GetAttempt(ctx, attempt.ID)
	if err != nil {
		t.Fatalf("live challenge became unreadable after widget reservation expiry: %v", err)
	}
	if loaded.State != domain.AttemptChallenge || len(loaded.TokenDigest) != 0 || loaded.ReservedUntil != nil {
		t.Fatalf("expected live challenge with released digest, got %+v", loaded)
	}
	if loaded.VerifiedAt == nil || !loaded.VerifiedAt.Equal(verifiedAt) {
		t.Fatalf("VerifiedAt=%v, want %v", loaded.VerifiedAt, verifiedAt)
	}

	// A new attempt can reuse the digest once the exclusion window expired.
	fresh := makePendingAttempt(t, "00000000-0000-4000-8000-000000000212", domain.RoleUnit, checkNow)
	if err := repo.CreateAttempt(ctx, fresh); err != nil {
		t.Fatal(err)
	}
	if _, err := repo.ReserveWidgetToken(ctx, fresh.ID, digest, checkNow); err != nil {
		t.Fatalf("expected expired digest to be reusable by a fresh attempt: %v", err)
	}

	// The original challenge can still complete successfully before its own deadline.
	done, err := repo.TerminateAttempt(ctx, attempt.ID, domain.AttemptSuccess, checkNow)
	if err != nil {
		t.Fatalf("live challenge failed to complete after widget expiry: %v", err)
	}
	if done.State != domain.AttemptSuccess || done.VerifiedAt == nil || !done.VerifiedAt.Equal(verifiedAt) {
		t.Fatalf("unexpected completed challenge: %+v", done)
	}
}

func TestAttemptRepoRejectsInconsistentRestoredAttemptFromDB(t *testing.T) {
	ctx, db := accessFixture(t)
	repo := newAttemptRepoForTest(t, db, DefaultLimitPolicy())
	if _, err := db.Pool.Exec(ctx, `INSERT INTO sign_in_attempts
		(attempt_id, pre_authentication_binding, role, expected_widget_action, state, created_at, expires_at)
		VALUES ('00000000-0000-4000-8000-000000000301', 'binding', 'unit', 'unit_sign_in', 'verified',
			now(), now() + interval '5 minutes')`); err != nil {
		t.Fatal(err)
	}
	if _, err := repo.GetAttempt(ctx, "00000000-0000-4000-8000-000000000301"); !errors.Is(err, domain.ErrInvalidAttempt) {
		t.Fatalf("expected ErrInvalidAttempt for verified row missing token reservation, got %v", err)
	}
	if _, err := db.Pool.Exec(ctx, `INSERT INTO sign_in_attempts
		(attempt_id, pre_authentication_binding, role, expected_widget_action, state, created_at, expires_at)
		VALUES ('00000000-0000-4000-8000-000000000302', 'binding', 'unit', 'unit_sign_in', 'pending',
			now(), now() + interval '10 minutes')`); err != nil {
		t.Fatal(err)
	}
	if _, err := repo.GetAttempt(ctx, "00000000-0000-4000-8000-000000000302"); !errors.Is(err, domain.ErrInvalidAttempt) {
		t.Fatalf("expected ErrInvalidAttempt for pending row exceeding window, got %v", err)
	}
}

func TestAttemptRepoRecordFailureRequiresLiveReservation(t *testing.T) {
	ctx, db := accessFixture(t)
	policy := DefaultLimitPolicy()
	policy.Password.InFlightTTL = time.Minute
	repo := newAttemptRepoForTest(t, db, policy)
	base := time.Now().UTC().Truncate(time.Microsecond)
	subject := AccountLimitKey(domain.RoleUnit, "PROP001-DEP101")

	seedFourFailures := func(sub []byte, ipPrefix string) {
		t.Helper()
		for i := 0; i < 4; i++ {
			at := base.Add(time.Duration(i) * time.Second)
			adm, err := repo.Admit(ctx, AdmitRequest{
				SourceIP:      netip.MustParseAddr(fmt.Sprintf("%s.%d", ipPrefix, i+1)),
				SubjectDigest: sub,
				Stage:         StagePassword,
				Now:           at,
			})
			if err != nil || !adm.Allowed {
				t.Fatalf("seed admit %d: %+v err=%v", i, adm, err)
			}
			if _, err := repo.RecordFailure(ctx, FailureRequest{
				SubjectDigest: sub,
				Stage:         StagePassword,
				ReservationID: adm.ReservationID,
				Now:           at,
			}); err != nil {
				t.Fatalf("seed failure %d: %v", i, err)
			}
		}
	}

	assertNoPenalty := func(sub []byte, wantFailed int) {
		t.Helper()
		var failed, blocks int
		if err := db.Pool.QueryRow(ctx, `SELECT count(*) FROM account_limit_samples
			WHERE subject_digest = $1 AND stage = 'password' AND state = 'failed'`, sub).Scan(&failed); err != nil {
			t.Fatal(err)
		}
		if err := db.Pool.QueryRow(ctx, `SELECT count(*) FROM account_blocks
			WHERE subject_digest = $1 AND stage = 'password'`, sub).Scan(&blocks); err != nil {
			t.Fatal(err)
		}
		if failed != wantFailed || blocks != 0 {
			t.Fatalf("failed=%d blocks=%d, want %d and 0", failed, blocks, wantFailed)
		}
	}

	t.Run("exact expiry without prior cleanup", func(t *testing.T) {
		seedFourFailures(subject, "192.0.2")
		admitAt := base.Add(10 * time.Second)
		expiresAt := admitAt.Add(policy.Password.InFlightTTL)
		adm, err := repo.Admit(ctx, AdmitRequest{
			SourceIP:      netip.MustParseAddr("192.0.2.50"),
			SubjectDigest: subject,
			Stage:         StagePassword,
			Now:           admitAt,
		})
		if err != nil || !adm.Allowed {
			t.Fatalf("admit: %+v err=%v", adm, err)
		}
		if _, err := repo.RecordFailure(ctx, FailureRequest{
			SubjectDigest: subject,
			Stage:         StagePassword,
			ReservationID: adm.ReservationID,
			Now:           expiresAt,
		}); !errors.Is(err, ErrReservationNotFound) {
			t.Fatalf("at exact expiry without cleanup: got err=%v, want ErrReservationNotFound", err)
		}
		assertNoPenalty(subject, 4)

		// One microsecond before expiry, the same reservation is still live and consumes normally.
		out, err := repo.RecordFailure(ctx, FailureRequest{
			SubjectDigest: subject,
			Stage:         StagePassword,
			ReservationID: adm.ReservationID,
			Now:           expiresAt.Add(-time.Microsecond),
		})
		if err != nil || out.FailedCount != 5 || !out.Blocked {
			t.Fatalf("just before expiry: out=%+v err=%v", out, err)
		}
	})

	t.Run("exact expiry with prior cleanup", func(t *testing.T) {
		other := AccountLimitKey(domain.RoleUnit, "PROP001-DEP102")
		seedFourFailures(other, "198.51.100")
		admitAt := base.Add(10 * time.Second)
		expiresAt := admitAt.Add(policy.Password.InFlightTTL)
		adm, err := repo.Admit(ctx, AdmitRequest{
			SourceIP:      netip.MustParseAddr("198.51.100.50"),
			SubjectDigest: other,
			Stage:         StagePassword,
			Now:           admitAt,
		})
		if err != nil || !adm.Allowed {
			t.Fatalf("admit: %+v err=%v", adm, err)
		}
		if _, err := repo.CleanupExpired(ctx, expiresAt); err != nil {
			t.Fatal(err)
		}
		if _, err := repo.RecordFailure(ctx, FailureRequest{
			SubjectDigest: other,
			Stage:         StagePassword,
			ReservationID: adm.ReservationID,
			Now:           expiresAt,
		}); !errors.Is(err, ErrReservationNotFound) {
			t.Fatalf("at exact expiry after cleanup: got err=%v, want ErrReservationNotFound", err)
		}
		assertNoPenalty(other, 4)
	})
}

func mustNoErr(t *testing.T, err error) {
	t.Helper()
	if err != nil {
		t.Fatal(err)
	}
}

func beginWithPID(t *testing.T, ctx context.Context, db *IdentityTestDB) (pgx.Tx, int32) {
	t.Helper()
	tx, err := db.Pool.Begin(ctx)
	mustNoErr(t, err)
	t.Cleanup(func() { _ = tx.Rollback(ctx) })
	var pid int32
	mustNoErr(t, tx.QueryRow(ctx, `SELECT pg_backend_pid()`).Scan(&pid))
	return tx, pid
}

func waitBlockedBy(t *testing.T, ctx context.Context, db *IdentityTestDB, blockerPID int32, lockType string, want int) {
	t.Helper()
	for deadline := time.Now().Add(5 * time.Second); time.Now().Before(deadline); time.Sleep(10 * time.Millisecond) {
		var count int
		mustNoErr(t, db.Pool.QueryRow(ctx, `SELECT count(DISTINCT pid) FROM pg_locks WHERE locktype = $1 AND NOT granted AND $2 = ANY(pg_blocking_pids(pid))`, lockType, blockerPID).Scan(&count))
		if count >= want {
			return
		}
	}
	t.Fatalf("timed out waiting for %d %s waiter(s) blocked by pid %d", want, lockType, blockerPID)
}

func TestAttemptRepoReleaseReservationSerializesWithAdmit(t *testing.T) {
	ctx, db := accessFixture(t)
	repoA, repoB := newAttemptRepoForTest(t, db, DefaultLimitPolicy()), newAttemptRepoForTest(t, db, DefaultLimitPolicy())
	base, subject, ip := time.Now().UTC().Truncate(time.Microsecond), AccountLimitKey(domain.RoleUnit, "PROP001-DEP101"), netip.MustParseAddr("192.0.2.150")
	_, err := db.Pool.Exec(ctx, `INSERT INTO account_limit_samples (subject_digest, stage, state, recorded_at, expires_at) SELECT $1, 'password', 'failed', $2, $3 FROM generate_series(1, 4)`, subject, base, base.Add(15*time.Minute))
	mustNoErr(t, err)
	var resID int64
	mustNoErr(t, db.Pool.QueryRow(ctx, `INSERT INTO account_limit_samples (subject_digest, stage, state, recorded_at, expires_at) VALUES ($1, 'password', 'in_flight', $2, $3) RETURNING sample_id`, subject, base, base.Add(time.Minute)).Scan(&resID))
	full, err := repoA.Admit(ctx, AdmitRequest{SourceIP: ip, SubjectDigest: subject, Stage: StagePassword, Now: base.Add(time.Second)})
	if err != nil || full.Allowed || full.Reason != LimitAccountCapacity || full.RetryAfterSeconds != 59 {
		t.Fatalf("full=%+v err=%v, want denied 59s", full, err)
	}
	tx, blockerPID := beginWithPID(t, ctx, db)
	mustNoErr(t, lockAccountStageKey(ctx, tx, subject, StagePassword))
	relDone, admDone := make(chan error, 1), make(chan Admission, 1)
	admErr := make(chan error, 1)
	go func() { relDone <- repoB.ReleaseReservation(ctx, resID) }()
	waitBlockedBy(t, ctx, db, blockerPID, "advisory", 1)
	go func() {
		adm, e := repoA.Admit(ctx, AdmitRequest{SourceIP: ip, SubjectDigest: subject, Stage: StagePassword, Now: base.Add(time.Second)})
		admDone <- adm
		admErr <- e
	}()
	waitBlockedBy(t, ctx, db, blockerPID, "advisory", 2)
	mustNoErr(t, tx.Commit(ctx))
	mustNoErr(t, <-relDone)
	mustNoErr(t, repoB.ReleaseReservation(ctx, resID))
	if adm, e := <-admDone, <-admErr; e != nil || (!adm.Allowed && adm.RetryAfterSeconds != 59) {
		t.Fatalf("Admit after concurrent release: %+v err=%v", adm, e)
	}
}

func TestAttemptRepoLockOrderBlocksBeforeSamples(t *testing.T) {
	for _, tc := range []struct {
		name, state string
		exp         time.Duration
	}{{"cleanup", "failed", -time.Second}, {"record_failure", "in_flight", time.Minute}} {
		t.Run(tc.name, func(t *testing.T) {
			ctx, db := accessFixture(t)
			repo, base, subject := newAttemptRepoForTest(t, db, DefaultLimitPolicy()), time.Now().UTC().Truncate(time.Microsecond), AccountLimitKey(domain.RoleUnit, "PROP001-DEP101")
			_, err := db.Pool.Exec(ctx, `INSERT INTO account_blocks (subject_digest, stage, blocked_until) VALUES ($1, 'password', $2)`, subject, base.Add(-time.Second))
			mustNoErr(t, err)
			var sampleID int64
			mustNoErr(t, db.Pool.QueryRow(ctx, `INSERT INTO account_limit_samples (subject_digest, stage, state, recorded_at, expires_at) VALUES ($1, 'password', $2, $3, $4) RETURNING sample_id`, subject, tc.state, base.Add(-2*time.Minute), base.Add(tc.exp)).Scan(&sampleID))
			blocker, blockerPID := beginWithPID(t, ctx, db)
			_, err = blocker.Exec(ctx, `SELECT 1 FROM account_blocks WHERE subject_digest = $1 AND stage = 'password' FOR UPDATE`, subject)
			mustNoErr(t, err)
			done := make(chan error, 1)
			go func() {
				if tc.name == "cleanup" {
					_, e := repo.CleanupExpired(ctx, base)
					done <- e
					return
				}
				_, e := repo.RecordFailure(ctx, FailureRequest{SubjectDigest: subject, Stage: StagePassword, ReservationID: sampleID, Now: base})
				done <- e
			}()
			waitBlockedBy(t, ctx, db, blockerPID, "transactionid", 1)
			var locked int
			mustNoErr(t, db.Pool.QueryRow(ctx, `SELECT 1 FROM account_limit_samples WHERE sample_id = $1 FOR UPDATE NOWAIT`, sampleID).Scan(&locked))
			mustNoErr(t, blocker.Rollback(ctx))
			mustNoErr(t, <-done)
			if tc.name == "cleanup" {
				if adm, e := repo.Admit(ctx, AdmitRequest{SourceIP: netip.MustParseAddr("192.0.2.155"), SubjectDigest: subject, Stage: StagePassword, Now: base}); e != nil || !adm.Allowed {
					t.Fatalf("Admit after cleanup: %+v err=%v", adm, e)
				}
			}
		})
	}
}
