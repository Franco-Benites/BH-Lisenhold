package security

import (
	"bytes"
	"context"
	"crypto/sha256"
	"encoding/base32"
	"encoding/binary"
	"errors"
	"fmt"
	"regexp"
	"strings"
	"testing"
	"time"

	"github.com/Franco-Benites/BH-Lisenhold/backend/internal/identity/domain"
)

var uuidV4Pattern = regexp.MustCompile(`^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$`)

type deterministicByteSource struct {
	counter uint64
	reads   []int
	failAt  int // 1-based read index to fail; 0 means never fail
	err     error
	hook    func(readIndex int, dst []byte) bool
}

func (d *deterministicByteSource) Fill(dst []byte) error {
	d.reads = append(d.reads, len(dst))
	readIdx := len(d.reads)
	if d.failAt > 0 && readIdx == d.failAt {
		if d.err != nil {
			return d.err
		}
		return errors.New("synthetic entropy failure")
	}
	if d.hook != nil && d.hook(readIdx, dst) {
		return nil
	}
	var block [32]byte
	for i := 0; i < len(dst); {
		d.counter++
		var counterBuf [8]byte
		binary.BigEndian.PutUint64(counterBuf[:], d.counter)
		block = sha256.Sum256(counterBuf[:])
		n := copy(dst[i:], block[:])
		i += n
	}
	return nil
}

func TestRecoveryGenerateTenDistinctCodesAndSeparation(t *testing.T) {
	src := &deterministicByteSource{}
	gen := NewRecoveryCodeGenerator(src.Fill)
	adminID := domain.AdministratorID("11111111-1111-4111-8111-111111111111")

	first, err := gen.GenerateSet(context.Background(), adminID, 1)
	if err != nil {
		t.Fatalf("GenerateSet failed: %v", err)
	}
	if !uuidV4Pattern.MatchString(string(first.SetID)) {
		t.Fatalf("SetID is not canonical UUID v4: %q", first.SetID)
	}
	if len(first.Printable) != domain.RecoveryCodeCount {
		t.Fatalf("got %d printable codes, want %d", len(first.Printable), domain.RecoveryCodeCount)
	}
	if len(first.Records) != domain.RecoveryCodeCount {
		t.Fatalf("got %d persisted records, want %d", len(first.Records), domain.RecoveryCodeCount)
	}
	if err := domain.ValidateRecoverySet(adminID, 1, first.Records); err != nil {
		t.Fatalf("ValidateRecoverySet failed: %v", err)
	}

	b32 := base32.StdEncoding.WithPadding(base32.NoPadding)
	seenPrintable := make(map[string]struct{}, domain.RecoveryCodeCount)
	seenRaw := make(map[string]struct{}, domain.RecoveryCodeCount)
	for i, code := range first.Printable {
		if _, dup := seenPrintable[code]; dup {
			t.Fatalf("duplicate printable code at slot %d", i+1)
		}
		seenPrintable[code] = struct{}{}

		parts := strings.Split(code, ".")
		if len(parts) != 2 {
			t.Fatalf("slot %d printable code must have setID.secret format", i+1)
		}
		if parts[0] != string(first.SetID) {
			t.Fatalf("slot %d code setID %q != %q", i+1, parts[0], first.SetID)
		}
		if len(parts[1]) != 26 {
			t.Fatalf("slot %d suffix length = %d, want 26 (128 bits base32)", i+1, len(parts[1]))
		}
		raw, err := b32.DecodeString(parts[1])
		if err != nil || len(raw) != 16 {
			t.Fatalf("slot %d suffix invalid 128-bit base32: len=%d err=%v", i+1, len(raw), err)
		}
		if b32.EncodeToString(raw) != parts[1] {
			t.Fatalf("slot %d suffix is not canonical base32", i+1)
		}
		if _, dup := seenRaw[string(raw)]; dup {
			t.Fatalf("duplicate raw secret at slot %d", i+1)
		}
		seenRaw[string(raw)] = struct{}{}

		rec := first.Records[i]
		if rec.Slot != i+1 || rec.AdminID != adminID || rec.Generation != 1 || rec.SetID != first.SetID || rec.UsedAt != nil {
			t.Fatalf("slot %d unexpected metadata: %+v", i+1, rec)
		}
		if len(rec.Salt) != 32 || len(rec.Digest) != 32 {
			t.Fatalf("slot %d salt=%d digest=%d, want 32/32", i+1, len(rec.Salt), len(rec.Digest))
		}

		// Persistence material must never contain printable codes or raw secrets.
		for j, other := range first.Records {
			if bytes.Contains(other.Salt, raw) || bytes.Contains(other.Digest, raw) {
				t.Fatalf("raw secret %d leaked into record %d", i+1, j+1)
			}
			if bytes.Contains(other.Salt, []byte(code)) || bytes.Contains(other.Digest, []byte(code)) ||
				bytes.Contains(other.Salt, []byte(parts[1])) || bytes.Contains(other.Digest, []byte(parts[1])) {
				t.Fatalf("printable code %d leaked into record %d", i+1, j+1)
			}
		}
	}

	// Formatting must redact all printable codes and persisted byte material.
	for _, formatted := range []string{first.String(), fmt.Sprintf("%v", first), fmt.Sprintf("%#v", first)} {
		for _, code := range first.Printable {
			if strings.Contains(formatted, code) || strings.Contains(formatted, strings.Split(code, ".")[1]) {
				t.Fatalf("formatted issuance leaked recovery code: %q", formatted)
			}
		}
	}

	// Successive generations yield distinct set IDs and codes.
	second, err := gen.GenerateSet(context.Background(), adminID, 2)
	if err != nil {
		t.Fatalf("second GenerateSet failed: %v", err)
	}
	if second.SetID == first.SetID {
		t.Fatal("successive sets reused SetID")
	}
	for _, code := range second.Printable {
		if _, dup := seenPrintable[code]; dup {
			t.Fatal("successive sets reused printable code")
		}
	}
}

