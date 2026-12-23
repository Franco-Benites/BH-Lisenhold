package security

import (
	"context"
	"crypto/hmac"
	"crypto/rand"
	"crypto/sha256"
	"crypto/subtle"
	"encoding/binary"
	"errors"
	"fmt"
	"strings"

	"github.com/Franco-Benites/BH-Lisenhold/backend/internal/identity/application"
	"github.com/Franco-Benites/BH-Lisenhold/backend/internal/identity/domain"
)

const (
	recoverySecretBytes     = 16 // 128 bits of cryptographic entropy per code
	recoverySaltBytes       = 32 // 256-bit per-code random salt
	recoverySecretBase32Len = 26 // base32(no padding) length for 16 bytes
	recoverySetIDLen        = 36 // canonical lowercase UUID v4
	recoveryDigestDomain    = "bh-lisenhold:recovery:v1"
)

var (
	ErrInvalidRecoveryConfig = errors.New("invalid recovery code generator configuration")
	ErrInvalidRecoveryInput  = errors.New("invalid recovery code input")
	ErrInvalidRecoveryCode   = errors.New("invalid recovery code format")
	ErrRecoveryCodeCollision = errors.New("recovery code collision detected")
	ErrRecoveryEntropyFailed = errors.New("recovery code generation failed")
)

// RecoveryIssuance strictly separates one-time printable recovery codes from
// the persistence records that hold only salted hashes and metadata.
type RecoveryIssuance struct {
	SetID     domain.RecoverySetID
	Printable []string
	Records   []domain.RecoveryCode
}

// String redacts printable codes and hashed persistence material.
func (RecoveryIssuance) String() string { return "RecoveryIssuance{redacted}" }

// GoString redacts printable codes and hashed persistence material.
func (RecoveryIssuance) GoString() string { return "RecoveryIssuance{redacted}" }

// RecoveryCodeGenerator generates sets of ten distinct single-use recovery
// codes bound to a unique UUID v4 set identifier.
type RecoveryCodeGenerator struct {
	random application.RandomBytes
}

// NewDefaultRecoveryCodeGenerator constructs a generator backed by crypto/rand.
func NewDefaultRecoveryCodeGenerator() *RecoveryCodeGenerator {
	return NewRecoveryCodeGenerator(func(dst []byte) error {
		_, err := rand.Read(dst)
		return err
	})
}

// NewRecoveryCodeGenerator constructs a generator backed by the supplied
// cryptographic randomness source. A nil source fails closed on use.
func NewRecoveryCodeGenerator(random application.RandomBytes) *RecoveryCodeGenerator {
	return &RecoveryCodeGenerator{random: random}
}

// GenerateSet creates exactly ten distinct 128-bit recovery codes sharing one
// unique UUID v4 set identifier. Raw code uniqueness is verified before any
// salt generation or hashing. Any failure returns a zero RecoveryIssuance.
func (g *RecoveryCodeGenerator) GenerateSet(ctx context.Context, adminID domain.AdministratorID, generation int64) (RecoveryIssuance, error) {
	if err := ctx.Err(); err != nil {
		return RecoveryIssuance{}, err
	}
	if g == nil || g.random == nil {
		return RecoveryIssuance{}, ErrInvalidRecoveryConfig
	}
	if adminID == "" || generation <= 0 {
		return RecoveryIssuance{}, ErrInvalidRecoveryInput
	}

	setID, err := generateUUIDv4(g.random)
	if err != nil {
		return RecoveryIssuance{}, ErrRecoveryEntropyFailed
	}

	var rawSecrets [domain.RecoveryCodeCount][recoverySecretBytes]byte
	defer func() {
		for i := range rawSecrets {
			clear(rawSecrets[i][:])
		}
	}()

	for i := range rawSecrets {
		if err := g.random(rawSecrets[i][:]); err != nil {
			return RecoveryIssuance{}, ErrRecoveryEntropyFailed
		}
	}

	// Verify all raw secrets are distinct before generating salts or hashing.
	seen := make(map[[recoverySecretBytes]byte]struct{}, domain.RecoveryCodeCount)
	for i := range rawSecrets {
		if _, dup := seen[rawSecrets[i]]; dup {
			return RecoveryIssuance{}, ErrRecoveryCodeCollision
		}
		seen[rawSecrets[i]] = struct{}{}
	}

	printable := make([]string, domain.RecoveryCodeCount)
	records := make([]domain.RecoveryCode, domain.RecoveryCodeCount)
	for i := range rawSecrets {
		salt := make([]byte, recoverySaltBytes)
		if err := g.random(salt); err != nil {
			clear(salt)
			return RecoveryIssuance{}, ErrRecoveryEntropyFailed
		}
		digest := computeRecoveryDigest(salt, setID, rawSecrets[i][:])
		printable[i] = string(setID) + "." + base32NoPaddingEncoding.EncodeToString(rawSecrets[i][:])
		records[i] = domain.RecoveryCode{
			AdminID:    adminID,
			Generation: generation,
			SetID:      setID,
			Slot:       i + 1,
			Salt:       salt,
			Digest:     digest,
		}
	}

	if err := ctx.Err(); err != nil {
		return RecoveryIssuance{}, err
	}
	if err := domain.ValidateRecoverySet(adminID, generation, records); err != nil {
		return RecoveryIssuance{}, ErrInvalidRecoveryInput
	}

	return RecoveryIssuance{
		SetID:     setID,
		Printable: printable,
		Records:   records,
	}, nil
}

