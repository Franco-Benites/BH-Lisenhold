// Package turnstile implements the server-side Cloudflare Turnstile Free
// Siteverify adapter for sign-in bot verification.
package turnstile

import (
	"bytes"
	"context"
	"crypto/sha256"
	"encoding/binary"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"mime"
	"net"
	"net/http"
	"net/netip"
	"net/url"
	"strings"
	"time"
	"unicode"
	"unicode/utf8"

	"github.com/Franco-Benites/BH-Lisenhold/backend/internal/identity/application"
	"github.com/Franco-Benites/BH-Lisenhold/backend/internal/identity/domain"
)

const (
	defaultBudget   = 3 * time.Second
	maxAttempts     = 2
	maxTokenLength  = 2048
	maxResponseBody = 16 << 10

	actionAdminSignIn = "admin_sign_in"
	actionUnitSignIn  = "unit_sign_in"
)

var (
	// ErrProviderUnavailable indicates a verification outage, misconfiguration,
	// or malformed/incompatible Siteverify response. It never carries secrets,
	// tokens, URLs, or provider payloads.
	ErrProviderUnavailable = errors.New("turnstile verification unavailable")
	// ErrInvalidAttempt indicates a missing or malformed attempt identifier.
	ErrInvalidAttempt = errors.New("turnstile invalid attempt")
	// ErrInvalidForm indicates an unsupported sign-in form selector.
	ErrInvalidForm = errors.New("turnstile invalid sign-in form")
	// ErrInvalidConfig indicates missing runtime prerequisites such as context.
	ErrInvalidConfig = errors.New("turnstile invalid configuration")

	attemptIdempotencyNamespace = [16]byte{
		0x8e, 0x4c, 0x2f, 0x1a, 0x7b, 0x3d, 0x4e, 0x91,
		0xa5, 0x62, 0x1c, 0xd8, 0x4f, 0x73, 0x9a, 0x2b,
	}
)

// Verifier validates Turnstile widget tokens against Cloudflare Siteverify.
// Cross-attempt token digest reservations and rate limits belong to T036.
type Verifier struct {
	endpoint string
	hostname string
	secret   string
	client   *http.Client
	budget   time.Duration
	cfgValid bool
}

var _ application.SignInVerifier = (*Verifier)(nil)

// NewVerifier constructs a fail-closed Siteverify adapter bound to the
// configured endpoint, hostname, and server-side secret. It copies client
// without mutating it and disables redirects so secrets and tokens are never
// forwarded to another host.
func NewVerifier(endpoint, hostname, secret string, client *http.Client) *Verifier {
	return NewVerifierWithBudget(endpoint, hostname, secret, client, defaultBudget)
}

// NewVerifierWithBudget bounds the complete verification attempt, including retries.
func NewVerifierWithBudget(endpoint, hostname, secret string, client *http.Client, budget time.Duration) *Verifier {
	copied := &http.Client{}
	if client != nil {
		*copied = *client
	}
	copied.CheckRedirect = func(*http.Request, []*http.Request) error {
		return http.ErrUseLastResponse
	}
	valid := budget > 0 && budget <= defaultBudget && isValidEndpoint(endpoint) && isValidHostname(hostname) && isValidSecret(secret)
	return &Verifier{
		endpoint: endpoint,
		hostname: strings.ToLower(hostname),
		secret:   secret,
		client:   copied,
		budget:   budget,
		cfgValid: valid,
	}
}

