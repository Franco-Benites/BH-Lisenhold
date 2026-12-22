// Package security implements password verification, authenticated encryption,
// and bounded cryptographic work admission for identity and access.
package security

import (
	"bytes"
	"context"
	"crypto/aes"
	"crypto/cipher"
	"crypto/rand"
	"crypto/subtle"
	"encoding/base64"
	"encoding/binary"
	"errors"
	"fmt"
	"math"
	"strconv"
	"strings"
	"sync"
	"time"
	"unicode"

	"golang.org/x/crypto/argon2"

	"github.com/Franco-Benites/BH-Lisenhold/backend/internal/identity/application"
	"github.com/Franco-Benites/BH-Lisenhold/backend/internal/identity/domain"
)

const (
	argon2MemoryKiB   uint32 = 19 * 1024 // 19 MiB
	argon2Iterations  uint32 = 2
	argon2Parallelism uint8  = 1
	argon2SaltBytes          = 16
	argon2KeyBytes    uint32 = 32

	maxArgon2MemoryKiB   uint32 = 1 << 20 // 1 GiB
	maxArgon2Iterations  uint32 = 64
	maxArgon2Parallelism uint8  = 16
	minArgon2SaltBytes          = 8
	minArgon2KeyBytes           = 16

	cipherEnvelopeVersion byte = 0x01
	aes256KeyBytes             = 32
	maxKeyIDBytes              = 255

	ownerKindUnitAccount   = "unit_account"
	ownerKindAdministrator = "administrator"
)

var (
	// ErrPasswordCapacity indicates that the shared Argon2id work pool rejected
	// a request due to queue overflow or wait timeout. HTTP handlers translate
	// this error to 503 identity_unavailable.
	ErrPasswordCapacity    = errors.New("identity_unavailable")
	ErrInvalidPoolConfig   = errors.New("invalid password work pool configuration")
	ErrInvalidWork         = errors.New("invalid password work callback")
	ErrInvalidPassword     = errors.New("invalid password")
	ErrInvalidVerifier     = errors.New("invalid password verifier")
	ErrInvalidCipherConfig = errors.New("invalid cipher configuration")
	ErrInvalidCipherInput  = errors.New("invalid cipher input")
	ErrMissingKey          = errors.New("encryption key unavailable")
	ErrDecryptionFailed    = errors.New("decryption failed")
)

var (
	_ application.PasswordCredentials = (*Credentials)(nil)
	_ application.UnitPasswordCipher  = (*UnitPasswordCipher)(nil)
)

// PasswordWorkPool bounds concurrent Argon2id operations across a server process
// using a FIFO waiting queue with explicit wait timeout and cancellation.
type PasswordWorkPool struct {
	workers int
	queue   int
	maxWait time.Duration
	invalid bool
	now     func() time.Time

	mu      sync.Mutex
	active  int
	waiters []*poolWaiter
	changed chan struct{}
}

type poolWaiter struct {
	ready    chan struct{}
	deadline time.Time
}

// NewPasswordWorkPool constructs a bounded work pool. Invalid parameters yield
// a pool that fails closed with ErrInvalidPoolConfig on use.
func NewPasswordWorkPool(workers, queue int, maxWait time.Duration) *PasswordWorkPool {
	p := &PasswordWorkPool{
		workers: workers,
		queue:   queue,
		maxWait: maxWait,
		now:     time.Now,
		changed: make(chan struct{}),
	}
	if workers < 1 || queue < 0 || maxWait <= 0 {
		p.invalid = true
	}
	return p
}

func (p *PasswordWorkPool) currentTime() time.Time {
	if p.now == nil {
		return time.Now()
	}
	return p.now()
}

