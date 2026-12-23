package security

import (
	"bytes"
	"context"
	"crypto/rand"
	"encoding/base64"
	"errors"
	"fmt"
	"os"
	"runtime"
	"strings"
	"sync"
	"testing"
	"time"

	"golang.org/x/crypto/argon2"

	"github.com/Franco-Benites/BH-Lisenhold/backend/internal/identity/application"
	"github.com/Franco-Benites/BH-Lisenhold/backend/internal/identity/domain"
)

const testWait = time.Second

// NewCredentials(workers, queue, maximumWait) constructs the shared work pool.
func TestPasswordVerifiersUseFreshSaltsAndRejectWrongPassword(t *testing.T) {
	c := NewCredentials(2, 4, testWait)
	ctx := context.Background()
	first, err := c.Hash(ctx, []byte("correct horse"))
	if err != nil {
		t.Fatal(err)
	}
	second, err := c.Hash(ctx, []byte("correct horse"))
	if err != nil {
		t.Fatal(err)
	}
	if bytes.Equal(first, second) {
		t.Fatal("reused salt")
	}
	for _, tc := range []struct {
		password string
		want     bool
	}{{"correct horse", true}, {"incorrect", false}} {
		ok, err := c.Verify(ctx, []byte(tc.password), first)
		if err != nil || ok != tc.want {
			t.Errorf("verify %q: %v %v", tc.password, ok, err)
		}
	}
}

// NewUnitPasswordCipher(currentKeyID, keys, purpose) binds ciphertext to purpose.
func TestUnitPasswordCipherBindingRotationAndTampering(t *testing.T) {
	keys := map[string][]byte{"old": bytes.Repeat([]byte{1}, 32), "new": bytes.Repeat([]byte{2}, 32)}
	old := NewUnitPasswordCipher("old", keys, "unit-password")
	current := NewUnitPasswordCipher("new", keys, "unit-password")
	ctx := context.Background()
	owner := domain.AccountID("unit-a")
	a, err := old.Encrypt(ctx, owner, 1, []byte("secret"))
	if err != nil {
		t.Fatal(err)
	}
	b, err := old.Encrypt(ctx, owner, 1, []byte("secret"))
	if err != nil {
		t.Fatal(err)
	}
	if bytes.Equal(a, b) {
		t.Fatal("reused nonce")
	}
	plain, err := current.Decrypt(ctx, owner, 1, a)
	if err != nil || string(plain) != "secret" {
		t.Fatalf("rotation: %q %v", plain, err)
	}
	tampered := append([]byte(nil), a...)
	tampered[len(tampered)-1] ^= 1
	for _, tc := range []struct {
		name    string
		owner   domain.AccountID
		version int
		data    application.EncryptedUnitPassword
	}{
		{"wrong owner", "unit-b", 1, a}, {"wrong version", owner, 2, a}, {"tampered", owner, 1, tampered},
	} {
		t.Run(tc.name, func(t *testing.T) {
			plain, err := current.Decrypt(ctx, tc.owner, tc.version, tc.data)
			if err == nil || len(plain) != 0 {
				t.Fatalf("disclosed plaintext: %q, %v", plain, err)
			}
		})
	}
}

func TestCipherRejectsWrongPurposeAndMissingKeyWithoutDisclosure(t *testing.T) {
	keys := map[string][]byte{"old": bytes.Repeat([]byte{1}, 32)}
	writer := NewUnitPasswordCipher("old", keys, "unit-password")
	wrongPurpose := NewUnitPasswordCipher("old", keys, "other-purpose")
	missing := NewUnitPasswordCipher("new", map[string][]byte{"new": bytes.Repeat([]byte{2}, 32)}, "unit-password")
	ciphertext, err := writer.Encrypt(context.Background(), "unit-a", 1, []byte("secret-value"))
	if err != nil {
		t.Fatal(err)
	}
	for _, tc := range []struct {
		name    string
		decrypt func(context.Context, domain.AccountID, int, application.EncryptedUnitPassword) ([]byte, error)
	}{
		{"purpose", wrongPurpose.Decrypt}, {"missing key", missing.Decrypt},
	} {
		t.Run(tc.name, func(t *testing.T) {
			plain, err := tc.decrypt(context.Background(), "unit-a", 1, ciphertext)
			if err == nil || len(plain) != 0 {
				t.Fatalf("failure disclosed plaintext: %q, %v", plain, err)
			}
			if strings.Contains(err.Error(), "secret-value") || strings.Contains(err.Error(), string(ciphertext)) {
				t.Fatal("error disclosed secret material")
			}
		})
	}
}