// Verify checks one Turnstile token server-side for the selected sign-in form.
// Rejection returns (false, nil). Provider outages, invalid configuration,
// malformed responses, and cancellation return a non-nil redacted error.
func (v *Verifier) Verify(ctx context.Context, attempt domain.AttemptID, form application.SignInForm, token string) (bool, error) {
	if ctx == nil {
		return false, ErrInvalidConfig
	}
	if err := ctx.Err(); err != nil {
		return false, err
	}
	if v == nil || !v.cfgValid {
		return false, ErrProviderUnavailable
	}
	wantAction, ok := expectedAction(form)
	if !ok {
		return false, ErrInvalidForm
	}
	if !isValidAttemptID(attempt) {
		return false, ErrInvalidAttempt
	}
	if !isValidToken(token) {
		return false, nil
	}

	payload := url.Values{
		"secret":          {v.secret},
		"response":        {token},
		"idempotency_key": {deriveIdempotencyKey(wantAction, attempt)},
	}.Encode()

	budgetCtx, cancel := context.WithTimeout(ctx, v.budget)
	defer cancel()

	var lastErr error
	for i := 0; i < maxAttempts; i++ {
		if ctxErr := ctx.Err(); ctxErr != nil {
			return false, ctxErr
		}
		if budgetCtx.Err() != nil {
			return false, fmt.Errorf("%w: %w", ErrProviderUnavailable, context.DeadlineExceeded)
		}
		verified, retryable, err := v.callOnce(budgetCtx, payload, wantAction)
		if ctxErr := ctx.Err(); ctxErr != nil {
			return false, ctxErr
		}
		if budgetCtx.Err() != nil {
			return false, fmt.Errorf("%w: %w", ErrProviderUnavailable, context.DeadlineExceeded)
		}
		if err == nil {
			return verified, nil
		}
		lastErr = err
		if !retryable {
			return false, err
		}
	}
	return false, lastErr
}

func (v *Verifier) callOnce(ctx context.Context, encodedBody, wantAction string) (verified, retryable bool, err error) {
	req, err := http.NewRequestWithContext(ctx, http.MethodPost, v.endpoint, strings.NewReader(encodedBody))
	if err != nil {
		return false, false, ErrProviderUnavailable
	}
	req.Header.Set("Content-Type", "application/x-www-form-urlencoded")
	req.Header.Set("Accept", "application/json")

	resp, err := v.client.Do(req)
	if err != nil {
		if ctxErr := ctx.Err(); ctxErr != nil {
			return false, false, ctxErr
		}
		return false, isTransientTransportError(err), ErrProviderUnavailable
	}
	defer func() { _ = resp.Body.Close() }()

	if resp.StatusCode != http.StatusOK {
		return false, isTransientHTTPStatus(resp.StatusCode), ErrProviderUnavailable
	}
	if !isAcceptedContentType(resp.Header.Get("Content-Type")) {
		return false, false, ErrProviderUnavailable
	}

	body, err := io.ReadAll(io.LimitReader(resp.Body, maxResponseBody+1))
	if err != nil {
		if ctxErr := ctx.Err(); ctxErr != nil {
			return false, false, ctxErr
		}
		return false, isTransientTransportError(err), ErrProviderUnavailable
	}
	if len(body) > maxResponseBody || !utf8.Valid(body) {
		return false, false, ErrProviderUnavailable
	}

	parsed, err := decodeSiteverifyResponse(body)
	if err != nil {
		return false, false, ErrProviderUnavailable
	}
	return v.evaluateResponse(parsed, wantAction)
}

func (v *Verifier) evaluateResponse(parsed siteverifyResponse, wantAction string) (verified, retryable bool, err error) {
	if !parsed.success {
		return classifyErrorCodes(parsed.errorCodes)
	}
	if len(parsed.errorCodes) > 0 {
		return false, false, ErrProviderUnavailable
	}
	if !parsed.hasHostname || parsed.hostname == "" || !parsed.hasAction || parsed.action == "" {
		return false, false, ErrProviderUnavailable
	}
	if !isValidHostname(parsed.hostname) || !sameHostname(parsed.hostname, v.hostname) {
		return false, false, nil
	}
	if parsed.action != wantAction {
		return false, false, nil
	}
	return true, false, nil
}

func classifyErrorCodes(codes []string) (verified, retryable bool, err error) {
	if len(codes) == 0 {
		return false, false, ErrProviderUnavailable
	}
	var hasTokenRejection, hasInternalError bool
	for _, code := range codes {
		switch code {
		case "missing-input-secret", "invalid-input-secret", "bad-request":
			return false, false, ErrProviderUnavailable
		case "missing-input-response", "invalid-input-response", "timeout-or-duplicate":
			hasTokenRejection = true
		case "internal-error":
			hasInternalError = true
		default:
			return false, false, ErrProviderUnavailable
		}
	}
	if hasTokenRejection {
		return false, false, nil
	}
	if hasInternalError {
		return false, true, ErrProviderUnavailable
	}
	return false, false, ErrProviderUnavailable
}

