package security

import (
	"bytes"
	"context"
	"encoding/base32"
	"errors"
	"fmt"
	"image/png"
	"strings"
	"testing"
	"time"

	"github.com/pquerna/otp"
	"github.com/pquerna/otp/hotp"

	"github.com/Franco-Benites/BH-Lisenhold/backend/internal/identity/domain"
)

// NewTOTPVerifier accepts the digit count and allowed adjacent-step skew.
func TestTOTPRFC6238SHA1(t *testing.T) {
	verifier := NewTOTPVerifier(8, 0)
	seed := []byte("12345678901234567890")
	cases := []struct {
		seconds int64
		code    string
	}{{59, "94287082"}, {1111111109, "07081804"}, {1111111111, "14050471"}, {1234567890, "89005924"}, {2000000000, "69279037"}, {20000000000, "65353130"}}
	for _, tc := range cases {
		step, matched, err := verifier.MatchStep(context.Background(), seed, tc.code, time.Unix(tc.seconds, 0))
		if err != nil || !matched || step != tc.seconds/30 {
			t.Errorf("time %d: step=%d matched=%v error=%v", tc.seconds, step, matched, err)
		}
	}
}

func TestTOTPRFC6238SHA1SixDigits(t *testing.T) {
	verifier := NewTOTPVerifier(6, 0)
	seed := []byte("12345678901234567890")
	cases := []struct {
		seconds int64
		code    string
	}{
		{59, "287082"},
		{1111111109, "081804"},
		{1111111111, "050471"},
		{1234567890, "005924"},
		{2000000000, "279037"},
		{20000000000, "353130"},
	}
	for _, tc := range cases {
		step, matched, err := verifier.MatchStep(context.Background(), seed, tc.code, time.Unix(tc.seconds, 0))
		if err != nil || !matched || step != tc.seconds/30 {
			t.Errorf("time %d: step=%d matched=%v error=%v", tc.seconds, step, matched, err)
		}
	}
}

func TestTOTPStepBoundary(t *testing.T) {
	verifier := NewTOTPVerifier(8, 0)
	seed := []byte("12345678901234567890")
	for _, seconds := range []int64{30, 59} {
		step, matched, err := verifier.MatchStep(context.Background(), seed, "94287082", time.Unix(seconds, 0))
		if err != nil || !matched || step != 1 {
			t.Fatalf("time %d: step=%d matched=%v error=%v", seconds, step, matched, err)
		}
	}
	_, matched, err := verifier.MatchStep(context.Background(), seed, "94287082", time.Unix(60, 0))
	if err != nil || matched {
		t.Fatalf("expired step: matched=%v error=%v", matched, err)
	}
}

func generateTestTOTPCode(t *testing.T, seed []byte, step uint64, digits otp.Digits) string {
	t.Helper()
	secret := base32.StdEncoding.WithPadding(base32.NoPadding).EncodeToString(seed)
	code, err := hotp.GenerateCodeCustom(secret, step, hotp.ValidateOpts{
		Digits:    digits,
		Algorithm: otp.AlgorithmSHA1,
	})
	if err != nil {
		t.Fatalf("generate test TOTP code: %v", err)
	}
	return code
}

func TestTOTPProductionConfigAndClock(t *testing.T) {
	seed := []byte("12345678901234567890")
	now := time.Unix(60, 0) // step 2
	verifier := NewProductionTOTPVerifier(func() time.Time { return now })

	step2Code := generateTestTOTPCode(t, seed, 2, otp.DigitsSix)
	step1Code := generateTestTOTPCode(t, seed, 1, otp.DigitsSix)
	step0Code := generateTestTOTPCode(t, seed, 0, otp.DigitsSix)
	step3Code := generateTestTOTPCode(t, seed, 3, otp.DigitsSix)

	step, matched, err := verifier.Match(context.Background(), seed, step2Code)
	if err != nil || !matched || step != 2 {
		t.Fatalf("current step: step=%d matched=%v err=%v", step, matched, err)
	}

	step, matched, err = verifier.Match(context.Background(), seed, step1Code)
	if err != nil || !matched || step != 1 {
		t.Fatalf("previous step: step=%d matched=%v err=%v", step, matched, err)
	}

	if step, matched, err := verifier.Match(context.Background(), seed, step0Code); err != nil || matched || step != 0 {
		t.Fatalf("too-old step accepted: step=%d matched=%v err=%v", step, matched, err)
	}

	if step, matched, err := verifier.Match(context.Background(), seed, step3Code); err != nil || matched || step != 0 {
		t.Fatalf("future step accepted: step=%d matched=%v err=%v", step, matched, err)
	}

	// Nil clock fails closed without falling back to system time.
	nilClockVerifier := NewProductionTOTPVerifier(nil)
	if _, matched, err := nilClockVerifier.Match(context.Background(), seed, step2Code); !errors.Is(err, ErrInvalidTOTPConfig) || matched {
		t.Fatalf("nil clock: matched=%v err=%v", matched, err)
	}
	// Zero time from clock fails closed.
	zeroClockVerifier := NewProductionTOTPVerifier(func() time.Time { return time.Time{} })
	if _, matched, err := zeroClockVerifier.Match(context.Background(), seed, step2Code); !errors.Is(err, ErrInvalidTOTPInput) || matched {
		t.Fatalf("zero clock: matched=%v err=%v", matched, err)
	}
}