// Run admits work before executing it. Pending waits stop on cancellation or
// timeout and return without calling work. Once running, a worker holds its
// active slot until work returns, even if ctx is cancelled or work panics.
func (p *PasswordWorkPool) Run(ctx context.Context, work func() error) error {
	if p == nil || p.invalid {
		return ErrInvalidPoolConfig
	}
	if work == nil {
		return ErrInvalidWork
	}
	if err := ctx.Err(); err != nil {
		return err
	}

	p.mu.Lock()
	if p.active < p.workers && len(p.waiters) == 0 {
		p.active++
		p.mu.Unlock()
		return p.execute(work)
	}
	if len(p.waiters) >= p.queue {
		p.mu.Unlock()
		return ErrPasswordCapacity
	}
	enqueuedAt := p.currentTime()
	w := &poolWaiter{
		ready:    make(chan struct{}),
		deadline: enqueuedAt.Add(p.maxWait),
	}
	timer := time.NewTimer(p.maxWait)
	defer timer.Stop()
	p.waiters = append(p.waiters, w)
	p.broadcastLocked()
	p.mu.Unlock()

	select {
	case <-w.ready:
		if !p.currentTime().Before(w.deadline) {
			p.release()
			return ErrPasswordCapacity
		}
		if err := ctx.Err(); err != nil {
			p.release()
			return err
		}
		if !timer.Stop() {
			select {
			case <-timer.C:
				p.release()
				return ErrPasswordCapacity
			default:
			}
		}
		return p.execute(work)
	case <-ctx.Done():
		return p.cancelWaiter(w, ctx.Err())
	case <-timer.C:
		return p.cancelWaiter(w, ErrPasswordCapacity)
	}
}

// WaitQueued blocks until at least count callers are waiting in the queue or
// ctx is cancelled. It is a synchronization hook and never consumes capacity.
func (p *PasswordWorkPool) WaitQueued(ctx context.Context, count int) error {
	if p == nil || p.invalid {
		return ErrInvalidPoolConfig
	}
	if count <= 0 {
		return nil
	}
	for {
		p.mu.Lock()
		if len(p.waiters) >= count {
			p.mu.Unlock()
			return nil
		}
		ch := p.changed
		p.mu.Unlock()

		select {
		case <-ch:
		case <-ctx.Done():
			return ctx.Err()
		}
	}
}

func (p *PasswordWorkPool) execute(work func() error) error {
	defer p.release()
	return work()
}

func (p *PasswordWorkPool) release() {
	p.mu.Lock()
	if len(p.waiters) > 0 {
		next := p.popWaiterLocked(0)
		p.mu.Unlock()
		close(next.ready)
		return
	}
	p.active--
	p.mu.Unlock()
}

func (p *PasswordWorkPool) cancelWaiter(w *poolWaiter, err error) error {
	p.mu.Lock()
	for i, candidate := range p.waiters {
		if candidate == w {
			p.popWaiterLocked(i)
			p.mu.Unlock()
			return err
		}
	}
	p.mu.Unlock()
	// The waiter already received an active slot concurrently; release it without running work.
	p.release()
	return err
}

func (p *PasswordWorkPool) popWaiterLocked(index int) *poolWaiter {
	w := p.waiters[index]
	copy(p.waiters[index:], p.waiters[index+1:])
	p.waiters[len(p.waiters)-1] = nil
	p.waiters = p.waiters[:len(p.waiters)-1]
	p.broadcastLocked()
	return w
}

func (p *PasswordWorkPool) broadcastLocked() {
	close(p.changed)
	p.changed = make(chan struct{})
}

// Credentials hashes and verifies passwords with Argon2id through a shared
// bounded work pool. Administrators store only the resulting verifier.
type Credentials struct {
	pool *PasswordWorkPool
}

// NewCredentials constructs Credentials backed by a dedicated work pool.
func NewCredentials(workers, queue int, maxWait time.Duration) *Credentials {
	return NewCredentialsWithPool(NewPasswordWorkPool(workers, queue, maxWait))
}

// NewCredentialsWithPool constructs Credentials backed by an existing shared pool.
func NewCredentialsWithPool(pool *PasswordWorkPool) *Credentials {
	return &Credentials{pool: pool}
}

// Pool returns the underlying work pool used by all Argon2id operations.
func (c *Credentials) Pool() *PasswordWorkPool {
	if c == nil {
		return nil
	}
	return c.pool
}