// NewPasswordWorkPool exposes Run(ctx, work) for bounded shared password work.
// A work function runs only after admission and its error is propagated.
func TestPasswordWorkPoolCapacityAndRecovery(t *testing.T) {
	pool := NewPasswordWorkPool(1, 1, 100*time.Millisecond)
	entered := make(chan struct{})
	release := make(chan struct{})
	done := make(chan error, 1)
	go func() { done <- pool.Run(context.Background(), func() error { close(entered); <-release; return nil }) }()
	<-entered
	queuedCtx, cancel := context.WithCancel(context.Background())
	queued := make(chan error, 1)
	go func() { queued <- pool.Run(queuedCtx, func() error { t.Error("cancelled work ran"); return nil }) }()
	// WaitQueued is a synchronization hook for observing admission, not a worker.
	if err := pool.WaitQueued(context.Background(), 1); err != nil {
		t.Fatal(err)
	}
	if err := pool.Run(context.Background(), func() error { t.Error("overflow work ran"); return nil }); err == nil {
		t.Error("queue overflow accepted")
	}
	cancel()
	if err := <-queued; !errors.Is(err, context.Canceled) {
		t.Fatalf("cancellation: %v", err)
	}
	timeout := make(chan error, 1)
	go func() {
		timeout <- pool.Run(context.Background(), func() error { t.Error("expired work ran"); return nil })
	}()
	if err := <-timeout; err == nil {
		t.Error("queue wait did not expire")
	}
	close(release)
	if err := <-done; err != nil {
		t.Fatal(err)
	}
	failure := errors.New("worker failure")
	if err := pool.Run(context.Background(), func() error { return failure }); !errors.Is(err, failure) {
		t.Fatalf("worker error: %v", err)
	}
	if err := pool.Run(context.Background(), func() error { return nil }); err != nil {
		t.Fatalf("capacity not recovered: %v", err)
	}
}

func TestPasswordVerifierFormatParametersAndValidation(t *testing.T) {
	c := NewCredentials(1, 1, testWait)
	ctx := context.Background()

	v, err := c.Hash(ctx, []byte("synthetic-unit-pass"))
	if err != nil {
		t.Fatal(err)
	}
	encoded := string(v)
	if !strings.HasPrefix(encoded, "$argon2id$v=19$m=19456,t=2,p=1$") {
		t.Fatalf("unexpected verifier prefix: %q", encoded)
	}
	if strings.ContainsAny(encoded, " \t\r\n") {
		t.Fatalf("verifier contains whitespace: %q", encoded)
	}
	parts := strings.Split(encoded, "$")
	if len(parts) != 6 || parts[4] == "" || parts[5] == "" {
		t.Fatalf("unexpected verifier structure: %q", encoded)
	}
	salt, err := base64.RawStdEncoding.DecodeString(parts[4])
	if err != nil || len(salt) != 16 {
		t.Fatalf("unexpected salt encoding or length: len=%d err=%v", len(salt), err)
	}
	hash, err := base64.RawStdEncoding.DecodeString(parts[5])
	if err != nil || len(hash) != 32 {
		t.Fatalf("unexpected hash encoding or length: len=%d err=%v", len(hash), err)
	}

	if _, err := c.Hash(ctx, nil); !errors.Is(err, ErrInvalidPassword) {
		t.Fatalf("empty password hash: %v", err)
	}
	if ok, err := c.Verify(ctx, nil, v); err != nil || ok {
		t.Fatalf("empty password verify: ok=%v err=%v", ok, err)
	}

	// Verify honors higher cost parameters encoded in an existing verifier.
	customSalt := make([]byte, 16)
	if _, err := rand.Read(customSalt); err != nil {
		t.Fatal(err)
	}
	customDigest := argon2.IDKey([]byte("higher-cost-pass"), customSalt, 3, 20480, 1, 32)
	higherCost := application.PasswordVerifier(fmt.Sprintf(
		"$argon2id$v=19$m=20480,t=3,p=1$%s$%s",
		base64.RawStdEncoding.EncodeToString(customSalt),
		base64.RawStdEncoding.EncodeToString(customDigest),
	))
	ok, err := c.Verify(ctx, []byte("higher-cost-pass"), higherCost)
	if err != nil || !ok {
		t.Fatalf("higher cost verify: ok=%v err=%v", ok, err)
	}
	ok, err = c.Verify(ctx, []byte("wrong-pass"), higherCost)
	if err != nil || ok {
		t.Fatalf("higher cost wrong password: ok=%v err=%v", ok, err)
	}

	malformed := []string{
		"",
		"   ",
		"$bcrypt$v=19$m=19456,t=2,p=1$AAAA$BBBB",
		"$argon2id$v=18$m=19456,t=2,p=1$AAAA$BBBB",
		"$argon2id$v=19$m=19456,t=2,p=1$invalid!$BBBB",
		"$argon2id$v=19$m=19456,t=2,p=1$AAAAAAAAAAAAAAAAAAAAAA$BBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBB$extra",
		"$argon2id$v=19$m=0,t=2,p=1$AAAAAAAAAAAAAAAAAAAAAA$BBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBB",
		"$argon2id$v=19$m=19456x,t=2,p=1$AAAAAAAAAAAAAAAAAAAAAA$BBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBB",
		"$argon2id$v=19$m=4,t=2,p=1$AAAAAAAAAAAAAAAAAAAAAA$BBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBB",
		"$argon2id$v=19$m=19456,t=2,p=1$AAAA$BBBB",
		encoded + "\n",
	}
	for _, raw := range malformed {
		ok, err := c.Verify(ctx, []byte("synthetic-unit-pass"), application.PasswordVerifier(raw))
		if err == nil || ok {
			t.Errorf("malformed verifier accepted or unrejected %q: ok=%v err=%v", raw, ok, err)
		}
	}
}

