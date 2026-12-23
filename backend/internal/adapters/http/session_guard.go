package http

import (
	"context"
	"crypto/hmac"
	"crypto/sha256"
	"crypto/subtle"
	"encoding/base64"
	"encoding/binary"
	"net/http"
	"net/netip"
	"net/url"
	"strings"
	"time"

	"github.com/Franco-Benites/BH-Lisenhold/backend/internal/identity/application"
	"github.com/Franco-Benites/BH-Lisenhold/backend/internal/identity/domain"
)

const (
	SessionCookie          = "__Host-session"
	ClientCookie           = "__Host-client"
	ReplacementProofCookie = "__Host-replacement-proof"
	EnrollmentCookie       = "__Host-enrollment"
	SetupCookie            = "__Host-setup"
	preAuthCookie          = "__Host-preauth"
	UnitCookieAge          = 400 * 24 * time.Hour
	preAuthAge             = 5 * time.Minute
)

type SessionAccess interface {
	Current(context.Context, string) (application.CurrentSession, error)
	RecordAdministratorAction(context.Context, string) (application.CurrentSession, error)
	SignOut(context.Context, string) error
}

type GuardConfig struct {
	Origin         string
	CSRFKey        []byte
	TrustedProxies []netip.Prefix
	Clock          application.Clock
	Random         application.RandomBytes
}

type SessionGuard struct {
	origin   string
	key      []byte
	proxies  []netip.Prefix
	clock    application.Clock
	random   application.RandomBytes
	sessions SessionAccess
}

func NewSessionGuard(cfg GuardConfig, sessions SessionAccess) (*SessionGuard, error) {
	u, err := url.Parse(cfg.Origin)
	if err != nil || u.Scheme != "https" || u.Host == "" || u.User != nil || u.Path != "" ||
		u.RawQuery != "" || u.Fragment != "" || len(cfg.CSRFKey) < 32 || cfg.Clock == nil ||
		cfg.Random == nil || sessions == nil {
		return nil, application.ErrIdentityUnavailable
	}
	for _, proxy := range cfg.TrustedProxies {
		if !proxy.IsValid() || proxy.Bits() <= 0 || proxy != proxy.Masked() {
			return nil, application.ErrIdentityUnavailable
		}
	}
	return &SessionGuard{origin: cfg.Origin, key: append([]byte(nil), cfg.CSRFKey...),
		proxies: append([]netip.Prefix(nil), cfg.TrustedProxies...), clock: cfg.Clock, random: cfg.Random, sessions: sessions}, nil
}

func IdentityCookie(r *http.Request, name string) string {
	var value string
	for _, c := range r.Cookies() {
		if c.Name == name {
			if value != "" || c.Value == "" {
				return ""
			}
			value = c.Value
		}
	}
	return value
}

// SetIdentityCookie only permits the host-only cookies used by identity.
func SetIdentityCookie(w http.ResponseWriter, name, value string, age time.Duration) {
	switch name {
	case SessionCookie, ClientCookie, ReplacementProofCookie, EnrollmentCookie, SetupCookie, preAuthCookie:
	default:
		return
	}
	c := &http.Cookie{Name: name, Value: value, Path: "/", Secure: true, HttpOnly: true, SameSite: http.SameSiteLaxMode}
	if age < 0 {
		c.Value, c.MaxAge, c.Expires = "", -1, time.Unix(1, 0).UTC()
	} else if age > 0 {
		c.MaxAge = int(age / time.Second)
		c.Expires = time.Now().UTC().Add(age)
	}
	http.SetCookie(w, c)
}

func (g *SessionGuard) mac(label string, payload []byte) []byte {
	h := hmac.New(sha256.New, g.key)
	_, _ = h.Write([]byte(label))
	_, _ = h.Write(payload)
	return h.Sum(nil)
}