func TestTOTPStepRolloverAndDomainAlignment(t *testing.T) {
	seed := []byte("12345678901234567890")
	verifier := NewTOTPVerifier(6, 1)

	step1Code := generateTestTOTPCode(t, seed, 1, otp.DigitsSix)
	step2Code := generateTestTOTPCode(t, seed, 2, otp.DigitsSix)
	step3Code := generateTestTOTPCode(t, seed, 3, otp.DigitsSix)

	// t=59 (step 1): matches step 1, rejects future step 2.
	if step, matched, err := verifier.MatchStep(context.Background(), seed, step1Code, time.Unix(59, 0)); err != nil || !matched || step != 1 {
		t.Fatalf("t=59 step1: step=%d matched=%v err=%v", step, matched, err)
	}
	if _, matched, err := verifier.MatchStep(context.Background(), seed, step2Code, time.Unix(59, 0)); err != nil || matched {
		t.Fatalf("t=59 future step2 accepted: matched=%v err=%v", matched, err)
	}

	// t=60 (step 2): matches current step 2 and previous step 1, rejects future step 3.
	if step, matched, err := verifier.MatchStep(context.Background(), seed, step2Code, time.Unix(60, 0)); err != nil || !matched || step != 2 {
		t.Fatalf("t=60 step2: step=%d matched=%v err=%v", step, matched, err)
	}
	matchedStep, matched, err := verifier.MatchStep(context.Background(), seed, step1Code, time.Unix(60, 0))
	if err != nil || !matched || matchedStep != 1 {
		t.Fatalf("t=60 step1: step=%d matched=%v err=%v", matchedStep, matched, err)
	}
	// Domain consumption rule accepts matchedStep when newer than lastAcceptedStep and rejects replay.
	if err := domain.CheckTOTPStep(time.Unix(60, 0), matchedStep, 0); err != nil {
		t.Fatalf("domain CheckTOTPStep rejected fresh previous step: %v", err)
	}
	if err := domain.CheckTOTPStep(time.Unix(60, 0), matchedStep, matchedStep); err == nil {
		t.Fatal("domain CheckTOTPStep allowed replay of matched step")
	}
	if _, matched, err := verifier.MatchStep(context.Background(), seed, step3Code, time.Unix(60, 0)); err != nil || matched {
		t.Fatalf("t=60 future step3 accepted: matched=%v err=%v", matched, err)
	}

	// t=89 (still step 2): step 1 still allowed.
	if step, matched, err := verifier.MatchStep(context.Background(), seed, step1Code, time.Unix(89, 0)); err != nil || !matched || step != 1 {
		t.Fatalf("t=89 step1: step=%d matched=%v err=%v", step, matched, err)
	}

	// t=90 (step 3): step 1 is now too old (current-2).
	if _, matched, err := verifier.MatchStep(context.Background(), seed, step1Code, time.Unix(90, 0)); err != nil || matched {
		t.Fatalf("t=90 expired step1 accepted: matched=%v err=%v", matched, err)
	}

	// Step 0 (Unix epoch): must not wrap or inspect step -1.
	step0Code := generateTestTOTPCode(t, seed, 0, otp.DigitsSix)
	if step, matched, err := verifier.MatchStep(context.Background(), seed, step0Code, time.Unix(0, 0)); err != nil || !matched || step != 0 {
		t.Fatalf("t=0 step0: step=%d matched=%v err=%v", step, matched, err)
	}
}