// Hash derives a salted Argon2id PHC verifier using the approved baseline
// parameters (19 MiB, 2 iterations, 1 lane).
func (c *Credentials) Hash(ctx context.Context, password []byte) (application.PasswordVerifier, error) {
	if len(password) == 0 {
		return nil, ErrInvalidPassword
	}
	if c == nil || c.pool == nil {
		return nil, ErrInvalidPoolConfig
	}

	var encoded application.PasswordVerifier
	err := c.pool.Run(ctx, func() error {
		salt := make([]byte, argon2SaltBytes)
		if _, err := rand.Read(salt); err != nil {
			return errors.New("random salt generation failed")
		}
		derived := argon2.IDKey(password, salt, argon2Iterations, argon2MemoryKiB, argon2Parallelism, argon2KeyBytes)
		defer clear(derived)

		formatted := fmt.Sprintf(
			"$argon2id$v=%d$m=%d,t=%d,p=%d$%s$%s",
			argon2.Version,
			argon2MemoryKiB,
			argon2Iterations,
			argon2Parallelism,
			base64.RawStdEncoding.EncodeToString(salt),
			base64.RawStdEncoding.EncodeToString(derived),
		)
		encoded = application.PasswordVerifier(formatted)
		return nil
	})
	if err != nil {
		return nil, err
	}
	return encoded, nil
}

// Verify checks password against the algorithm and cost parameters recorded in
// verifier, sharing the same bounded pool for both sign-in and reuse checks.
func (c *Credentials) Verify(ctx context.Context, password []byte, verifier application.PasswordVerifier) (bool, error) {
	if c == nil || c.pool == nil {
		return false, ErrInvalidPoolConfig
	}
	if err := ctx.Err(); err != nil {
		return false, err
	}
	params, salt, expected, err := parseArgon2idVerifier(verifier)
	if err != nil {
		return false, err
	}
	if len(password) == 0 {
		return false, nil
	}

	var match bool
	err = c.pool.Run(ctx, func() error {
		derived := argon2.IDKey(password, salt, params.iterations, params.memoryKiB, params.parallelism, uint32(len(expected)))
		defer clear(derived)
		match = subtle.ConstantTimeCompare(derived, expected) == 1
		return nil
	})
	if err != nil {
		return false, err
	}
	return match, nil
}

type argon2Params struct {
	memoryKiB   uint32
	iterations  uint32
	parallelism uint8
}

func parseArgon2idVerifier(raw application.PasswordVerifier) (argon2Params, []byte, []byte, error) {
	s := string(raw)
	if s == "" || strings.IndexFunc(s, unicode.IsSpace) >= 0 {
		return argon2Params{}, nil, nil, ErrInvalidVerifier
	}
	parts := strings.Split(s, "$")
	if len(parts) != 6 || parts[0] != "" || parts[1] != "argon2id" || parts[2] != fmt.Sprintf("v=%d", argon2.Version) {
		return argon2Params{}, nil, nil, ErrInvalidVerifier
	}
	paramParts := strings.Split(parts[3], ",")
	if len(paramParts) != 3 {
		return argon2Params{}, nil, nil, ErrInvalidVerifier
	}
	mem, ok := parsePrefixedUint(paramParts[0], "m=")
	if !ok {
		return argon2Params{}, nil, nil, ErrInvalidVerifier
	}
	iter, ok := parsePrefixedUint(paramParts[1], "t=")
	if !ok {
		return argon2Params{}, nil, nil, ErrInvalidVerifier
	}
	par, ok := parsePrefixedUint(paramParts[2], "p=")
	if !ok {
		return argon2Params{}, nil, nil, ErrInvalidVerifier
	}
	if par < 1 || par > uint64(maxArgon2Parallelism) {
		return argon2Params{}, nil, nil, ErrInvalidVerifier
	}
	if iter < 1 || iter > uint64(maxArgon2Iterations) {
		return argon2Params{}, nil, nil, ErrInvalidVerifier
	}
	if mem < 8*par || mem > uint64(maxArgon2MemoryKiB) {
		return argon2Params{}, nil, nil, ErrInvalidVerifier
	}
	salt, err := base64.RawStdEncoding.Strict().DecodeString(parts[4])
	if err != nil || len(salt) < minArgon2SaltBytes {
		return argon2Params{}, nil, nil, ErrInvalidVerifier
	}
	expected, err := base64.RawStdEncoding.Strict().DecodeString(parts[5])
	if err != nil || len(expected) < minArgon2KeyBytes || uint64(len(expected)) > math.MaxUint32 {
		return argon2Params{}, nil, nil, ErrInvalidVerifier
	}
	return argon2Params{
		memoryKiB:   uint32(mem),
		iterations:  uint32(iter),
		parallelism: uint8(par),
	}, salt, expected, nil
}