func (g *SessionGuard) preAuth(value string) ([]byte, string, bool) {
	raw, err := base64.RawURLEncoding.DecodeString(value)
	if err != nil || len(raw) != 72 || base64.RawURLEncoding.EncodeToString(raw) != value {
		return nil, "", false
	}
	payload, tag := raw[:40], raw[40:]
	if !hmac.Equal(tag, g.mac("preauth-cookie:v1:", payload)) {
		return nil, "", false
	}
	expires := time.Unix(int64(binary.BigEndian.Uint64(payload[:8])), 0)
	now := g.clock().UTC()
	if !now.Before(expires) || expires.After(now.Add(preAuthAge)) {
		return nil, "", false
	}
	binding := sha256.Sum256(append([]byte("preauth-binding:v1:"), payload[8:]...))
	csrf := base64.RawURLEncoding.EncodeToString(g.mac("preauth-csrf:v1:", payload[8:]))
	return binding[:], csrf, true
}

// PreAuthenticationProof captures a context validated at request admission.
type PreAuthenticationProof struct {
	nonce, binding [32]byte
	valid          bool
}

func (PreAuthenticationProof) String() string   { return "PreAuthenticationProof{redacted}" }
func (PreAuthenticationProof) GoString() string { return "PreAuthenticationProof{redacted}" }

func (p PreAuthenticationProof) Binding() []byte {
	if !p.valid {
		return nil
	}
	return append([]byte(nil), p.binding[:]...)
}

// BindSetupContext ties the encrypted setup context to this browser's
// pre-authentication binding without exposing its contents.
func (g *SessionGuard) BindSetupContext(proof PreAuthenticationProof, context string) (string, error) {
	if !proof.valid || context == "" || len(context) > 2400 {
		return "", application.ErrIdentityUnavailable
	}
	payload := append(append([]byte(nil), proof.binding[:]...), context...)
	tag := g.mac("setup-context:v1:", payload)
	return base64.RawURLEncoding.EncodeToString([]byte(context)) + "." + base64.RawURLEncoding.EncodeToString(tag), nil
}

func (g *SessionGuard) OpenSetupContext(proof PreAuthenticationProof, cookie string) (string, error) {
	if !proof.valid || len(cookie) > 3300 {
		return "", application.ErrInvalidOwnerSetup
	}
	encoded, signature, ok := strings.Cut(cookie, ".")
	context, err := base64.RawURLEncoding.DecodeString(encoded)
	tag, tagErr := base64.RawURLEncoding.DecodeString(signature)
	if !ok || err != nil || tagErr != nil || len(context) == 0 || len(context) > 2400 ||
		base64.RawURLEncoding.EncodeToString(context) != encoded ||
		base64.RawURLEncoding.EncodeToString(tag) != signature {
		return "", application.ErrInvalidOwnerSetup
	}
	payload := append(append([]byte(nil), proof.binding[:]...), context...)
	if !hmac.Equal(tag, g.mac("setup-context:v1:", payload)) {
		return "", application.ErrInvalidOwnerSetup
	}
	return string(context), nil
}

// RefreshPreAuthentication renews an admitted context after a successful step.
// The original cookie may expire while a password or provider check runs.
func (g *SessionGuard) RefreshPreAuthentication(w http.ResponseWriter, proof PreAuthenticationProof) {
	if !proof.valid {
		return
	}
	payload := make([]byte, 40)
	copy(payload[8:], proof.nonce[:])
	binary.BigEndian.PutUint64(payload[:8], uint64(g.clock().UTC().Add(preAuthAge).Unix()))
	value := base64.RawURLEncoding.EncodeToString(append(payload, g.mac("preauth-cookie:v1:", payload)...))
	SetIdentityCookie(w, preAuthCookie, value, preAuthAge)
}