func TestRecoveryDeterministicCollisionFailsClosed(t *testing.T) {
	var firstSecret [16]byte
	src := &deterministicByteSource{
		hook: func(readIdx int, dst []byte) bool {
			// Read 1 is SetID (16 bytes); reads 2..11 are raw secrets (16 bytes each).
			if readIdx == 2 {
				for i := range dst {
					dst[i] = 0xAB
				}
				copy(firstSecret[:], dst)
				return true
			}
			if readIdx == 6 { // slot 5 collides with slot 1
				copy(dst, firstSecret[:])
				return true
			}
			return false
		},
	}
	gen := NewRecoveryCodeGenerator(src.Fill)
	issued, err := gen.GenerateSet(context.Background(), domain.AdministratorID("11111111-1111-4111-8111-111111111111"), 1)
	if !errors.Is(err, ErrRecoveryCodeCollision) {
		t.Fatalf("err = %v, want ErrRecoveryCodeCollision", err)
	}
	if issued.SetID != "" || issued.Printable != nil || issued.Records != nil {
		t.Fatalf("collision returned partial issuance: setID=%q printable=%d records=%d", issued.SetID, len(issued.Printable), len(issued.Records))
	}
	// Must fail before generating any per-code salt (1 SetID + 10 secrets = 11 reads).
	if len(src.reads) != 11 {
		t.Fatalf("expected collision detection before salt generation (11 random reads), got %d reads", len(src.reads))
	}
}