func parsePrefixedUint(field, prefix string) (uint64, bool) {
	if !strings.HasPrefix(field, prefix) {
		return 0, false
	}
	digits := strings.TrimPrefix(field, prefix)
	if digits == "" || (len(digits) > 1 && digits[0] == '0') {
		return 0, false
	}
	for i := 0; i < len(digits); i++ {
		if digits[i] < '0' || digits[i] > '9' {
			return 0, false
		}
	}
	value, err := strconv.ParseUint(digits, 10, 32)
	if err != nil {
		return 0, false
	}
	return value, true
}

type aeadCipher struct {
	currentKeyID string
	purpose      string
	ownerKind    string
	aeads        map[string]cipher.AEAD
	invalid      bool
}

func newAEADCipher(currentKeyID string, keys map[string][]byte, purpose, ownerKind string) aeadCipher {
	c := aeadCipher{
		currentKeyID: currentKeyID,
		purpose:      purpose,
		ownerKind:    ownerKind,
		aeads:        make(map[string]cipher.AEAD, len(keys)),
	}
	if !isValidIdentifier(currentKeyID, maxKeyIDBytes) || !isValidIdentifier(purpose, math.MaxInt32) || !isValidIdentifier(ownerKind, math.MaxInt32) {
		c.invalid = true
		return c
	}
	for id, key := range keys {
		if !isValidIdentifier(id, maxKeyIDBytes) || len(key) != aes256KeyBytes {
			c.invalid = true
			return c
		}
		block, err := aes.NewCipher(bytes.Clone(key))
		if err != nil {
			c.invalid = true
			return c
		}
		gcm, err := cipher.NewGCM(block)
		if err != nil {
			c.invalid = true
			return c
		}
		c.aeads[id] = gcm
	}
	if _, ok := c.aeads[currentKeyID]; !ok {
		c.invalid = true
	}
	return c
}

func (c *aeadCipher) encrypt(ctx context.Context, ownerID string, version int64, plaintext []byte) ([]byte, error) {
	if err := ctx.Err(); err != nil {
		return nil, err
	}
	if c == nil || c.invalid {
		return nil, ErrInvalidCipherConfig
	}
	if ownerID == "" || version <= 0 || len(plaintext) == 0 {
		return nil, ErrInvalidCipherInput
	}
	gcm, ok := c.aeads[c.currentKeyID]
	if !ok {
		return nil, ErrMissingKey
	}
	nonce := make([]byte, gcm.NonceSize())
	if _, err := rand.Read(nonce); err != nil {
		return nil, errors.New("nonce generation failed")
	}

	aad := encodeCipherAAD(c.purpose, c.currentKeyID, c.ownerKind, ownerID, version)
	headerLen := 2 + len(c.currentKeyID) + len(nonce)
	out := make([]byte, headerLen, headerLen+len(plaintext)+gcm.Overhead())
	out[0] = cipherEnvelopeVersion
	out[1] = byte(len(c.currentKeyID))
	copy(out[2:], c.currentKeyID)
	copy(out[2+len(c.currentKeyID):], nonce)
	return gcm.Seal(out, nonce, plaintext, aad), nil
}

func (c *aeadCipher) decrypt(ctx context.Context, ownerID string, version int64, envelope []byte) ([]byte, error) {
	if err := ctx.Err(); err != nil {
		return nil, err
	}
	if c == nil || c.invalid {
		return nil, ErrInvalidCipherConfig
	}
	if ownerID == "" || version <= 0 {
		return nil, ErrInvalidCipherInput
	}
	if len(envelope) < 2 || envelope[0] != cipherEnvelopeVersion {
		return nil, ErrDecryptionFailed
	}
	keyIDLen := int(envelope[1])
	if keyIDLen == 0 || len(envelope) < 2+keyIDLen {
		return nil, ErrDecryptionFailed
	}
	keyID := string(envelope[2 : 2+keyIDLen])
	gcm, ok := c.aeads[keyID]
	if !ok {
		return nil, ErrMissingKey
	}
	nonceStart := 2 + keyIDLen
	nonceEnd := nonceStart + gcm.NonceSize()
	if len(envelope) < nonceEnd+gcm.Overhead() {
		return nil, ErrDecryptionFailed
	}
	nonce := envelope[nonceStart:nonceEnd]
	sealed := envelope[nonceEnd:]
	aad := encodeCipherAAD(c.purpose, keyID, c.ownerKind, ownerID, version)
	plaintext, err := gcm.Open(nil, nonce, sealed, aad)
	if err != nil {
		return nil, ErrDecryptionFailed
	}
	return plaintext, nil
}