func TestTOTPSecretCipherBindingRotationAndCrossKindIsolation(t *testing.T) {
	keys := map[string][]byte{
		"k1": bytes.Repeat([]byte{0x11}, 32),
		"k2": bytes.Repeat([]byte{0x22}, 32),
	}
	oldSeedCipher := NewTOTPSecretCipher("k1", keys, "totp-seed")
	newSeedCipher := NewTOTPSecretCipher("k2", keys, "totp-seed")
	wrongPurpose := NewTOTPSecretCipher("k2", keys, "other-seed")
	// Even with identical key bytes and purpose string, owner kind separation must block cross-decryption.
	samePurposeUnit := NewUnitPasswordCipher("k2", keys, "totp-seed")

	ctx := context.Background()
	adminID := domain.AdministratorID("admin-1")
	seed := []byte("SYNTHETIC-TOTP-SEED-BYTES")

	a, err := oldSeedCipher.Encrypt(ctx, adminID, 1, seed)
	if err != nil {
		t.Fatal(err)
	}
	b, err := oldSeedCipher.Encrypt(ctx, adminID, 1, seed)
	if err != nil {
		t.Fatal(err)
	}
	if bytes.Equal(a, b) {
		t.Fatal("reused nonce for TOTP seed")
	}

	// Mutating caller's key map after construction must not affect cipher operations.
	keys["k1"][0] ^= 0xff
	delete(keys, "k1")

	plain, err := newSeedCipher.Decrypt(ctx, adminID, 1, a)
	if err != nil || !bytes.Equal(plain, seed) {
		t.Fatalf("rotation decrypt failed: %q %v", plain, err)
	}

	tamperedTag := append([]byte(nil), a...)
	tamperedTag[len(tamperedTag)-1] ^= 1
	tamperedHeader := append([]byte(nil), a...)
	tamperedHeader[0] ^= 1
	// Swap key ID header byte from "k1" to "k2" (both keys exist in newSeedCipher).
	swappedKeyID := append([]byte(nil), a...)
	swappedKeyID[3] = '2'

	for _, tc := range []struct {
		name string
		fn   func() ([]byte, error)
	}{
		{"wrong admin", func() ([]byte, error) { return newSeedCipher.Decrypt(ctx, "admin-2", 1, a) }},
		{"wrong generation", func() ([]byte, error) { return newSeedCipher.Decrypt(ctx, adminID, 2, a) }},
		{"wrong purpose", func() ([]byte, error) { return wrongPurpose.Decrypt(ctx, adminID, 1, a) }},
		{"cross owner kind", func() ([]byte, error) { return samePurposeUnit.Decrypt(ctx, domain.AccountID(adminID), 1, a) }},
		{"tampered tag", func() ([]byte, error) { return newSeedCipher.Decrypt(ctx, adminID, 1, tamperedTag) }},
		{"tampered format", func() ([]byte, error) { return newSeedCipher.Decrypt(ctx, adminID, 1, tamperedHeader) }},
		{"swapped key id", func() ([]byte, error) { return newSeedCipher.Decrypt(ctx, adminID, 1, swappedKeyID) }},
		{"truncated", func() ([]byte, error) { return newSeedCipher.Decrypt(ctx, adminID, 1, a[:3]) }},
	} {
		t.Run(tc.name, func(t *testing.T) {
			out, err := tc.fn()
			if err == nil || len(out) != 0 {
				t.Fatalf("disclosed seed: %q %v", out, err)
			}
			if strings.Contains(err.Error(), string(seed)) {
				t.Fatal("error disclosed plaintext seed")
			}
		})
	}
}