// PreAuthenticationContext issues or reuses an expiring, authenticated context.
func (g *SessionGuard) PreAuthenticationContext(w http.ResponseWriter, r *http.Request) (string, error) {
	if _, csrf, ok := g.preAuth(IdentityCookie(r, preAuthCookie)); ok {
		return csrf, nil
	}
	payload := make([]byte, 40)
	binary.BigEndian.PutUint64(payload[:8], uint64(g.clock().UTC().Add(preAuthAge).Unix()))
	if err := g.random(payload[8:]); err != nil {
		return "", application.ErrIdentityUnavailable
	}
	value := base64.RawURLEncoding.EncodeToString(append(payload, g.mac("preauth-cookie:v1:", payload)...))
	_, csrf, ok := g.preAuth(value)
	if !ok {
		return "", application.ErrIdentityUnavailable
	}
	SetIdentityCookie(w, preAuthCookie, value, preAuthAge)
	return csrf, nil
}

func singleHeader(r *http.Request, name string) string {
	values := r.Header.Values(name)
	if len(values) != 1 {
		return ""
	}
	return values[0]
}

func (g *SessionGuard) checkOrigin(r *http.Request) error {
	if singleHeader(r, "Origin") != g.origin {
		return application.ErrInvalidCSRF
	}
	return nil
}

func (g *SessionGuard) PreAuthentication(r *http.Request) (PreAuthenticationProof, error) {
	if err := g.checkOrigin(r); err != nil {
		return PreAuthenticationProof{}, err
	}
	value := IdentityCookie(r, preAuthCookie)
	binding, csrf, ok := g.preAuth(value)
	if !ok || subtle.ConstantTimeCompare([]byte(csrf), []byte(singleHeader(r, "X-CSRF-Token"))) != 1 {
		return PreAuthenticationProof{}, application.ErrInvalidCSRF
	}
	raw, _ := base64.RawURLEncoding.DecodeString(value)
	var proof PreAuthenticationProof
	copy(proof.nonce[:], raw[8:40])
	copy(proof.binding[:], binding)
	proof.valid = true
	return proof, nil
}

// Private checks the live session and role before evaluating write protection.
func (g *SessionGuard) Private(r *http.Request, role domain.Role, write bool) (application.CurrentSession, string, error) {
	token := IdentityCookie(r, SessionCookie)
	view, err := g.sessions.Current(r.Context(), token)
	if err != nil {
		return application.CurrentSession{}, "", err
	}
	if role != "" && view.Role != role {
		return application.CurrentSession{}, "", application.ErrForbidden
	}
	if write {
		if err := g.checkOrigin(r); err != nil {
			return application.CurrentSession{}, "", err
		}
		if err := application.CheckCSRF(view, singleHeader(r, "X-CSRF-Token")); err != nil {
			return application.CurrentSession{}, "", err
		}
	}
	return view, token, nil
}

func (g *SessionGuard) RenewUnitCookies(w http.ResponseWriter, r *http.Request, view application.CurrentSession, token string) {
	if view.Role == domain.RoleUnit {
		SetIdentityCookie(w, SessionCookie, token, UnitCookieAge)
		if handle := IdentityCookie(r, ClientCookie); handle != "" {
			if _, err := application.DigestOpaqueToken(handle, "client"); err == nil {
				SetIdentityCookie(w, ClientCookie, handle, UnitCookieAge)
			}
		}
	}
}

func (g *SessionGuard) Sessions() SessionAccess { return g.sessions }

// RequireAdministrator protects handlers owned by other features.
func (g *SessionGuard) RequireAdministrator(next http.Handler, write bool) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Cache-Control", "no-store")
		if _, _, err := g.Private(r, domain.RoleAdministrator, write); err != nil {
			WriteIdentityFailure(w, err)
			return
		}
		next.ServeHTTP(w, r)
	})
}

func (g *SessionGuard) Source(r *http.Request) (netip.Addr, error) {
	value, err := identityPeerAddress(r, g.proxies)
	if err != nil {
		return netip.Addr{}, application.ErrInvalidSignIn
	}
	addr, err := netip.ParseAddr(value)
	if err != nil || addr.Zone() != "" {
		return netip.Addr{}, application.ErrInvalidSignIn
	}
	return addr, nil
}

func ClearPreAuthentication(w http.ResponseWriter) { SetIdentityCookie(w, preAuthCookie, "", -1) }
