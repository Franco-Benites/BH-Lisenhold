package security

import (
	"bytes"
	"context"
	"crypto/rand"
	"crypto/subtle"
	"encoding/base32"
	"errors"
	"image/png"
	"io"
	"strings"
	"time"
	"unicode"

	"github.com/pquerna/otp"
	"github.com/pquerna/otp/hotp"
	"github.com/pquerna/otp/totp"

	"github.com/Franco-Benites/BH-Lisenhold/backend/internal/identity/application"
	"github.com/Franco-Benites/BH-Lisenhold/backend/internal/identity/domain"
)

const (
	// TOTPDigitsProduction is the approved production TOTP passcode length.
	TOTPDigitsProduction = 6
	// TOTPSecretBytes is the raw secret length generated for enrollment (160 bits).
	TOTPSecretBytes = 20
	// TOTPQRSizePixels is the default edge length for locally rendered enrollment QR PNGs.
	TOTPQRSizePixels = 256

	minQRSizePixels = 64
	maxQRSizePixels = 1024
)

var (
	ErrInvalidTOTPConfig    = errors.New("invalid TOTP configuration")
	ErrInvalidTOTPInput     = errors.New("invalid TOTP verification input")
	ErrInvalidTOTPCode      = errors.New("invalid TOTP code format")
	ErrTOTPGenerationFailed = errors.New("TOTP enrollment generation failed")

	base32NoPaddingEncoding = base32.StdEncoding.WithPadding(base32.NoPadding)
)

var _ application.AuthenticatorVerifier = (*TOTPVerifier)(nil)

// TOTPVerifier verifies RFC 6238 SHA-1 TOTP codes with 30-second steps.
// It checks the current step and, at most, the immediately preceding step
// (never future steps), returning the exact matched step for atomic consumption.
type TOTPVerifier struct {
	digits        otp.Digits
	previousSteps int
	clock         application.Clock
	invalid       bool
}

// NewTOTPVerifier constructs a verifier for the given digit count (6 or 8,
// supporting RFC 6238 test vectors) and allowed immediately preceding steps
// (0 or 1). Invalid parameters yield a verifier that fails closed.
func NewTOTPVerifier(digits, allowedPreviousSteps int) *TOTPVerifier {
	v := &TOTPVerifier{previousSteps: allowedPreviousSteps}
	switch digits {
	case 6:
		v.digits = otp.DigitsSix
	case 8:
		v.digits = otp.DigitsEight
	default:
		v.invalid = true
	}
	if allowedPreviousSteps < 0 || allowedPreviousSteps > 1 {
		v.invalid = true
	}
	return v
}

// NewProductionTOTPVerifier constructs the approved production verifier:
// 6 digits, 30-second steps, current or immediately preceding step only,
// and an explicit injected clock (never falling back to system time).
func NewProductionTOTPVerifier(clock application.Clock) *TOTPVerifier {
	v := NewTOTPVerifier(TOTPDigitsProduction, 1)
	v.clock = clock
	if clock == nil {
		v.invalid = true
	}
	return v
}

// Match verifies code against seed using the verifier's injected clock.
func (v *TOTPVerifier) Match(ctx context.Context, seed []byte, code string) (int64, bool, error) {
	if err := ctx.Err(); err != nil {
		return 0, false, err
	}
	if v == nil || v.invalid || v.clock == nil {
		return 0, false, ErrInvalidTOTPConfig
	}
	return v.MatchStep(ctx, seed, code, v.clock())
}

// MatchStep verifies code against seed at now and returns the exact matched
// 30-second step index so domain and persistence enforce single-use consumption.
func (v *TOTPVerifier) MatchStep(ctx context.Context, seed []byte, code string, now time.Time) (int64, bool, error) {
	if err := ctx.Err(); err != nil {
		return 0, false, err
	}
	if v == nil || v.invalid {
		return 0, false, ErrInvalidTOTPConfig
	}
	if len(seed) == 0 {
		return 0, false, ErrInvalidTOTPInput
	}
	currentStep, err := domain.TOTPStep(now)
	if err != nil {
		return 0, false, ErrInvalidTOTPInput
	}
	if !isValidDigitsCode(code, v.digits.Length()) {
		return 0, false, ErrInvalidTOTPCode
	}

	secret := base32NoPaddingEncoding.EncodeToString(seed)
	opts := hotp.ValidateOpts{
		Digits:    v.digits,
		Algorithm: otp.AlgorithmSHA1,
	}

	currentCode, err := hotp.GenerateCodeCustom(secret, uint64(currentStep), opts)
	if err != nil {
		return 0, false, ErrInvalidTOTPInput
	}
	if subtle.ConstantTimeCompare([]byte(code), []byte(currentCode)) == 1 {
		return currentStep, true, nil
	}

	if v.previousSteps == 1 && currentStep > 0 {
		prevStep := currentStep - 1
		prevCode, err := hotp.GenerateCodeCustom(secret, uint64(prevStep), opts)
		if err != nil {
			return 0, false, ErrInvalidTOTPInput
		}
		if subtle.ConstantTimeCompare([]byte(code), []byte(prevCode)) == 1 {
			return prevStep, true, nil
		}
	}

	return 0, false, nil
}