func TestCipherRejectsAmbiguousAADBoundariesAndInvalidConfig(t *testing.T) {
	ctx := context.Background()
	keys := map[string][]byte{"k1": bytes.Repeat([]byte{0x33}, 32)}
	c1 := NewUnitPasswordCipher("k1", keys, "a:b")
	c2 := NewUnitPasswordCipher("k1", keys, "a")

	ct, err := c1.Encrypt(ctx, "c", 1, []byte("boundary-secret"))
	if err != nil {
		t.Fatal(err)
	}
	if plain, err := c2.Decrypt(ctx, "b:c", 1, ct); err == nil || len(plain) != 0 {
		t.Fatalf("ambiguous AAD allowed decryption: %q %v", plain, err)
	}

	if _, err := c1.Encrypt(ctx, "", 1, []byte("secret")); err == nil {
		t.Fatal("accepted empty owner ID")
	}
	if _, err := c1.Encrypt(ctx, "unit-a", 0, []byte("secret")); err == nil {
		t.Fatal("accepted zero version")
	}
	if _, err := c1.Encrypt(ctx, "unit-a", 1, nil); err == nil {
		t.Fatal("accepted empty plaintext")
	}

	cancelled, cancel := context.WithCancel(ctx)
	cancel()
	if _, err := c1.Encrypt(cancelled, "unit-a", 1, []byte("secret")); !errors.Is(err, context.Canceled) {
		t.Fatalf("cancelled encrypt: %v", err)
	}
	if _, err := c1.Decrypt(cancelled, "unit-a", 1, ct); !errors.Is(err, context.Canceled) {
		t.Fatalf("cancelled decrypt: %v", err)
	}

	invalidCiphers := []*UnitPasswordCipher{
		NewUnitPasswordCipher("missing", keys, "unit-password"),
		NewUnitPasswordCipher("k1", map[string][]byte{"k1": bytes.Repeat([]byte{1}, 16)}, "unit-password"),
		NewUnitPasswordCipher("k1", keys, "   "),
		NewUnitPasswordCipher("", keys, "unit-password"),
	}
	for i, bad := range invalidCiphers {
		if _, err := bad.Encrypt(ctx, "unit-a", 1, []byte("secret")); !errors.Is(err, ErrInvalidCipherConfig) {
			t.Errorf("case %d encrypt: got %v, want ErrInvalidCipherConfig", i, err)
		}
		if _, err := bad.Decrypt(ctx, "unit-a", 1, ct); !errors.Is(err, ErrInvalidCipherConfig) {
			t.Errorf("case %d decrypt: got %v, want ErrInvalidCipherConfig", i, err)
		}
	}
}

func TestSharedPoolBoundsHashAndVerifyAndMapsCapacityError(t *testing.T) {
	pool := NewPasswordWorkPool(1, 0, 50*time.Millisecond)
	creds := NewCredentialsWithPool(pool)
	ctx := context.Background()

	verifier, err := creds.Hash(ctx, []byte("initial-secret"))
	if err != nil {
		t.Fatal(err)
	}

	entered := make(chan struct{})
	release := make(chan struct{})
	done := make(chan error, 1)
	go func() {
		done <- pool.Run(ctx, func() error {
			close(entered)
			<-release
			return nil
		})
	}()
	<-entered

	// Zero-length queue must reject both Hash and Verify immediately with ErrPasswordCapacity.
	if _, err := creds.Hash(ctx, []byte("new-secret")); !errors.Is(err, ErrPasswordCapacity) {
		t.Fatalf("saturated Hash: got %v, want ErrPasswordCapacity", err)
	}
	if ok, err := creds.Verify(ctx, []byte("initial-secret"), verifier); ok || !errors.Is(err, ErrPasswordCapacity) {
		t.Fatalf("saturated Verify: ok=%v err=%v, want ErrPasswordCapacity", ok, err)
	}

	close(release)
	if err := <-done; err != nil {
		t.Fatal(err)
	}

	// Capacity recovers after the active job completes.
	if ok, err := creds.Verify(ctx, []byte("initial-secret"), verifier); err != nil || !ok {
		t.Fatalf("recovered Verify: ok=%v err=%v", ok, err)
	}
}