func TestTOTPInvalidConfigAndMalformedInputs(t *testing.T) {
	seed := []byte("12345678901234567890")
	now := time.Unix(60, 0)
	validCode := generateTestTOTPCode(t, seed, 2, otp.DigitsSix)

	var nilVerifier *TOTPVerifier
	if _, matched, err := nilVerifier.MatchStep(context.Background(), seed, validCode, now); !errors.Is(err, ErrInvalidTOTPConfig) || matched {
		t.Fatalf("nil receiver: matched=%v err=%v", matched, err)
	}

	for _, cfg := range []struct {
		name          string
		digits        int
		previousSteps int
	}{
		{"zero digits", 0, 0},
		{"five digits", 5, 0},
		{"seven digits", 7, 1},
		{"nine digits", 9, 0},
		{"negative skew", 6, -1},
		{"skew too large", 6, 2},
	} {
		t.Run(cfg.name, func(t *testing.T) {
			v := NewTOTPVerifier(cfg.digits, cfg.previousSteps)
			if _, matched, err := v.MatchStep(context.Background(), seed, validCode, now); !errors.Is(err, ErrInvalidTOTPConfig) || matched {
				t.Fatalf("invalid config matched=%v err=%v", matched, err)
			}
		})
	}

	v := NewTOTPVerifier(6, 1)
	if _, matched, err := v.MatchStep(context.Background(), nil, validCode, now); !errors.Is(err, ErrInvalidTOTPInput) || matched {
		t.Fatalf("empty seed: matched=%v err=%v", matched, err)
	}
	if _, matched, err := v.MatchStep(context.Background(), seed, validCode, time.Time{}); !errors.Is(err, ErrInvalidTOTPInput) || matched {
		t.Fatalf("zero time: matched=%v err=%v", matched, err)
	}
	if _, matched, err := v.MatchStep(context.Background(), seed, validCode, time.Unix(-1, 0)); !errors.Is(err, ErrInvalidTOTPInput) || matched {
		t.Fatalf("negative unix time: matched=%v err=%v", matched, err)
	}

	for _, badCode := range []string{
		"",
		"12345",
		"1234567",
		" " + validCode,
		validCode + "\n",
		"12345a",
		"٢٨٧٠٨٢",
	} {
		t.Run("bad_code", func(t *testing.T) {
			_, matched, err := v.MatchStep(context.Background(), seed, badCode, now)
			if !errors.Is(err, ErrInvalidTOTPCode) || matched {
				t.Fatalf("badCode %q: matched=%v err=%v", badCode, matched, err)
			}
			if badCode != "" && strings.Contains(err.Error(), badCode) {
				t.Fatalf("error leaked code: %v", err)
			}
			if strings.Contains(err.Error(), string(seed)) {
				t.Fatalf("error leaked seed: %v", err)
			}
		})
	}

	ctx, cancel := context.WithCancel(context.Background())
	cancel()
	if _, matched, err := v.MatchStep(ctx, seed, validCode, now); !errors.Is(err, context.Canceled) || matched {
		t.Fatalf("cancelled context: matched=%v err=%v", matched, err)
	}
}