// encodeCipherAAD uses length-prefixed fields so distinct tuples can never
// serialize to the same authenticated bytes.
func encodeCipherAAD(purpose, keyID, ownerKind, ownerID string, version int64) []byte {
	total := 1 + 4 + len(purpose) + 4 + len(keyID) + 4 + len(ownerKind) + 4 + len(ownerID) + 8
	aad := make([]byte, 0, total)
	aad = append(aad, cipherEnvelopeVersion)
	aad = appendLengthPrefixed(aad, purpose)
	aad = appendLengthPrefixed(aad, keyID)
	aad = appendLengthPrefixed(aad, ownerKind)
	aad = appendLengthPrefixed(aad, ownerID)
	return binary.BigEndian.AppendUint64(aad, uint64(version))
}

func appendLengthPrefixed(dst []byte, s string) []byte {
	dst = binary.BigEndian.AppendUint32(dst, uint32(len(s)))
	return append(dst, s...)
}

func isValidIdentifier(s string, maxBytes int) bool {
	if s == "" || len(s) > maxBytes {
		return false
	}
	return strings.IndexFunc(s, func(r rune) bool {
		return unicode.IsSpace(r) || unicode.IsControl(r)
	}) < 0
}

// UnitPasswordCipher protects current unit passwords with AES-256-GCM bound to
// purpose, unit account ID and credential version.
type UnitPasswordCipher struct {
	inner aeadCipher
}

// NewUnitPasswordCipher constructs a cipher for current unit passwords.
// Caller authorization is enforced by the invoking use case before Decrypt.
func NewUnitPasswordCipher(currentKeyID string, keys map[string][]byte, purpose string) *UnitPasswordCipher {
	return &UnitPasswordCipher{
		inner: newAEADCipher(currentKeyID, keys, purpose, ownerKindUnitAccount),
	}
}

// Encrypt seals password under the current key with a fresh random nonce.
func (c *UnitPasswordCipher) Encrypt(ctx context.Context, account domain.AccountID, version int, password []byte) (application.EncryptedUnitPassword, error) {
	if c == nil {
		return nil, ErrInvalidCipherConfig
	}
	envelope, err := c.inner.encrypt(ctx, string(account), int64(version), password)
	if err != nil {
		return nil, err
	}
	return application.EncryptedUnitPassword(envelope), nil
}

// Decrypt verifies envelope integrity and authenticated bindings before
// returning plaintext. Any key or integrity failure returns no plaintext.
func (c *UnitPasswordCipher) Decrypt(ctx context.Context, account domain.AccountID, version int, ciphertext application.EncryptedUnitPassword) ([]byte, error) {
	if c == nil {
		return nil, ErrInvalidCipherConfig
	}
	return c.inner.decrypt(ctx, string(account), int64(version), ciphertext)
}

// TOTPSecretCipher protects administrator TOTP seeds with AES-256-GCM bound to
// purpose, administrator ID and factor generation.
type TOTPSecretCipher struct {
	inner aeadCipher
}

// NewTOTPSecretCipher constructs a cipher for administrator TOTP seeds using a
// key set separate from unit passwords. Caller authorization is enforced by the
// invoking use case before Decrypt.
func NewTOTPSecretCipher(currentKeyID string, keys map[string][]byte, purpose string) *TOTPSecretCipher {
	return &TOTPSecretCipher{
		inner: newAEADCipher(currentKeyID, keys, purpose, ownerKindAdministrator),
	}
}

// Encrypt seals seed under the current key with a fresh random nonce.
func (c *TOTPSecretCipher) Encrypt(ctx context.Context, adminID domain.AdministratorID, generation int64, seed []byte) ([]byte, error) {
	if c == nil {
		return nil, ErrInvalidCipherConfig
	}
	return c.inner.encrypt(ctx, string(adminID), generation, seed)
}

// Decrypt verifies envelope integrity and authenticated bindings before
// returning the TOTP seed. Any key or integrity failure returns no plaintext.
func (c *TOTPSecretCipher) Decrypt(ctx context.Context, adminID domain.AdministratorID, generation int64, ciphertext []byte) ([]byte, error) {
	if c == nil {
		return nil, ErrInvalidCipherConfig
	}
	return c.inner.decrypt(ctx, string(adminID), generation, ciphertext)
}