func TestPasswordWorkPoolHoldsSlotUntilCancelledWorkReturnsAndRecoversFromPanic(t *testing.T) {
	pool := NewPasswordWorkPool(1, 0, 50*time.Millisecond)
	entered := make(chan struct{})
	release := make(chan struct{})
	runCtx, cancel := context.WithCancel(context.Background())
	done := make(chan error, 1)

	go func() {
		done <- pool.Run(runCtx, func() error {
			close(entered)
			<-release
			return nil
		})
	}()
	<-entered

	// Cancelling while work is running must NOT release the slot early.
	cancel()
	if err := pool.Run(context.Background(), func() error {
		t.Error("second job ran while cancelled first job still held slot")
		return nil
	}); !errors.Is(err, ErrPasswordCapacity) {
		t.Fatalf("expected ErrPasswordCapacity while running job holds slot, got %v", err)
	}

	close(release)
	if err := <-done; err != nil {
		t.Fatalf("running job returned unexpected error: %v", err)
	}

	// Panic inside work must still release the slot.
	func() {
		defer func() {
			if recover() == nil {
				t.Fatal("expected panic to propagate")
			}
		}()
		_ = pool.Run(context.Background(), func() error { panic("boom") })
	}()
	if err := pool.Run(context.Background(), func() error { return nil }); err != nil {
		t.Fatalf("capacity not recovered after panic: %v", err)
	}
}

func TestPasswordWorkPoolTimeoutReturnsCapacityErrorAndRejectsInvalidConfig(t *testing.T) {
	pool := NewPasswordWorkPool(1, 1, 30*time.Millisecond)
	entered := make(chan struct{})
	release := make(chan struct{})
	done := make(chan error, 1)
	go func() {
		done <- pool.Run(context.Background(), func() error {
			close(entered)
			<-release
			return nil
		})
	}()
	<-entered

	err := pool.Run(context.Background(), func() error {
		t.Error("timed-out work ran")
		return nil
	})
	if !errors.Is(err, ErrPasswordCapacity) {
		t.Fatalf("queue wait timeout: got %v, want ErrPasswordCapacity", err)
	}
	close(release)
	if err := <-done; err != nil {
		t.Fatal(err)
	}

	waitCtx, cancel := context.WithCancel(context.Background())
	cancel()
	if err := pool.WaitQueued(waitCtx, 1); !errors.Is(err, context.Canceled) {
		t.Fatalf("cancelled WaitQueued: %v", err)
	}

	for i, bad := range []*PasswordWorkPool{
		NewPasswordWorkPool(0, 1, time.Second),
		NewPasswordWorkPool(1, -1, time.Second),
		NewPasswordWorkPool(1, 1, 0),
	} {
		if err := bad.Run(context.Background(), func() error { return nil }); !errors.Is(err, ErrInvalidPoolConfig) {
			t.Errorf("invalid pool %d: got %v, want ErrInvalidPoolConfig", i, err)
		}
	}
	if err := pool.Run(context.Background(), nil); !errors.Is(err, ErrInvalidWork) {
		t.Fatalf("nil work: got %v, want ErrInvalidWork", err)
	}
	cancelled, cancel2 := context.WithCancel(context.Background())
	cancel2()
	if err := pool.Run(cancelled, func() error { t.Error("pre-cancelled work ran"); return nil }); !errors.Is(err, context.Canceled) {
		t.Fatalf("pre-cancelled run: %v", err)
	}
}