func TestRecoveryGenerationErrorReturnsNoPartialResult(t *testing.T) {
	adminID := domain.AdministratorID("11111111-1111-4111-8111-111111111111")
	cases := []struct {
		name   string
		failAt int
	}{
		{"set id entropy error", 1},
		{"first secret entropy error", 2},
		{"last secret entropy error", 11},
		{"first salt entropy error", 12},
		{"last salt entropy error", 21},
	}
	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			sentinel := "SECRET_DO_NOT_ECHO"
			src := &deterministicByteSource{failAt: tc.failAt, err: errors.New(sentinel)}
			gen := NewRecoveryCodeGenerator(src.Fill)
			issued, err := gen.GenerateSet(context.Background(), adminID, 1)
			if err == nil {
				t.Fatal("expected generation error")
			}
			if strings.Contains(err.Error(), sentinel) {
				t.Fatalf("error echoed underlying message: %v", err)
			}
			if issued.SetID != "" || issued.Printable != nil || issued.Records != nil {
				t.Fatalf("error returned partial issuance: setID=%q printable=%d records=%d", issued.SetID, len(issued.Printable), len(issued.Records))
			}
		})
	}

	t.Run("cancelled context", func(t *testing.T) {
		ctx, cancel := context.WithCancel(context.Background())
		cancel()
		src := &deterministicByteSource{}
		gen := NewRecoveryCodeGenerator(src.Fill)
		issued, err := gen.GenerateSet(ctx, adminID, 1)
		if !errors.Is(err, context.Canceled) {
			t.Fatalf("err = %v, want context.Canceled", err)
		}
		if issued.SetID != "" || issued.Printable != nil || issued.Records != nil {
			t.Fatal("cancelled call returned partial issuance")
		}
		if len(src.reads) != 0 {
			t.Fatalf("cancelled call consumed %d random reads", len(src.reads))
		}
	})
}

func TestRecoveryInvalidInputsFailClosed(t *testing.T) {
	adminID := domain.AdministratorID("11111111-1111-4111-8111-111111111111")
	src := &deterministicByteSource{}

	var nilGen *RecoveryCodeGenerator
	if _, err := nilGen.GenerateSet(context.Background(), adminID, 1); !errors.Is(err, ErrInvalidRecoveryConfig) {
		t.Fatalf("nil generator err = %v", err)
	}
	if _, err := NewRecoveryCodeGenerator(nil).GenerateSet(context.Background(), adminID, 1); !errors.Is(err, ErrInvalidRecoveryConfig) {
		t.Fatalf("nil random err = %v", err)
	}
	gen := NewRecoveryCodeGenerator(src.Fill)
	for _, tc := range []struct {
		name string
		id   domain.AdministratorID
		g    int64
	}{
		{"empty admin id", "", 1},
		{"zero generation", adminID, 0},
		{"negative generation", adminID, -3},
	} {
		t.Run(tc.name, func(t *testing.T) {
			issued, err := gen.GenerateSet(context.Background(), tc.id, tc.g)
			if !errors.Is(err, ErrInvalidRecoveryInput) {
				t.Fatalf("err = %v, want ErrInvalidRecoveryInput", err)
			}
			if issued.SetID != "" || issued.Printable != nil || issued.Records != nil {
				t.Fatal("invalid input returned partial issuance")
			}
		})
	}
}