type siteverifyResponse struct {
	success     bool
	hostname    string
	hasHostname bool
	action      string
	hasAction   bool
	errorCodes  []string
}

func decodeSiteverifyResponse(body []byte) (siteverifyResponse, error) {
	var res siteverifyResponse
	dec := json.NewDecoder(bytes.NewReader(body))
	tok, err := dec.Token()
	if err != nil || tok != json.Delim('{') {
		return siteverifyResponse{}, ErrProviderUnavailable
	}
	var hasSuccess bool
	seen := make(map[string]struct{}, 8)
	for dec.More() {
		keyTok, err := dec.Token()
		if err != nil {
			return siteverifyResponse{}, ErrProviderUnavailable
		}
		key, ok := keyTok.(string)
		if !ok {
			return siteverifyResponse{}, ErrProviderUnavailable
		}
		if _, dup := seen[key]; dup {
			return siteverifyResponse{}, ErrProviderUnavailable
		}
		seen[key] = struct{}{}

		var raw json.RawMessage
		if err := dec.Decode(&raw); err != nil || len(raw) == 0 {
			return siteverifyResponse{}, ErrProviderUnavailable
		}
		switch key {
		case "success":
			if raw[0] == 'n' || json.Unmarshal(raw, &res.success) != nil {
				return siteverifyResponse{}, ErrProviderUnavailable
			}
			hasSuccess = true
		case "hostname":
			if raw[0] == 'n' || json.Unmarshal(raw, &res.hostname) != nil {
				return siteverifyResponse{}, ErrProviderUnavailable
			}
			res.hasHostname = true
		case "action":
			if raw[0] == 'n' || json.Unmarshal(raw, &res.action) != nil {
				return siteverifyResponse{}, ErrProviderUnavailable
			}
			res.hasAction = true
		case "error-codes":
			if raw[0] != '[' {
				return siteverifyResponse{}, ErrProviderUnavailable
			}
			var items []json.RawMessage
			if json.Unmarshal(raw, &items) != nil {
				return siteverifyResponse{}, ErrProviderUnavailable
			}
			res.errorCodes = make([]string, 0, len(items))
			for _, item := range items {
				if len(item) == 0 || item[0] == 'n' {
					return siteverifyResponse{}, ErrProviderUnavailable
				}
				var code string
				if json.Unmarshal(item, &code) != nil {
					return siteverifyResponse{}, ErrProviderUnavailable
				}
				res.errorCodes = append(res.errorCodes, code)
			}
		}
	}
	end, err := dec.Token()
	if err != nil || end != json.Delim('}') || !hasSuccess {
		return siteverifyResponse{}, ErrProviderUnavailable
	}
	if err := dec.Decode(new(json.RawMessage)); err != io.EOF {
		return siteverifyResponse{}, ErrProviderUnavailable
	}
	return res, nil
}

func expectedAction(form application.SignInForm) (string, bool) {
	switch form {
	case application.AdministratorSignIn:
		return actionAdminSignIn, true
	case application.UnitSignIn:
		return actionUnitSignIn, true
	default:
		return "", false
	}
}

// deriveIdempotencyKey computes a deterministic RFC 9562 UUIDv8 from the
// fixed namespace, expected action, and attempt ID so internal retries and
// repeated direct submissions for the same attempt share one Siteverify key.
func deriveIdempotencyKey(action string, attempt domain.AttemptID) string {
	h := sha256.New()
	_, _ = h.Write(attemptIdempotencyNamespace[:])
	writeLengthPrefixed(h, action)
	writeLengthPrefixed(h, string(attempt))
	var sum [sha256.Size]byte
	h.Sum(sum[:0])

	var u [16]byte
	copy(u[:], sum[:16])
	u[6] = (u[6] & 0x0f) | 0x80 // RFC 9562 version 8
	u[8] = (u[8] & 0x3f) | 0x80 // RFC 4122/9562 variant
	return fmt.Sprintf("%08x-%04x-%04x-%04x-%012x",
		u[0:4], u[4:6], u[6:8], u[8:10], u[10:16])
}

