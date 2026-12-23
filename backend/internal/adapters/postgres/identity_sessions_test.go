package postgres

import (
	"bytes"
	"crypto/sha256"
	"errors"
	"fmt"
	"strings"
	"testing"
	"time"

	"github.com/Franco-Benites/BH-Lisenhold/backend/internal/identity/domain"
)

func TestNewSessionRepositoryRejectsInvalidConfig(t *testing.T) {
	if repo, err := NewSessionRepository(nil); repo != nil || !errors.Is(err, ErrInvalidSessionConfig) {
		t.Fatalf("NewSessionRepository(nil) = (%v, %v), want (nil, ErrInvalidSessionConfig)", repo, err)
	}
	if repo, err := NewSessionRepositoryWithClock(nil, time.Now); repo != nil || !errors.Is(err, ErrInvalidSessionConfig) {
		t.Fatalf("NewSessionRepositoryWithClock(nil, now) = (%v, %v), want (nil, ErrInvalidSessionConfig)", repo, err)
	}
}

func TestSessionAndClientHandleDigestsAreDomainSeparated(t *testing.T) {
	raw := []byte("synthetic-random-value-must-not-be-stored")

	if _, err := SessionTokenDigest(nil); !errors.Is(err, ErrInvalidTokenDigest) {
		t.Fatalf("SessionTokenDigest(nil) err = %v, want ErrInvalidTokenDigest", err)
	}
	if _, err := SessionTokenDigest([]byte{}); !errors.Is(err, ErrInvalidTokenDigest) {
		t.Fatalf("SessionTokenDigest(empty) err = %v, want ErrInvalidTokenDigest", err)
	}
	if _, err := ClientHandleDigest(nil); !errors.Is(err, ErrInvalidClientHandle) {
		t.Fatalf("ClientHandleDigest(nil) err = %v, want ErrInvalidClientHandle", err)
	}
	if _, err := ClientHandleDigest([]byte{}); !errors.Is(err, ErrInvalidClientHandle) {
		t.Fatalf("ClientHandleDigest(empty) err = %v, want ErrInvalidClientHandle", err)
	}

	tokA, err := SessionTokenDigest(raw)
	if err != nil {
		t.Fatalf("SessionTokenDigest failed: %v", err)
	}
	tokB, err := SessionTokenDigest(raw)
	if err != nil {
		t.Fatalf("SessionTokenDigest repeat failed: %v", err)
	}
	handleA, err := ClientHandleDigest(raw)
	if err != nil {
		t.Fatalf("ClientHandleDigest failed: %v", err)
	}

	if len(tokA) != sha256.Size || len(handleA) != sha256.Size {
		t.Fatalf("digest lengths = (%d, %d), want %d", len(tokA), len(handleA), sha256.Size)
	}
	if !bytes.Equal(tokA, tokB) {
		t.Fatal("SessionTokenDigest must be deterministic")
	}
	if bytes.Equal(tokA, handleA) {
		t.Fatal("session token and client handle digests must be domain separated")
	}
	if bytes.Contains(tokA, raw) || bytes.Contains(handleA, raw) {
		t.Fatal("digest leaked raw secret bytes")
	}
}

func TestSessionTypesRedactSensitiveMaterial(t *testing.T) {
	tokenSecret := []byte("0123456789abcdef0123456789abcdef")
	csrfSecret := []byte("csrf-secret-binding-must-redact!")
	handleSecret := []byte("fedcba9876543210fedcba9876543210")

	adminReq := CreateAdminSessionRequest{
		SessionID:   "00000000-0000-4000-8000-000000000041",
		TokenDigest: tokenSecret,
		CSRFBinding: csrfSecret,
		AdminID:     "00000000-0000-4000-8000-000000000010",
		IssuedAt:    time.Date(2026, 12, 22, 18, 0, 0, 0, time.UTC),
	}
	unitReq := UnitSignInRequest{
		SessionID:                 "00000000-0000-4000-8000-000000000042",
		TokenDigest:               tokenSecret,
		CSRFBinding:               csrfSecret,
		AccountID:                 "00000000-0000-4000-8000-000000000001",
		ExpectedCredentialVersion: 1,
		DeviceLinkID:              "00000000-0000-4000-8000-000000000021",
		ClientHandleDigest:        handleSecret,
		DeviceLabel:               "Synthetic phone",
		IssuedAt:                  time.Date(2026, 12, 22, 18, 0, 0, 0, time.UTC),
	}
	state := ActiveSessionState{
		Session: domain.Session{
			ID:          "00000000-0000-4000-8000-000000000041",
			TokenDigest: tokenSecret,
			CSRFBinding: csrfSecret,
			Role:        domain.RoleAdministrator,
			AdminID:     "00000000-0000-4000-8000-000000000010",
		},
		ServerTime: time.Date(2026, 12, 22, 18, 0, 0, 0, time.UTC),
	}
	result := UnitSignInResult{
		Session: state.Session,
	}

	checks := []string{
		adminReq.String(), adminReq.GoString(), fmt.Sprintf("%v", adminReq), fmt.Sprintf("%#v", adminReq),
		unitReq.String(), unitReq.GoString(), fmt.Sprintf("%v", unitReq), fmt.Sprintf("%#v", unitReq),
		state.String(), state.GoString(), fmt.Sprintf("%v", state), fmt.Sprintf("%#v", state),
		result.String(), result.GoString(), fmt.Sprintf("%v", result), fmt.Sprintf("%#v", result),
	}
	for _, formatted := range checks {
		for _, secret := range []string{string(tokenSecret), string(csrfSecret), string(handleSecret)} {
			if strings.Contains(formatted, secret) {
				t.Fatalf("formatted session struct leaked secret material: %q", formatted)
			}
		}
	}
}

func TestSessionSentinelErrorsContainNoPlaceholdersOrSecrets(t *testing.T) {
	errs := []error{
		ErrInvalidSessionConfig,
		ErrInvalidTokenDigest,
		ErrInvalidClientHandle,
		ErrInvalidDeviceLabel,
		ErrSessionNotFound,
		ErrSessionAlreadyExists,
		ErrSessionScopeMismatch,
		ErrDeviceLinkNotFound,
		ErrDeviceScopeMismatch,
		ErrUnitAccountNotFound,
		ErrUnitVacant,
	}
	for _, err := range errs {
		msg := err.Error()
		if strings.TrimSpace(msg) == "" {
			t.Fatal("empty sentinel error message")
		}
		if strings.ContainsAny(msg, "%$") {
			t.Fatalf("unexpected format character in sentinel error: %q", msg)
		}
	}
}