func TestRecoveryMatchAndRejectMalformedCodes(t *testing.T) {
	src := &deterministicByteSource{}
	gen := NewRecoveryCodeGenerator(src.Fill)
	adminID := domain.AdministratorID("11111111-1111-4111-8111-111111111111")

	issued, err := gen.GenerateSet(context.Background(), adminID, 1)
	if err != nil {
		t.Fatalf("GenerateSet failed: %v", err)
	}
	otherSet, err := gen.GenerateSet(context.Background(), adminID, 2)
	if err != nil {
		t.Fatalf("second GenerateSet failed: %v", err)
	}

	for i, code := range issued.Printable {
		slot, matched, err := MatchRecoveryCode(code, issued.Records)
		if err != nil || !matched || slot != i+1 {
			t.Fatalf("slot %d: got slot=%d matched=%v err=%v", i+1, slot, matched, err)
		}
	}

	// Code from another set does not match.
	if slot, matched, err := MatchRecoveryCode(otherSet.Printable[0], issued.Records); err != nil || matched || slot != 0 {
		t.Fatalf("other set code: slot=%d matched=%v err=%v", slot, matched, err)
	}

	// Valid-format code with flipped character does not match.
	parts := strings.Split(issued.Printable[0], ".")
	replacement := "A"
	if parts[1][0] == 'A' {
		replacement = "B"
	}
	wrong := parts[0] + "." + replacement + parts[1][1:]
	if slot, matched, err := MatchRecoveryCode(wrong, issued.Records); err != nil || matched || slot != 0 {
		t.Fatalf("wrong code: slot=%d matched=%v err=%v", slot, matched, err)
	}

	// Tampered record salt or digest does not match.
	tamperedSalt := append([]byte(nil), issued.Records[0].Salt...)
	tamperedSalt[0] ^= 0xFF
	badRecords := append([]domain.RecoveryCode(nil), issued.Records...)
	badRecords[0].Salt = tamperedSalt
	if _, matched, err := MatchRecoveryCode(issued.Printable[0], badRecords); err != nil || matched {
		t.Fatalf("tampered salt matched: matched=%v err=%v", matched, err)
	}

	tamperedDigest := append([]byte(nil), issued.Records[0].Digest...)
	tamperedDigest[0] ^= 0xFF
	badRecords = append([]domain.RecoveryCode(nil), issued.Records...)
	badRecords[0].Digest = tamperedDigest
	if _, matched, err := MatchRecoveryCode(issued.Printable[0], badRecords); err != nil || matched {
		t.Fatalf("tampered digest matched: matched=%v err=%v", matched, err)
	}

	// Non-canonical trailing base32 bits (128 bits => 26 chars = 130 bits, last 2 bits must be 0).
	const b32Alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567"
	lastIdx := strings.IndexByte(b32Alphabet, parts[1][25])
	nonCanonical := parts[0] + "." + parts[1][:25] + string(b32Alphabet[lastIdx^1])

	for _, malformed := range []string{
		"",
		"no-separator",
		string(issued.SetID),
		string(issued.SetID) + ".",
		"not-a-uuid." + parts[1],
		strings.ToUpper(string(issued.SetID)) + "." + parts[1],
		parts[0] + "." + strings.ToLower(parts[1]),
		parts[0] + "." + parts[1][:25],
		parts[0] + "." + parts[1] + "A",
		" " + issued.Printable[0],
		issued.Printable[0] + "\n",
		parts[0] + "." + "0189" + parts[1][4:], // invalid base32 chars
		nonCanonical,
	} {
		t.Run("malformed", func(t *testing.T) {
			slot, matched, err := MatchRecoveryCode(malformed, issued.Records)
			if !errors.Is(err, ErrInvalidRecoveryCode) || matched || slot != 0 {
				t.Fatalf("malformed %q: slot=%d matched=%v err=%v, want ErrInvalidRecoveryCode", malformed, slot, matched, err)
			}
			if malformed != "" && strings.Contains(err.Error(), malformed) {
				t.Fatalf("error leaked submitted code: %v", err)
			}
		})
	}

	// Empty or corrupted records fail closed.
	if _, _, err := MatchRecoveryCode(issued.Printable[0], nil); !errors.Is(err, ErrInvalidRecoveryInput) {
		t.Fatalf("nil records err = %v", err)
	}
	corrupt := append([]domain.RecoveryCode(nil), issued.Records...)
	corrupt[0].Salt = nil
	if _, _, err := MatchRecoveryCode(issued.Printable[0], corrupt); !errors.Is(err, ErrInvalidRecoveryInput) {
		t.Fatalf("corrupt record err = %v", err)
	}

	// Duplicate matching record fails closed.
	dup := append([]domain.RecoveryCode(nil), issued.Records...)
	dup[1] = dup[0]
	dup[1].Slot = 2
	if _, matched, err := MatchRecoveryCode(issued.Printable[0], dup); !errors.Is(err, ErrInvalidRecoveryInput) || matched {
		t.Fatalf("duplicate matching record: matched=%v err=%v", matched, err)
	}

	// Domain consumption rule accepts matched slot once and rejects replay.
	now := time.Unix(1800000000, 0).UTC()
	state := domain.OwnerFactorState{
		Admin: domain.AdministratorAccount{
			ID:               adminID,
			SingletonKey:     true,
			Email:            "owner@example.invalid",
			PasswordVerifier: "$argon2id$v=19$m=19456,t=2,p=1$AAAAAAAAAAAAAAAAAAAAAA$BBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBB",
			ActiveGeneration: 1,
			ActivatedAt:      now,
		},
		Active: &domain.Authenticator{
			AdminID:          adminID,
			Generation:       1,
			EncryptedSeed:    []byte{1, 2, 3},
			LastAcceptedStep: 0,
			ActivatedAt:      now,
		},
		RecoveryCodes: issued.Records,
	}
	slot, matched, err := MatchRecoveryCode(issued.Printable[0], state.RecoveryCodes)
	if err != nil || !matched || slot != 1 {
		t.Fatalf("MatchRecoveryCode before consume: slot=%d matched=%v err=%v", slot, matched, err)
	}
	after, err := state.ConsumeRecoveryCode(1, issued.SetID, slot, now)
	if err != nil {
		t.Fatalf("ConsumeRecoveryCode failed: %v", err)
	}
	if _, err := after.ConsumeRecoveryCode(1, issued.SetID, slot, now); !errors.Is(err, domain.ErrRecoveryCodeUsed) {
		t.Fatalf("replay ConsumeRecoveryCode err = %v, want ErrRecoveryCodeUsed", err)
	}

	// Default crypto/rand generator produces a valid ten-code set.
	defaultIssued, err := NewDefaultRecoveryCodeGenerator().GenerateSet(context.Background(), adminID, 1)
	if err != nil {
		t.Fatalf("default generator failed: %v", err)
	}
	if len(defaultIssued.Printable) != domain.RecoveryCodeCount || len(defaultIssued.Records) != domain.RecoveryCodeCount {
		t.Fatalf("default generator count mismatch: printable=%d records=%d", len(defaultIssued.Printable), len(defaultIssued.Records))
	}
	if err := domain.ValidateRecoverySet(adminID, 1, defaultIssued.Records); err != nil {
		t.Fatalf("default generator ValidateRecoverySet failed: %v", err)
	}
	if slot, matched, err := MatchRecoveryCode(defaultIssued.Printable[9], defaultIssued.Records); err != nil || !matched || slot != 10 {
		t.Fatalf("default generator slot 10 match: slot=%d matched=%v err=%v", slot, matched, err)
	}
}