func writeLengthPrefixed(w io.Writer, s string) {
	var lenBuf [8]byte
	binary.BigEndian.PutUint64(lenBuf[:], uint64(len(s)))
	_, _ = w.Write(lenBuf[:])
	_, _ = io.WriteString(w, s)
}

func isTransientHTTPStatus(status int) bool {
	switch status {
	case http.StatusTooManyRequests,
		http.StatusInternalServerError,
		http.StatusBadGateway,
		http.StatusServiceUnavailable,
		http.StatusGatewayTimeout:
		return true
	default:
		return false
	}
}

func isTransientTransportError(err error) bool {
	if errors.Is(err, context.DeadlineExceeded) || errors.Is(err, io.EOF) || errors.Is(err, io.ErrUnexpectedEOF) {
		return true
	}
	var netErr net.Error
	if errors.As(err, &netErr) && netErr.Timeout() {
		return true
	}
	var opErr *net.OpError
	return errors.As(err, &opErr)
}

func isAcceptedContentType(header string) bool {
	if header == "" {
		return true
	}
	media, _, err := mime.ParseMediaType(header)
	if err != nil {
		return false
	}
	// Accept text/plain strictly because Go httptest handlers encoding JSON
	// without setting Content-Type default to text/plain; the body is still
	// decoded strictly as a single JSON object.
	return media == "application/json" || media == "text/plain"
}

func isValidEndpoint(raw string) bool {
	if raw == "" || strings.IndexFunc(raw, unicode.IsSpace) >= 0 || strings.IndexFunc(raw, unicode.IsControl) >= 0 {
		return false
	}
	u, err := url.Parse(raw)
	if err != nil || u.Opaque != "" || u.User != nil || u.RawQuery != "" || u.Fragment != "" || u.Host == "" || u.Hostname() == "" {
		return false
	}
	switch u.Scheme {
	case "https":
		return true
	case "http":
		return isLoopbackHost(u.Hostname())
	default:
		return false
	}
}

func isLoopbackHost(host string) bool {
	if strings.EqualFold(host, "localhost") {
		return true
	}
	addr, err := netip.ParseAddr(host)
	return err == nil && addr.IsLoopback()
}

func isValidHostname(host string) bool {
	if len(host) == 0 || len(host) > 253 {
		return false
	}
	if ip, err := netip.ParseAddr(host); err == nil {
		return ip.Zone() == "" && !ip.Is4In6()
	}
	labels := strings.Split(host, ".")
	for _, label := range labels {
		if len(label) == 0 || len(label) > 63 {
			return false
		}
		if label[0] == '-' || label[len(label)-1] == '-' {
			return false
		}
		for i := 0; i < len(label); i++ {
			c := label[i]
			if !((c >= 'a' && c <= 'z') || (c >= 'A' && c <= 'Z') || (c >= '0' && c <= '9') || c == '-') {
				return false
			}
		}
	}
	return true
}

func sameHostname(a, b string) bool {
	first, errA := netip.ParseAddr(a)
	second, errB := netip.ParseAddr(b)
	if errA == nil && errB == nil {
		return first == second
	}
	return strings.EqualFold(a, b)
}

func isValidSecret(secret string) bool {
	return secret != "" && strings.IndexFunc(secret, unicode.IsSpace) < 0 && strings.IndexFunc(secret, unicode.IsControl) < 0
}

func isValidAttemptID(attempt domain.AttemptID) bool {
	s := string(attempt)
	return s != "" && strings.IndexFunc(s, unicode.IsSpace) < 0 && strings.IndexFunc(s, unicode.IsControl) < 0
}

func isValidToken(token string) bool {
	if token == "" || len(token) > maxTokenLength {
		return false
	}
	return strings.IndexFunc(token, unicode.IsSpace) < 0 && strings.IndexFunc(token, unicode.IsControl) < 0
}