func isValidDigitsCode(code string, length int) bool {
	if len(code) != length {
		return false
	}
	for i := 0; i < len(code); i++ {
		if code[i] < '0' || code[i] > '9' {
			return false
		}
	}
	return true
}

// TOTPEnrollmentOptions configures local TOTP secret and QR code generation.
type TOTPEnrollmentOptions struct {
	Issuer      string
	AccountName string
	QRSize      int
	Rand        io.Reader
}

// TOTPEnrollment holds sensitive one-time enrollment output. Seed must be
// encrypted via TOTPSecretCipher before persistence, and neither Seed nor
// QRImage may be logged or sent to external services.
type TOTPEnrollment struct {
	Seed    []byte
	QRImage []byte
}

// String redacts enrollment material from standard formatting.
func (TOTPEnrollment) String() string { return "TOTPEnrollment{redacted}" }

// GoString redacts enrollment material from debug formatting.
func (TOTPEnrollment) GoString() string { return "TOTPEnrollment{redacted}" }

// GenerateTOTPEnrollment generates a fresh 160-bit TOTP seed and renders the
// enrollment QR code locally as PNG bytes using the approved configuration
// (6 digits, 30-second steps, SHA-1).
func GenerateTOTPEnrollment(opts TOTPEnrollmentOptions) (TOTPEnrollment, error) {
	size, err := resolveQRSize(opts.QRSize)
	if err != nil {
		return TOTPEnrollment{}, err
	}
	key, err := buildTOTPEnrollmentKey(opts)
	if err != nil {
		return TOTPEnrollment{}, err
	}
	rawSeed, err := base32NoPaddingEncoding.DecodeString(key.Secret())
	if err != nil || len(rawSeed) != TOTPSecretBytes {
		clear(rawSeed)
		return TOTPEnrollment{}, ErrTOTPGenerationFailed
	}
	img, err := key.Image(size, size)
	if err != nil {
		clear(rawSeed)
		return TOTPEnrollment{}, ErrTOTPGenerationFailed
	}
	var buf bytes.Buffer
	if err := png.Encode(&buf, img); err != nil {
		clear(rawSeed)
		return TOTPEnrollment{}, ErrTOTPGenerationFailed
	}
	return TOTPEnrollment{
		Seed:    rawSeed,
		QRImage: buf.Bytes(),
	}, nil
}

func buildTOTPEnrollmentKey(opts TOTPEnrollmentOptions) (*otp.Key, error) {
	if !isValidLabel(opts.Issuer, true) || !isValidLabel(opts.AccountName, false) {
		return nil, ErrInvalidTOTPConfig
	}
	if _, err := resolveQRSize(opts.QRSize); err != nil {
		return nil, err
	}
	reader := opts.Rand
	if reader == nil {
		reader = rand.Reader
	}
	key, err := totp.Generate(totp.GenerateOpts{
		Issuer:      opts.Issuer,
		AccountName: opts.AccountName,
		Period:      uint(domain.TOTPStepSeconds),
		SecretSize:  TOTPSecretBytes,
		Digits:      otp.DigitsSix,
		Algorithm:   otp.AlgorithmSHA1,
		Rand:        reader,
	})
	if err != nil {
		return nil, ErrTOTPGenerationFailed
	}
	return key, nil
}

func resolveQRSize(size int) (int, error) {
	if size == 0 {
		return TOTPQRSizePixels, nil
	}
	if size < minQRSizePixels || size > maxQRSizePixels {
		return 0, ErrInvalidTOTPConfig
	}
	return size, nil
}

func isValidLabel(s string, forbidColon bool) bool {
	if s == "" || strings.TrimSpace(s) != s {
		return false
	}
	if forbidColon && strings.ContainsRune(s, ':') {
		return false
	}
	return strings.IndexFunc(s, unicode.IsControl) < 0
}