func TestMatchRecoveryCodeRejectsInvalidRecoverySets(t *testing.T) {
	src := &deterministicByteSource{}
	gen := NewRecoveryCodeGenerator(src.Fill)
	adminID := domain.AdministratorID("11111111-1111-4111-8111-111111111111")
	otherAdminID := domain.AdministratorID("22222222-2222-4222-8222-222222222222")

	issued, err := gen.GenerateSet(context.Background(), adminID, 1)
	if err != nil {
		t.Fatalf("GenerateSet failed: %v", err)
	}
	otherSet, err := gen.GenerateSet(context.Background(), adminID, 2)
	if err != nil {
		t.Fatalf("second GenerateSet failed: %v", err)
	}

	cloneRecords := func(in []domain.RecoveryCode) []domain.RecoveryCode {
		out := make([]domain.RecoveryCode, len(in))
		for i, rec := range in {
			out[i] = rec.Clone()
		}
		return out
	}

	cases := []struct {
		name    string
		records func() []domain.RecoveryCode
	}{
		{
			name: "incomplete set (9 records)",
			records: func() []domain.RecoveryCode {
				return cloneRecords(issued.Records[:9])
			},
		},
		{
			name: "oversized set (11 records)",
			records: func() []domain.RecoveryCode {
				recs := cloneRecords(issued.Records)
				extra := recs[0].Clone()
				extra.Salt[0] ^= 0xFF
				extra.Digest[0] ^= 0xFF
				return append(recs, extra)
			},
		},
		{
			name: "duplicate slot with distinct salt and digest",
			records: func() []domain.RecoveryCode {
				recs := cloneRecords(issued.Records)
				recs[1].Slot = 1 // distinct salt/digest from recs[0], duplicate slot 1
				return recs
			},
		},
		{
			name: "mixed administrators",
			records: func() []domain.RecoveryCode {
				recs := cloneRecords(issued.Records)
				recs[3].AdminID = otherAdminID
				return recs
			},
		},
		{
			name: "empty administrator on first record",
			records: func() []domain.RecoveryCode {
				recs := cloneRecords(issued.Records)
				for i := range recs {
					recs[i].AdminID = ""
				}
				return recs
			},
		},
		{
			name: "mixed generations",
			records: func() []domain.RecoveryCode {
				recs := cloneRecords(issued.Records)
				recs[4].Generation = 2
				return recs
			},
		},
		{
			name: "non-positive generation",
			records: func() []domain.RecoveryCode {
				recs := cloneRecords(issued.Records)
				for i := range recs {
					recs[i].Generation = 0
				}
				return recs
			},
		},
		{
			name: "mixed set IDs",
			records: func() []domain.RecoveryCode {
				recs := cloneRecords(issued.Records)
				recs[5].SetID = otherSet.SetID
				return recs
			},
		},
		{
			name: "zero non-nil used_at timestamp",
			records: func() []domain.RecoveryCode {
				recs := cloneRecords(issued.Records)
				zero := time.Time{}
				recs[2].UsedAt = &zero
				return recs
			},
		},
	}

	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			slot, matched, err := MatchRecoveryCode(issued.Printable[0], tc.records())
			if !errors.Is(err, ErrInvalidRecoveryInput) || matched || slot != 0 {
				t.Fatalf("got slot=%d matched=%v err=%v, want slot=0 matched=false err=ErrInvalidRecoveryInput", slot, matched, err)
			}
			if strings.Contains(err.Error(), issued.Printable[0]) {
				t.Fatalf("error leaked submitted code: %v", err)
			}
		})
	}

	// Partially consumed valid sets stay verifiable without mutating state;
	// atomic single-use consumption remains enforced by domain and persistence.
	usedAt := time.Unix(1800000000, 0).UTC()
	partiallyUsed := cloneRecords(issued.Records)
	partiallyUsed[0].UsedAt = &usedAt
	slot, matched, err := MatchRecoveryCode(issued.Printable[0], partiallyUsed)
	if err != nil || !matched || slot != 1 {
		t.Fatalf("partially used valid set match: slot=%d matched=%v err=%v", slot, matched, err)
	}
	if partiallyUsed[0].UsedAt == nil || !partiallyUsed[0].UsedAt.Equal(usedAt) {
		t.Fatal("MatchRecoveryCode mutated UsedAt")
	}
	state := domain.OwnerFactorState{
		Admin: domain.AdministratorAccount{
			ID:               adminID,
			SingletonKey:     true,
			Email:            "owner@example.invalid",
			PasswordVerifier: "$argon2id$v=19$m=19456,t=2,p=1$AAAAAAAAAAAAAAAAAAAAAA$BBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBB",
			ActiveGeneration: 1,
			ActivatedAt:      usedAt,
		},
		Active: &domain.Authenticator{
			AdminID:          adminID,
			Generation:       1,
			EncryptedSeed:    []byte{1, 2, 3},
			LastAcceptedStep: 0,
			ActivatedAt:      usedAt,
		},
		RecoveryCodes: partiallyUsed,
	}
	if _, err := state.ConsumeRecoveryCode(1, issued.SetID, slot, usedAt); !errors.Is(err, domain.ErrRecoveryCodeUsed) {
		t.Fatalf("domain ConsumeRecoveryCode err = %v, want ErrRecoveryCodeUsed", err)
	}
}