func TestPasswordWorkPoolPromotesQueuedWaitersInOrder(t *testing.T) {
	pool := NewPasswordWorkPool(1, 2, time.Second)
	creds := NewCredentialsWithPool(pool)
	if creds.Pool() != pool {
		t.Fatal("Pool() did not return the shared pool")
	}

	entered := make(chan struct{})
	release := make(chan struct{})
	done := make(chan error, 3)
	order := make(chan int, 2)

	go func() {
		done <- pool.Run(context.Background(), func() error {
			close(entered)
			<-release
			return nil
		})
	}()
	<-entered

	go func() {
		done <- pool.Run(context.Background(), func() error {
			order <- 1
			return nil
		})
	}()
	if err := pool.WaitQueued(context.Background(), 1); err != nil {
		t.Fatal(err)
	}

	go func() {
		done <- pool.Run(context.Background(), func() error {
			order <- 2
			return nil
		})
	}()
	if err := pool.WaitQueued(context.Background(), 2); err != nil {
		t.Fatal(err)
	}

	close(release)
	for i := 0; i < 3; i++ {
		if err := <-done; err != nil {
			t.Fatalf("job failed: %v", err)
		}
	}
	if first, second := <-order, <-order; first != 1 || second != 2 {
		t.Fatalf("unexpected FIFO order: got [%d, %d], want [1, 2]", first, second)
	}
}

func TestPasswordWorkPoolRejectsSlotHandedOffAtOrAfterDeadline(t *testing.T) {
	for _, tc := range []struct {
		name  string
		delay time.Duration
	}{
		{"at exact deadline", 5 * time.Second},
		{"after deadline", 5*time.Second + time.Nanosecond},
	} {
		t.Run(tc.name, func(t *testing.T) {
			base := time.Date(2026, 12, 21, 7, 0, 0, 0, time.UTC)
			var clockMu sync.Mutex
			now := base
			pool := NewPasswordWorkPool(1, 2, 5*time.Second)
			pool.now = func() time.Time {
				clockMu.Lock()
				defer clockMu.Unlock()
				return now
			}
			advanceTo := func(ts time.Time) {
				clockMu.Lock()
				now = ts
				clockMu.Unlock()
			}

			entered := make(chan struct{})
			release := make(chan struct{})
			runningCtx, cancelRunning := context.WithCancel(context.Background())
			runningDone := make(chan error, 1)

			go func() {
				runningDone <- pool.Run(runningCtx, func() error {
					close(entered)
					<-release
					return nil
				})
			}()
			<-entered

			expiredRan := false
			expiredDone := make(chan error, 1)
			go func() {
				expiredDone <- pool.Run(context.Background(), func() error {
					expiredRan = true
					return nil
				})
			}()
			if err := pool.WaitQueued(context.Background(), 1); err != nil {
				t.Fatal(err)
			}

			// Move the clock to (or past) the waiter's queue deadline before enqueueing the valid successor.
			advanceTo(base.Add(tc.delay))

			validRan := false
			validDone := make(chan error, 1)
			go func() {
				validDone <- pool.Run(context.Background(), func() error {
					validRan = true
					return nil
				})
			}()
			if err := pool.WaitQueued(context.Background(), 2); err != nil {
				t.Fatal(err)
			}

			// Cancelling the running job must NOT release its slot before the callback returns.
			cancelRunning()
			if err := pool.Run(context.Background(), func() error {
				t.Error("overflow job ran while cancelled running job still held the slot")
				return nil
			}); !errors.Is(err, ErrPasswordCapacity) {
				t.Fatalf("expected ErrPasswordCapacity while queue is full and running job has not returned, got %v", err)
			}

			close(release)
			if err := <-runningDone; err != nil {
				t.Fatalf("running job failed: %v", err)
			}
			if err := <-expiredDone; !errors.Is(err, ErrPasswordCapacity) {
				t.Fatalf("expired waiter: got %v, want ErrPasswordCapacity", err)
			}
			if expiredRan {
				t.Fatal("expired waiter callback executed after deadline")
			}
			if err := <-validDone; err != nil {
				t.Fatalf("valid queued waiter failed: %v", err)
			}
			if !validRan {
				t.Fatal("valid queued waiter did not run after expired waiter returned its slot")
			}

			// Subsequent non-queued work must also be able to use the recovered slot.
			nextRan := false
			if err := pool.Run(context.Background(), func() error {
				nextRan = true
				return nil
			}); err != nil || !nextRan {
				t.Fatalf("subsequent valid job: ran=%v err=%v", nextRan, err)
			}
		})
	}
}

