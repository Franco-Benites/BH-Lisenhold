package application

import (
	"crypto/sha256"
	"encoding/base64"
	"errors"
)

var ErrInvalidOpaqueToken = errors.New("invalid opaque token")

// NewOpaqueToken creates a browser token and its purpose-bound storage digest.
func NewOpaqueToken(random RandomBytes, purpose string) (string, []byte, error) {
	if random == nil || purpose == "" {
		return "", nil, ErrInvalidOpaqueToken
	}
	raw := make([]byte, 32)
	defer clear(raw)
	if err := random(raw); err != nil {
		return "", nil, err
	}
	token := base64.RawURLEncoding.EncodeToString(raw)
	digest, err := DigestOpaqueToken(token, purpose)
	return token, digest, err
}

// DigestOpaqueToken rejects noncanonical or incorrectly sized browser tokens.
func DigestOpaqueToken(token, purpose string) ([]byte, error) {
	if len(token) != 43 || purpose == "" {
		return nil, ErrInvalidOpaqueToken
	}
	raw, err := base64.RawURLEncoding.DecodeString(token)
	if err != nil || len(raw) != 32 || base64.RawURLEncoding.EncodeToString(raw) != token {
		clear(raw)
		return nil, ErrInvalidOpaqueToken
	}
	defer clear(raw)
	h := sha256.New()
	_, _ = h.Write([]byte("bh-lisenhold:opaque:v1:" + purpose + ":"))
	_, _ = h.Write(raw)
	return h.Sum(nil), nil
}

// SessionCSRF derives a separate, reproducible CSRF value from the private
// session token. The session token remains unavailable to browser scripts.
func SessionCSRF(token string) (string, []byte, error) {
	if _, err := DigestOpaqueToken(token, "session"); err != nil {
		return "", nil, err
	}
	hash := sha256.Sum256([]byte("bh-lisenhold:session-csrf:v1:" + token))
	csrf := base64.RawURLEncoding.EncodeToString(hash[:])
	binding, err := DigestOpaqueToken(csrf, "csrf")
	return csrf, binding, err
}
