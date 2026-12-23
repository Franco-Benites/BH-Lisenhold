package application

import (
	"bytes"
	"context"
	"errors"
	"strings"
	"testing"

	"github.com/Franco-Benites/BH-Lisenhold/backend/internal/identity/domain"
)

func TestOwnerProvisionRejectsCredentialsOutsideSignInLimits(t *testing.T) {
	service := &OwnerSetupService{}
	for _, tc := range []struct {
		email    string
		password []byte
	}{
		{"owner@example.invalid", []byte(strings.Repeat("x", 1025))},
		{strings.Repeat("a", 250) + "@example.invalid", []byte("password")},
	} {
		if _, err := service.Provision(context.Background(), tc.email, tc.password); !errors.Is(err, ErrInvalidOwnerSetup) {
			t.Fatal("unusable owner credentials were accepted")
		}
	}
}

func TestOpaqueTokensAndSessionCSRFHaveSeparatePurposes(t *testing.T) {
	token, digest, err := NewOpaqueToken(CryptoRandom, "session")
	if err != nil {
		t.Fatal(err)
	}
	got, err := DigestOpaqueToken(token, "session")
	if err != nil || !bytes.Equal(got, digest) {
		t.Fatalf("digest: %v", err)
	}
	other, err := DigestOpaqueToken(token, "replacement")
	if err != nil || bytes.Equal(other, digest) {
		t.Fatal("purpose separation failed")
	}
	csrf, binding, err := SessionCSRF(token)
	if err != nil {
		t.Fatal(err)
	}
	_, again, err := SessionCSRF(token)
	if err != nil || !bytes.Equal(binding, again) {
		t.Fatal("csrf changed")
	}
	csrfAsSession, err := DigestOpaqueToken(csrf, "session")
	if err != nil || bytes.Equal(csrfAsSession, digest) {
		t.Fatal("csrf became session proof")
	}
	for _, invalid := range []string{"", token + "=", token[:len(token)-1]} {
		if _, err := DigestOpaqueToken(invalid, "session"); !errors.Is(err, ErrInvalidOpaqueToken) {
			t.Fatal("accepted malformed token")
		}
	}
}

func TestReplacementBindingSeparatesSessionOwnerAndGeneration(t *testing.T) {
	raw := []byte("synthetic context")
	base := domain.ReplacementBinding("session", "owner", 1, raw)
	for _, other := range [][]byte{
		domain.ReplacementBinding("other", "owner", 1, raw),
		domain.ReplacementBinding("session", "other", 1, raw),
		domain.ReplacementBinding("session", "owner", 2, raw),
		domain.ReplacementBinding("session", "owner", 1, []byte("other context")),
	} {
		if bytes.Equal(base, other) {
			t.Fatal("replacement binding collision")
		}
	}
}