// TestConcurrentPasswordCapacityProbe measures the same production Argon2id
// parameters used by sign-in and password-history checks. It is opt-in because
// the result depends on the deployment's CPU and memory limits.
func TestConcurrentPasswordCapacityProbe(t *testing.T) {
	if os.Getenv("IDENTITY_CAPACITY_PROBE") != "1" {
		t.Skip("set IDENTITY_CAPACITY_PROBE=1 to measure password work")
	}
	ctx, cancel := context.WithTimeout(context.Background(), time.Minute)
	defer cancel()
	credentials := NewCredentials(2, 8, 20*time.Second)
	passwords := []string{"current synthetic password", "retired synthetic one", "retired synthetic two"}
	verifiers := make([]application.PasswordVerifier, len(passwords))
	for i, password := range passwords {
		var err error
		verifiers[i], err = credentials.Hash(ctx, []byte(password))
		if err != nil {
			t.Fatal(err)
		}
		defer clear(verifiers[i])
	}

	runtime.GC()
	var initial runtime.MemStats
	runtime.ReadMemStats(&initial)
	type memorySample struct{ heap, sys uint64 }
	samples := make(chan memorySample, 1)
	stop := make(chan struct{})
	go func() {
		ticker := time.NewTicker(2 * time.Millisecond)
		defer ticker.Stop()
		peak := memorySample{initial.HeapAlloc, initial.Sys}
		for {
			select {
			case <-ticker.C:
				var m runtime.MemStats
				runtime.ReadMemStats(&m)
				if m.HeapAlloc > peak.heap {
					peak.heap = m.HeapAlloc
				}
				if m.Sys > peak.sys {
					peak.sys = m.Sys
				}
			case <-stop:
				samples <- peak
				return
			}
		}
	}()
	type result struct {
		kind    string
		elapsed time.Duration
		err     error
	}
	start := make(chan struct{})
	results := make(chan result, 4)
	for i := 0; i < 4; i++ {
		history := i >= 2
		go func() {
			<-start
			began := time.Now()
			kind := "sign-in verification"
			var failure error
			if history {
				kind = "full password history"
				for _, verifier := range verifiers {
					matched, err := credentials.Verify(ctx, []byte("new synthetic password"), verifier)
					if err != nil || matched {
						failure = fmt.Errorf("history verification: matched=%v err=%v", matched, err)
						break
					}
				}
			} else {
				matched, err := credentials.Verify(ctx, []byte(passwords[0]), verifiers[0])
				if err != nil || !matched {
					failure = fmt.Errorf("sign-in verification: matched=%v err=%v", matched, err)
				}
			}
			results <- result{kind, time.Since(began), failure}
		}()
	}
	close(start)
	for i := 0; i < 4; i++ {
		r := <-results
		t.Logf("%s latency=%s", r.kind, r.elapsed)
		if r.err != nil {
			t.Error(r.err)
		}
	}
	close(stop)
	peak := <-samples
	t.Logf("workers=2 queue=8 peak_heap_alloc_bytes=%d peak_go_sys_bytes=%d", peak.heap, peak.sys)
}

func TestUnitPasswordBackupRestoreRequiresMatchingKeyVersions(t *testing.T) {
	ctx := context.Background()
	oldKey := bytes.Repeat([]byte{1}, 32)
	newKey := bytes.Repeat([]byte{2}, 32)
	old := NewUnitPasswordCipher("old", map[string][]byte{"old": oldKey}, "unit-password")
	rotated := NewUnitPasswordCipher("new", map[string][]byte{"old": oldKey, "new": newKey}, "unit-password")
	withoutOld := NewUnitPasswordCipher("new", map[string][]byte{"new": newKey}, "unit-password")
	backup, err := old.Encrypt(ctx, "unit-a", 3, []byte("synthetic backup password"))
	if err != nil {
		t.Fatal(err)
	}
	plain, err := rotated.Decrypt(ctx, "unit-a", 3, backup)
	if err != nil || string(plain) != "synthetic backup password" {
		t.Fatalf("restore with retained key failed: %v", err)
	}
	clear(plain)
	plain, err = withoutOld.Decrypt(ctx, "unit-a", 3, backup)
	if err == nil || len(plain) != 0 {
		t.Fatal("restore without the backup key disclosed plaintext")
	}
	current, err := rotated.Encrypt(ctx, "unit-a", 4, []byte("synthetic current password"))
	if err != nil {
		t.Fatal(err)
	}
	plain, err = old.Decrypt(ctx, "unit-a", 4, current)
	if err == nil || len(plain) != 0 {
		t.Fatal("old key unexpectedly restored the rotated credential")
	}
}