// MatchRecoveryCode parses a printable recovery code and compares its salted
// hash in constant time against every record in records. It returns the matched
// slot so domain and persistence enforce atomic single-use consumption.
func MatchRecoveryCode(code string, records []domain.RecoveryCode) (int, bool, error) {
	setID, rawSecret, err := parseRecoveryCode(code)
	if err != nil {
		return 0, false, err
	}
	defer clear(rawSecret)

	if len(records) == 0 {
		return 0, false, ErrInvalidRecoveryInput
	}
	if err := domain.ValidateRecoverySet(records[0].AdminID, records[0].Generation, records); err != nil {
		return 0, false, ErrInvalidRecoveryInput
	}

	matchedSlot := 0
	matchedCount := 0
	for _, rec := range records {
		if rec.SetID != setID {
			continue
		}
		candidate := computeRecoveryDigest(rec.Salt, rec.SetID, rawSecret)
		if subtle.ConstantTimeCompare(candidate, rec.Digest) == 1 {
			matchedSlot = rec.Slot
			matchedCount++
		}
	}
	if matchedCount > 1 {
		return 0, false, ErrInvalidRecoveryInput
	}
	if matchedCount == 1 {
		return matchedSlot, true, nil
	}
	return 0, false, nil
}

// MatchRecoveryForSignIn treats malformed submitted codes as rejected proof.
func MatchRecoveryForSignIn(code string, records []domain.RecoveryCode) (int, bool, error) {
	slot, matched, err := MatchRecoveryCode(code, records)
	if errors.Is(err, ErrInvalidRecoveryCode) {
		return 0, false, nil
	}
	return slot, matched, err
}

func parseRecoveryCode(code string) (domain.RecoverySetID, []byte, error) {
	parts := strings.Split(code, ".")
	if len(parts) != 2 {
		return "", nil, ErrInvalidRecoveryCode
	}
	setIDStr, secretStr := parts[0], parts[1]
	if !isCanonicalUUIDv4(setIDStr) || len(secretStr) != recoverySecretBase32Len {
		return "", nil, ErrInvalidRecoveryCode
	}
	raw, err := base32NoPaddingEncoding.DecodeString(secretStr)
	if err != nil || len(raw) != recoverySecretBytes {
		clear(raw)
		return "", nil, ErrInvalidRecoveryCode
	}
	if base32NoPaddingEncoding.EncodeToString(raw) != secretStr {
		clear(raw)
		return "", nil, ErrInvalidRecoveryCode
	}
	return domain.RecoverySetID(setIDStr), raw, nil
}

func computeRecoveryDigest(salt []byte, setID domain.RecoverySetID, rawSecret []byte) []byte {
	mac := hmac.New(sha256.New, salt)
	writeLengthPrefixed(mac, []byte(recoveryDigestDomain))
	writeLengthPrefixed(mac, []byte(setID))
	writeLengthPrefixed(mac, rawSecret)
	return mac.Sum(nil)
}

func writeLengthPrefixed(dst interface{ Write([]byte) (int, error) }, data []byte) {
	var lenBuf [4]byte
	binary.BigEndian.PutUint32(lenBuf[:], uint32(len(data)))
	_, _ = dst.Write(lenBuf[:])
	_, _ = dst.Write(data)
}

func generateUUIDv4(random application.RandomBytes) (domain.RecoverySetID, error) {
	var buf [16]byte
	if err := random(buf[:]); err != nil {
		return "", err
	}
	buf[6] = (buf[6] & 0x0f) | 0x40
	buf[8] = (buf[8] & 0x3f) | 0x80
	return domain.RecoverySetID(fmt.Sprintf(
		"%08x-%04x-%04x-%04x-%012x",
		buf[0:4], buf[4:6], buf[6:8], buf[8:10], buf[10:16],
	)), nil
}

func isCanonicalUUIDv4(s string) bool {
	if len(s) != recoverySetIDLen {
		return false
	}
	for i := 0; i < len(s); i++ {
		c := s[i]
		switch i {
		case 8, 13, 18, 23:
			if c != '-' {
				return false
			}
		case 14:
			if c != '4' {
				return false
			}
		case 19:
			if c != '8' && c != '9' && c != 'a' && c != 'b' {
				return false
			}
		default:
			if !((c >= '0' && c <= '9') || (c >= 'a' && c <= 'f')) {
				return false
			}
		}
	}
	return true
}