func TestTOTPEnrollmentAndLocalQR(t *testing.T) {
	deterministic := bytes.NewReader([]byte{
		0x01, 0x02, 0x03, 0x04, 0x05,
		0x06, 0x07, 0x08, 0x09, 0x0A,
		0x0B, 0x0C, 0x0D, 0x0E, 0x0F,
		0x10, 0x11, 0x12, 0x13, 0x14,
	})
	opts := TOTPEnrollmentOptions{
		Issuer:      "BH-Lisenhold-Test",
		AccountName: "owner@example.invalid",
		QRSize:      320,
		Rand:        deterministic,
	}

	key, err := buildTOTPEnrollmentKey(opts)
	if err != nil {
		t.Fatalf("buildTOTPEnrollmentKey failed: %v", err)
	}
	if key.Type() != "totp" || key.Digits() != otp.DigitsSix || key.Period() != uint64(domain.TOTPStepSeconds) || key.Algorithm() != otp.AlgorithmSHA1 {
		t.Fatalf("unexpected key config: type=%s digits=%s period=%d alg=%s", key.Type(), key.Digits(), key.Period(), key.Algorithm())
	}
	if key.Issuer() != opts.Issuer || key.AccountName() != opts.AccountName {
		t.Fatalf("unexpected key identity: issuer=%q account=%q", key.Issuer(), key.AccountName())
	}

	// Reset reader for GenerateTOTPEnrollment.
	opts.Rand = bytes.NewReader([]byte{
		0x01, 0x02, 0x03, 0x04, 0x05,
		0x06, 0x07, 0x08, 0x09, 0x0A,
		0x0B, 0x0C, 0x0D, 0x0E, 0x0F,
		0x10, 0x11, 0x12, 0x13, 0x14,
	})
	enrollment, err := GenerateTOTPEnrollment(opts)
	if err != nil {
		t.Fatalf("GenerateTOTPEnrollment failed: %v", err)
	}
	if len(enrollment.Seed) != TOTPSecretBytes {
		t.Fatalf("seed length = %d, want %d", len(enrollment.Seed), TOTPSecretBytes)
	}
	cfg, err := png.DecodeConfig(bytes.NewReader(enrollment.QRImage))
	if err != nil {
		t.Fatalf("QRImage is not a valid PNG: %v", err)
	}
	if cfg.Width != 320 || cfg.Height != 320 {
		t.Fatalf("QRImage dimensions = %dx%d, want 320x320", cfg.Width, cfg.Height)
	}

	// Verify generated seed matches production verifier.
	now := time.Unix(1800000000, 0)
	verifier := NewProductionTOTPVerifier(func() time.Time { return now })
	code := generateTestTOTPCode(t, enrollment.Seed, uint64(now.Unix()/domain.TOTPStepSeconds), otp.DigitsSix)
	if step, matched, err := verifier.Match(context.Background(), enrollment.Seed, code); err != nil || !matched || step != now.Unix()/domain.TOTPStepSeconds {
		t.Fatalf("generated seed did not verify: step=%d matched=%v err=%v", step, matched, err)
	}

	// Default QR size applies when QRSize == 0.
	defaultEnrollment, err := GenerateTOTPEnrollment(TOTPEnrollmentOptions{
		Issuer:      "BH-Lisenhold-Test",
		AccountName: "owner@example.invalid",
	})
	if err != nil {
		t.Fatalf("default GenerateTOTPEnrollment failed: %v", err)
	}
	defaultCfg, err := png.DecodeConfig(bytes.NewReader(defaultEnrollment.QRImage))
	if err != nil || defaultCfg.Width != TOTPQRSizePixels || defaultCfg.Height != TOTPQRSizePixels {
		t.Fatalf("default QRImage = %dx%d err=%v, want %dx%d", defaultCfg.Width, defaultCfg.Height, err, TOTPQRSizePixels, TOTPQRSizePixels)
	}

	// Formatting must redact seed and QR image bytes.
	secretB32 := base32.StdEncoding.WithPadding(base32.NoPadding).EncodeToString(enrollment.Seed)
	for _, formatted := range []string{enrollment.String(), fmt.Sprintf("%v", enrollment), fmt.Sprintf("%#v", enrollment)} {
		if strings.Contains(formatted, secretB32) || strings.Contains(formatted, string(enrollment.Seed)) || strings.Contains(formatted, string(enrollment.QRImage[:16])) {
			t.Fatalf("formatted enrollment leaked secret or QR bytes: %q", formatted)
		}
	}

	// Invalid options fail closed with zero result.
	for _, bad := range []TOTPEnrollmentOptions{
		{Issuer: "", AccountName: "owner@example.invalid"},
		{Issuer: "   ", AccountName: "owner@example.invalid"},
		{Issuer: "Bad:Issuer", AccountName: "owner@example.invalid"},
		{Issuer: "BH-Lisenhold", AccountName: ""},
		{Issuer: "BH-Lisenhold", AccountName: "bad\naccount"},
		{Issuer: "BH-Lisenhold", AccountName: "owner@example.invalid", QRSize: 32},
		{Issuer: "BH-Lisenhold", AccountName: "owner@example.invalid", QRSize: 2048},
	} {
		got, err := GenerateTOTPEnrollment(bad)
		if !errors.Is(err, ErrInvalidTOTPConfig) || got.Seed != nil || got.QRImage != nil {
			t.Fatalf("bad opts %+v: got seed=%d qr=%d err=%v", bad, len(got.Seed), len(got.QRImage), err)
		}
	}

	// RNG failure returns zero result without echoing underlying error.
	got, err := GenerateTOTPEnrollment(TOTPEnrollmentOptions{
		Issuer:      "BH-Lisenhold-Test",
		AccountName: "owner@example.invalid",
		Rand:        errReader{err: errors.New("SECRET_RNG_FAIL")},
	})
	if err == nil || strings.Contains(err.Error(), "SECRET_RNG_FAIL") || got.Seed != nil || got.QRImage != nil {
		t.Fatalf("RNG failure returned partial or leaked error: seed=%d qr=%d err=%v", len(got.Seed), len(got.QRImage), err)
	}
}

type errReader struct{ err error }

func (e errReader) Read(_ []byte) (int, error) { return 0, e.err }
