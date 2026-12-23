package turnstile

import (
	"context"
	"encoding/json"
	"errors"
	"io"
	"net/http"
	"net/http/httptest"
	"regexp"
	"strings"
	"sync/atomic"
	"testing"
	"time"

	"github.com/Franco-Benites/BH-Lisenhold/backend/internal/identity/application"
	"github.com/Franco-Benites/BH-Lisenhold/backend/internal/identity/domain"
)

func TestVerifierUsesConfiguredTotalBudget(t *testing.T) {
	var calls atomic.Int32
	client := &http.Client{Transport: roundTripFunc(func(r *http.Request) (*http.Response, error) {
		calls.Add(1)
		<-r.Context().Done()
		return nil, r.Context().Err()
	})}
	v := NewVerifierWithBudget("https://example.invalid/siteverify", "example.invalid", "synthetic-secret", client, 10*time.Millisecond)
	if ok, err := v.Verify(context.Background(), "attempt", application.AdministratorSignIn, "synthetic-token"); ok || err == nil || calls.Load() != 1 {
		t.Fatal("configured verification budget was not enforced")
	}
	v = NewVerifierWithBudget("https://example.invalid/siteverify", "example.invalid", "synthetic-secret", client, 0)
	if ok, err := v.Verify(context.Background(), "attempt", application.AdministratorSignIn, "synthetic-token"); ok || err == nil || calls.Load() != 1 {
		t.Fatal("invalid budget reached the provider")
	}
	v = NewVerifierWithBudget("https://example.invalid/siteverify", "example.invalid", "synthetic-secret", client, 4*time.Second)
	if ok, err := v.Verify(context.Background(), "attempt", application.AdministratorSignIn, "synthetic-token"); ok || err == nil || calls.Load() != 1 {
		t.Fatal("excessive budget reached the provider")
	}
}

func TestVerifierAcceptsEquivalentIPv6Hostnames(t *testing.T) {
	client := &http.Client{Transport: roundTripFunc(func(*http.Request) (*http.Response, error) {
		return &http.Response{StatusCode: 200, Header: http.Header{"Content-Type": {"application/json"}},
			Body: io.NopCloser(strings.NewReader(`{"success":true,"hostname":"0:0:0:0:0:0:0:1","action":"admin_sign_in"}`))}, nil
	})}
	v := NewVerifier("https://example.invalid/siteverify", "::1", "synthetic-secret", client)
	if ok, err := v.Verify(context.Background(), "attempt", application.AdministratorSignIn, "synthetic-token"); !ok || err != nil {
		t.Fatal("equivalent IPv6 hostnames were rejected")
	}
}

// NewVerifier(endpoint, hostname, secret, client) constructs the Siteverify adapter.
func TestVerifyRequiresMatchingHostnameAndAction(t *testing.T) {
	for _, tc := range []struct {
		name, hostname, action string
		success, want          bool
	}{
		{"valid", "example.test", "admin_sign_in", true, true},
		{"hostname mismatch", "other.test", "admin_sign_in", true, false},
		{"role mismatch", "example.test", "unit_sign_in", true, false},
		{"expired", "example.test", "admin_sign_in", false, false},
	} {
		t.Run(tc.name, func(t *testing.T) {
			var calls atomic.Int32
			srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
				calls.Add(1)
				payload := map[string]any{"success": tc.success, "hostname": tc.hostname, "action": tc.action}
				if !tc.success {
					payload["error-codes"] = []string{"timeout-or-duplicate"}
				}
				_ = json.NewEncoder(w).Encode(payload)
			}))
			defer srv.Close()
			v := NewVerifier(srv.URL, "example.test", "secret", srv.Client())
			got, err := v.Verify(context.Background(), domain.AttemptID("attempt"), application.AdministratorSignIn, "token")
			if err != nil || got != tc.want {
				t.Fatalf("got %v, error %v", got, err)
			}
			if calls.Load() != 1 {
				t.Fatalf("calls=%d", calls.Load())
			}
		})
	}
}
func TestVerifyRejectsMissingTokenWithoutProviderCall(t *testing.T) {
	var calls atomic.Int32
	srv := httptest.NewServer(http.HandlerFunc(func(http.ResponseWriter, *http.Request) { calls.Add(1) }))
	defer srv.Close()
	v := NewVerifier(srv.URL, "example.test", "secret", srv.Client())
	ok, err := v.Verify(context.Background(), domain.AttemptID("attempt"), application.UnitSignIn, "")
	if ok || err != nil || calls.Load() != 0 {
		t.Fatalf("ok=%v error=%v calls=%d", ok, err, calls.Load())
	}
}

func TestVerifyRetriesTransientFailureOnce(t *testing.T) {
	var calls atomic.Int32
	var firstKey string
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		_ = r.ParseForm()
		key := r.Form.Get("idempotency_key")
		if calls.Add(1) == 1 {
			firstKey = key
			http.Error(w, "unavailable", http.StatusServiceUnavailable)
			return
		}
		if key == "" || key != firstKey {
			t.Errorf("retry changed idempotency key")
		}
		_ = json.NewEncoder(w).Encode(map[string]any{"success": true, "hostname": "example.test", "action": "unit_sign_in"})
	}))
	defer srv.Close()
	v := NewVerifier(srv.URL, "example.test", "secret", srv.Client())
	ok, err := v.Verify(context.Background(), domain.AttemptID("attempt"), application.UnitSignIn, "token")
	if err != nil || !ok || calls.Load() != 2 {
		t.Fatalf("ok=%v error=%v calls=%d", ok, err, calls.Load())
	}
}

func TestVerifyRejectsProviderTokenFailures(t *testing.T) {
	for _, code := range []string{"timeout-or-duplicate", "invalid-input-response", "missing-input-response"} {
		t.Run(code, func(t *testing.T) {
			var calls atomic.Int32
			srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
				calls.Add(1)
				_ = json.NewEncoder(w).Encode(map[string]any{"success": false, "error-codes": []string{code}})
			}))
			defer srv.Close()
			v := NewVerifier(srv.URL, "example.test", "secret", srv.Client())
			ok, err := v.Verify(context.Background(), domain.AttemptID("attempt"), application.UnitSignIn, "token")
			if ok || err != nil || calls.Load() != 1 {
				t.Fatalf("ok=%v err=%v calls=%d", ok, err, calls.Load())
			}
		})
	}
}

func TestVerifyExhaustsTransientRetryBudget(t *testing.T) {
	var calls atomic.Int32
	var key string
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if err := r.ParseForm(); err != nil {
			t.Error(err)
		}
		current := r.Form.Get("idempotency_key")
		if calls.Add(1) == 1 {
			key = current
		} else if current != key {
			t.Error("retry changed idempotency key")
		}
		http.Error(w, "unavailable", http.StatusServiceUnavailable)
	}))
	defer srv.Close()
	v := NewVerifier(srv.URL, "example.test", "secret", srv.Client())
	ok, err := v.Verify(context.Background(), domain.AttemptID("attempt"), application.UnitSignIn, "token")
	if ok || err == nil || calls.Load() != 2 || key == "" {
		t.Fatalf("ok=%v err=%v calls=%d key present=%v", ok, err, calls.Load(), key != "")
	}
}

func TestVerifyRepeatedDirectSubmissionKeepsOneProviderOperation(t *testing.T) {
	var calls atomic.Int32
	var effects atomic.Int32
	var firstKey string
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if err := r.ParseForm(); err != nil {
			t.Error(err)
		}
		key := r.Form.Get("idempotency_key")
		if key == "" {
			t.Error("missing provider idempotency key")
		}
		if calls.Add(1) == 1 {
			firstKey = key
			effects.Add(1)
		} else if key != firstKey {
			t.Error("a repeated direct submission changed the provider operation")
		} else {
			// Siteverify idempotency returns the same result for the same attempt.
		}
		_ = json.NewEncoder(w).Encode(map[string]any{
			"success": true, "hostname": "example.test", "action": "unit_sign_in",
		})
	}))
	defer srv.Close()
	v := NewVerifier(srv.URL, "example.test", "secret", srv.Client())
	for i := 0; i < 2; i++ {
		ok, err := v.Verify(context.Background(), domain.AttemptID("same-attempt"), application.UnitSignIn, "widget-proof")
		if err != nil || !ok {
			t.Fatalf("submission %d: verified=%v error=%v", i+1, ok, err)
		}
	}
	if calls.Load() != 2 || effects.Load() != 1 {
		t.Fatalf("provider calls=%d external operations=%d", calls.Load(), effects.Load())
	}
}

func TestVerifyHonorsCancelledRequest(t *testing.T) {
	var calls atomic.Int32
	srv := httptest.NewServer(http.HandlerFunc(func(http.ResponseWriter, *http.Request) { calls.Add(1) }))
	defer srv.Close()
	v := NewVerifier(srv.URL, "example.test", "secret", srv.Client())
	ctx, cancel := context.WithCancel(context.Background())
	cancel()
	ok, err := v.Verify(ctx, domain.AttemptID("attempt"), application.UnitSignIn, "token")
	if ok || err == nil || calls.Load() != 0 {
		t.Fatalf("ok=%v err=%v calls=%d", ok, err, calls.Load())
	}
}

func TestVerifyStopsWhenDeadlineExpires(t *testing.T) {
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		_, _ = io.Copy(io.Discard, r.Body)
		<-r.Context().Done()
	}))
	defer srv.Close()
	v := NewVerifier(srv.URL, "example.test", "secret", srv.Client())
	ctx, cancel := context.WithTimeout(context.Background(), 50*time.Millisecond)
	defer cancel()
	ok, err := v.Verify(ctx, domain.AttemptID("attempt"), application.UnitSignIn, "token")
	if ok || err == nil {
		t.Fatalf("ok=%v err=%v", ok, err)
	}
}

var uuidPattern = regexp.MustCompile(`^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$`)

func TestVerifyRequestShapeAndIdempotencyKeyStability(t *testing.T) {
	var keys []string
	var seq atomic.Int32
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.Method != http.MethodPost {
			t.Errorf("method=%s, want POST", r.Method)
		}
		if ct := r.Header.Get("Content-Type"); !strings.HasPrefix(ct, "application/x-www-form-urlencoded") {
			t.Errorf("content-type=%q", ct)
		}
		if err := r.ParseForm(); err != nil {
			t.Errorf("parse form: %v", err)
		}
		if r.Form.Get("secret") != "synthetic-secret" || r.Form.Get("response") != "synthetic-token" {
			t.Errorf("unexpected form fields")
		}
		keys = append(keys, r.Form.Get("idempotency_key"))
		action := "admin_sign_in"
		if seq.Add(1) == 4 {
			action = "unit_sign_in"
		}
		w.Header().Set("Content-Type", "application/json")
		_ = json.NewEncoder(w).Encode(map[string]any{
			"success":      true,
			"hostname":     "example.test",
			"action":       action,
			"error-codes":  []string{},
			"challenge_ts": "2026-12-21T12:00:00Z",
		})
	}))
	defer srv.Close()

	v := NewVerifier(srv.URL, "example.test", "synthetic-secret", srv.Client())
	cases := []struct {
		attempt domain.AttemptID
		form    application.SignInForm
	}{
		{"attempt-a", application.AdministratorSignIn},
		{"attempt-a", application.AdministratorSignIn},
		{"attempt-b", application.AdministratorSignIn},
		{"attempt-a", application.UnitSignIn},
	}
	for i, tc := range cases {
		ok, err := v.Verify(context.Background(), tc.attempt, tc.form, "synthetic-token")
		if err != nil || !ok {
			t.Fatalf("case %d: ok=%v err=%v", i, ok, err)
		}
	}
	for i, k := range keys {
		if !uuidPattern.MatchString(k) {
			t.Fatalf("key[%d]=%q is not a valid UUID", i, k)
		}
	}
	if keys[0] != keys[1] {
		t.Fatalf("same attempt produced different keys: %q vs %q", keys[0], keys[1])
	}
	if keys[0] == keys[2] {
		t.Fatalf("distinct attempts collided on key %q", keys[0])
	}
	if keys[0] == keys[3] {
		t.Fatalf("distinct forms collided on key %q", keys[0])
	}
}

func TestVerifyActionAndHostnameBoundaries(t *testing.T) {
	for _, tc := range []struct {
		name     string
		form     application.SignInForm
		hostname string
		action   string
		wantOK   bool
		wantErr  bool
	}{
		{"unit valid", application.UnitSignIn, "example.test", "unit_sign_in", true, false},
		{"unit with admin action", application.UnitSignIn, "example.test", "admin_sign_in", false, false},
		{"hostname case insensitive", application.AdministratorSignIn, "EXAMPLE.TEST", "admin_sign_in", true, false},
		{"hostname trailing dot", application.AdministratorSignIn, "example.test.", "admin_sign_in", false, false},
		{"hostname subdomain", application.AdministratorSignIn, "sub.example.test", "admin_sign_in", false, false},
		{"hostname with port", application.AdministratorSignIn, "example.test:443", "admin_sign_in", false, false},
		{"action wrong casing", application.AdministratorSignIn, "example.test", "Admin_Sign_In", false, false},
		{"missing hostname on success", application.AdministratorSignIn, "", "admin_sign_in", false, true},
		{"missing action on success", application.AdministratorSignIn, "example.test", "", false, true},
	} {
		t.Run(tc.name, func(t *testing.T) {
			srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
				payload := map[string]any{"success": true}
				if tc.hostname != "" {
					payload["hostname"] = tc.hostname
				}
				if tc.action != "" {
					payload["action"] = tc.action
				}
				w.Header().Set("Content-Type", "application/json")
				_ = json.NewEncoder(w).Encode(payload)
			}))
			defer srv.Close()
			v := NewVerifier(srv.URL, "example.test", "secret", srv.Client())
			ok, err := v.Verify(context.Background(), domain.AttemptID("attempt"), tc.form, "token")
			if ok != tc.wantOK || (err != nil) != tc.wantErr {
				t.Fatalf("ok=%v err=%v, want ok=%v err=%v", ok, err, tc.wantOK, tc.wantErr)
			}
		})
	}
}

func TestVerifyRejectsInvalidTokensWithoutProviderCall(t *testing.T) {
	var calls atomic.Int32
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		calls.Add(1)
		w.Header().Set("Content-Type", "application/json")
		_ = json.NewEncoder(w).Encode(map[string]any{"success": true, "hostname": "example.test", "action": "unit_sign_in"})
	}))
	defer srv.Close()
	v := NewVerifier(srv.URL, "example.test", "secret", srv.Client())
	for _, tc := range []struct {
		name  string
		token string
	}{
		{"whitespace only", "   \t\n"},
		{"surrounding whitespace", " token "},
		{"control char", "tok\nen"},
		{"exceeds max length", strings.Repeat("a", 2049)},
	} {
		t.Run(tc.name, func(t *testing.T) {
			ok, err := v.Verify(context.Background(), domain.AttemptID("attempt"), application.UnitSignIn, tc.token)
			if ok || err != nil {
				t.Fatalf("ok=%v err=%v", ok, err)
			}
		})
	}
	if calls.Load() != 0 {
		t.Fatalf("calls=%d, want 0", calls.Load())
	}
	ok, err := v.Verify(context.Background(), domain.AttemptID("attempt"), application.UnitSignIn, strings.Repeat("a", 2048))
	if err != nil || !ok || calls.Load() != 1 {
		t.Fatalf("max-length token: ok=%v err=%v calls=%d", ok, err, calls.Load())
	}
}

func TestVerifyFailsClosedOnMalformedOrIncompatibleResponses(t *testing.T) {
	for _, tc := range []struct {
		name        string
		contentType string
		body        string
	}{
		{"malformed json", "application/json", "{not-json"},
		{"trailing garbage", "application/json", `{"success":true,"hostname":"example.test","action":"unit_sign_in"}{"extra":1}`},
		{"missing success", "application/json", `{"hostname":"example.test","action":"unit_sign_in"}`},
		{"string success", "application/json", `{"success":"true","hostname":"example.test","action":"unit_sign_in"}`},
		{"null success", "application/json", `{"success":null,"hostname":"example.test","action":"unit_sign_in"}`},
		{"duplicate key", "application/json", `{"success":false,"success":true,"hostname":"example.test","action":"unit_sign_in"}`},
		{"success with error codes", "application/json", `{"success":true,"hostname":"example.test","action":"unit_sign_in","error-codes":["internal-error"]}`},
		{"non-string hostname", "application/json", `{"success":true,"hostname":123,"action":"unit_sign_in"}`},
		{"non-string action", "application/json", `{"success":true,"hostname":"example.test","action":true}`},
		{"invalid error codes type", "application/json", `{"success":false,"error-codes":"timeout-or-duplicate"}`},
		{"mixed error codes element", "application/json", `{"success":false,"error-codes":["timeout-or-duplicate",42]}`},
		{"html response", "text/html; charset=utf-8", `{"success":true,"hostname":"example.test","action":"unit_sign_in"}`},
		{"oversized body", "application/json", `{"success":true,"hostname":"example.test","action":"unit_sign_in","cdata":"` + strings.Repeat("x", 17000) + `"}`},
	} {
		t.Run(tc.name, func(t *testing.T) {
			var calls atomic.Int32
			srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
				calls.Add(1)
				w.Header().Set("Content-Type", tc.contentType)
				_, _ = io.WriteString(w, tc.body)
			}))
			defer srv.Close()
			v := NewVerifier(srv.URL, "example.test", "secret", srv.Client())
			ok, err := v.Verify(context.Background(), domain.AttemptID("attempt"), application.UnitSignIn, "token")
			if ok || !errors.Is(err, ErrProviderUnavailable) || calls.Load() != 1 {
				t.Fatalf("ok=%v err=%v calls=%d", ok, err, calls.Load())
			}
		})
	}
}

func TestVerifyDefinitiveProviderErrorsDoNotRetry(t *testing.T) {
	for _, tc := range []struct {
		name   string
		status int
		body   string
	}{
		{"http 400", http.StatusBadRequest, "bad"},
		{"http 401", http.StatusUnauthorized, "unauthorized"},
		{"http 403", http.StatusForbidden, "forbidden"},
		{"http 404", http.StatusNotFound, "missing"},
		{"missing-input-secret", http.StatusOK, `{"success":false,"error-codes":["missing-input-secret"]}`},
		{"invalid-input-secret", http.StatusOK, `{"success":false,"error-codes":["invalid-input-secret"]}`},
		{"bad-request code", http.StatusOK, `{"success":false,"error-codes":["bad-request"]}`},
	} {
		t.Run(tc.name, func(t *testing.T) {
			var calls atomic.Int32
			srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
				calls.Add(1)
				w.Header().Set("Content-Type", "application/json")
				w.WriteHeader(tc.status)
				_, _ = io.WriteString(w, tc.body)
			}))
			defer srv.Close()
			v := NewVerifier(srv.URL, "example.test", "secret", srv.Client())
			ok, err := v.Verify(context.Background(), domain.AttemptID("attempt"), application.UnitSignIn, "token")
			if ok || !errors.Is(err, ErrProviderUnavailable) || calls.Load() != 1 {
				t.Fatalf("ok=%v err=%v calls=%d", ok, err, calls.Load())
			}
		})
	}

	t.Run("redirect not followed", func(t *testing.T) {
		var targetCalls atomic.Int32
		target := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			targetCalls.Add(1)
			w.Header().Set("Content-Type", "application/json")
			_ = json.NewEncoder(w).Encode(map[string]any{"success": true, "hostname": "example.test", "action": "unit_sign_in"})
		}))
		defer target.Close()
		var calls atomic.Int32
		srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			calls.Add(1)
			http.Redirect(w, r, target.URL, http.StatusTemporaryRedirect)
		}))
		defer srv.Close()
		v := NewVerifier(srv.URL, "example.test", "secret", srv.Client())
		ok, err := v.Verify(context.Background(), domain.AttemptID("attempt"), application.UnitSignIn, "token")
		if ok || !errors.Is(err, ErrProviderUnavailable) || calls.Load() != 1 || targetCalls.Load() != 0 {
			t.Fatalf("ok=%v err=%v calls=%d targetCalls=%d", ok, err, calls.Load(), targetCalls.Load())
		}
	})
}

func TestVerifyRetriesInternalErrorAndTransientStatusesOnce(t *testing.T) {
	for _, tc := range []struct {
		name   string
		status int
		body   string
	}{
		{"internal-error", http.StatusOK, `{"success":false,"error-codes":["internal-error"]}`},
		{"http 429", http.StatusTooManyRequests, "rate limited"},
		{"http 500", http.StatusInternalServerError, "boom"},
		{"http 502", http.StatusBadGateway, "bad gateway"},
		{"http 504", http.StatusGatewayTimeout, "timeout"},
	} {
		t.Run(tc.name, func(t *testing.T) {
			var calls atomic.Int32
			var firstKey string
			srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
				_ = r.ParseForm()
				key := r.Form.Get("idempotency_key")
				if calls.Add(1) == 1 {
					firstKey = key
					w.WriteHeader(tc.status)
					_, _ = io.WriteString(w, tc.body)
					return
				}
				if key != firstKey || !uuidPattern.MatchString(key) {
					t.Errorf("retry idempotency key mismatch: %q vs %q", key, firstKey)
				}
				w.Header().Set("Content-Type", "application/json")
				_ = json.NewEncoder(w).Encode(map[string]any{"success": true, "hostname": "example.test", "action": "unit_sign_in"})
			}))
			defer srv.Close()
			v := NewVerifier(srv.URL, "example.test", "secret", srv.Client())
			ok, err := v.Verify(context.Background(), domain.AttemptID("attempt"), application.UnitSignIn, "token")
			if err != nil || !ok || calls.Load() != 2 {
				t.Fatalf("ok=%v err=%v calls=%d", ok, err, calls.Load())
			}
		})
	}
}

func TestVerifyTokenRejectionPrecedesInternalError(t *testing.T) {
	var calls atomic.Int32
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		calls.Add(1)
		w.Header().Set("Content-Type", "application/json")
		_ = json.NewEncoder(w).Encode(map[string]any{
			"success":     false,
			"error-codes": []string{"internal-error", "timeout-or-duplicate"},
		})
	}))
	defer srv.Close()
	v := NewVerifier(srv.URL, "example.test", "secret", srv.Client())
	ok, err := v.Verify(context.Background(), domain.AttemptID("attempt"), application.UnitSignIn, "token")
	if ok || err != nil || calls.Load() != 1 {
		t.Fatalf("ok=%v err=%v calls=%d", ok, err, calls.Load())
	}
}

func TestVerifySharedBudgetAcrossBothAttempts(t *testing.T) {
	var calls atomic.Int32
	var keys []string
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		_ = r.ParseForm()
		keys = append(keys, r.Form.Get("idempotency_key"))
		if calls.Add(1) == 1 {
			select {
			case <-time.After(90 * time.Millisecond):
				http.Error(w, "unavailable", http.StatusServiceUnavailable)
			case <-r.Context().Done():
			}
			return
		}
		<-r.Context().Done()
	}))
	defer srv.Close()
	v := NewVerifier(srv.URL, "example.test", "secret", srv.Client())
	if v.budget != 3*time.Second {
		t.Fatalf("default budget=%s, want 3s", v.budget)
	}
	v.budget = 160 * time.Millisecond

	start := time.Now()
	ok, err := v.Verify(context.Background(), domain.AttemptID("shared-budget"), application.UnitSignIn, "token")
	elapsed := time.Since(start)
	if ok || !errors.Is(err, ErrProviderUnavailable) || !errors.Is(err, context.DeadlineExceeded) {
		t.Fatalf("ok=%v err=%v", ok, err)
	}
	if calls.Load() != 2 || len(keys) != 2 || keys[0] != keys[1] {
		t.Fatalf("calls=%d keys=%v", calls.Load(), keys)
	}
	if elapsed >= 280*time.Millisecond {
		t.Fatalf("retry did not share budget: elapsed=%s", elapsed)
	}
}

func TestVerifyDoesNotRetryAfterCallerCancellation(t *testing.T) {
	var calls atomic.Int32
	ctx, cancel := context.WithCancel(context.Background())
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		calls.Add(1)
		cancel()
		http.Error(w, "unavailable", http.StatusServiceUnavailable)
	}))
	defer srv.Close()
	v := NewVerifier(srv.URL, "example.test", "secret", srv.Client())
	ok, err := v.Verify(ctx, domain.AttemptID("attempt"), application.UnitSignIn, "token")
	if ok || !errors.Is(err, context.Canceled) || calls.Load() != 1 {
		t.Fatalf("ok=%v err=%v calls=%d", ok, err, calls.Load())
	}
}

func TestVerifyRedactsSecretsAndTokensFromErrors(t *testing.T) {
	const (
		secret = "super-secret-value-never-leak"
		token  = "widget-token-value-never-leak"
	)
	for _, tc := range []struct {
		name   string
		status int
		body   string
	}{
		{"http 503 echoes secret and token", http.StatusServiceUnavailable, "failed: " + secret + " " + token},
		{"malformed json echoes secret and token", http.StatusOK, "{" + secret + ":" + token},
		{"invalid-input-secret echoes secret", http.StatusOK, `{"success":false,"error-codes":["invalid-input-secret"],"cdata":"` + secret + `"}`},
	} {
		t.Run(tc.name, func(t *testing.T) {
			srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
				w.WriteHeader(tc.status)
				_, _ = io.WriteString(w, tc.body)
			}))
			defer srv.Close()
			v := NewVerifier(srv.URL, "example.test", secret, srv.Client())
			ok, err := v.Verify(context.Background(), domain.AttemptID("attempt"), application.UnitSignIn, token)
			if ok || err == nil {
				t.Fatalf("ok=%v err=%v", ok, err)
			}
			msg := err.Error()
			if strings.Contains(msg, secret) || strings.Contains(msg, token) {
				t.Fatalf("error leaked sensitive data: %q", msg)
			}
		})
	}
}

func TestVerifyFailsClosedOnInvalidConfigAttemptOrForm(t *testing.T) {
	var calls atomic.Int32
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		calls.Add(1)
		w.Header().Set("Content-Type", "application/json")
		_ = json.NewEncoder(w).Encode(map[string]any{"success": true, "hostname": "example.test", "action": "unit_sign_in"})
	}))
	defer srv.Close()

	badConfigs := []struct {
		name, endpoint, hostname, secret string
	}{
		{"empty endpoint", "", "example.test", "secret"},
		{"non-loopback http", "http://challenges.example.test/turnstile/v0/siteverify", "example.test", "secret"},
		{"endpoint with query", srv.URL + "?secret=x", "example.test", "secret"},
		{"endpoint with userinfo", "https://user:pass@challenges.example.test/siteverify", "example.test", "secret"},
		{"empty hostname", srv.URL, "", "secret"},
		{"wildcard hostname", srv.URL, "*.example.test", "secret"},
		{"trailing dot hostname", srv.URL, "example.test.", "secret"},
		{"empty secret", srv.URL, "example.test", ""},
		{"secret with whitespace", srv.URL, "example.test", "bad secret"},
	}
	for _, tc := range badConfigs {
		t.Run(tc.name, func(t *testing.T) {
			v := NewVerifier(tc.endpoint, tc.hostname, tc.secret, srv.Client())
			ok, err := v.Verify(context.Background(), domain.AttemptID("attempt"), application.UnitSignIn, "token")
			if ok || !errors.Is(err, ErrProviderUnavailable) {
				t.Fatalf("ok=%v err=%v", ok, err)
			}
		})
	}

	v := NewVerifier(srv.URL, "example.test", "secret", nil)
	if ok, err := v.Verify(context.Background(), "", application.UnitSignIn, "token"); ok || !errors.Is(err, ErrInvalidAttempt) {
		t.Fatalf("empty attempt: ok=%v err=%v", ok, err)
	}
	if ok, err := v.Verify(context.Background(), "bad attempt", application.UnitSignIn, "token"); ok || !errors.Is(err, ErrInvalidAttempt) {
		t.Fatalf("whitespace attempt: ok=%v err=%v", ok, err)
	}
	if ok, err := v.Verify(context.Background(), "attempt", application.SignInForm(99), "token"); ok || !errors.Is(err, ErrInvalidForm) {
		t.Fatalf("invalid form: ok=%v err=%v", ok, err)
	}
	if calls.Load() != 0 {
		t.Fatalf("calls=%d, want 0", calls.Load())
	}
}

type roundTripFunc func(*http.Request) (*http.Response, error)

func (f roundTripFunc) RoundTrip(r *http.Request) (*http.Response, error) {
	return f(r)
}

func TestVerifyNegativeResponsesWithoutOrWithUnknownErrorCodesFailUnavailable(t *testing.T) {
	for _, tc := range []struct {
		name string
		body string
	}{
		{"omitted error codes", `{"success":false,"hostname":"example.test","action":"admin_sign_in"}`},
		{"empty error codes", `{"success":false,"error-codes":[]}`},
		{"unknown error code", `{"success":false,"error-codes":["unexpected-provider-code"]}`},
		{"known rejection with unknown code", `{"success":false,"error-codes":["timeout-or-duplicate","unexpected-provider-code"]}`},
		{"internal-error with unknown code", `{"success":false,"error-codes":["internal-error","unexpected-provider-code"]}`},
	} {
		t.Run(tc.name, func(t *testing.T) {
			var calls atomic.Int32
			srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
				calls.Add(1)
				w.Header().Set("Content-Type", "application/json")
				_, _ = io.WriteString(w, tc.body)
			}))
			defer srv.Close()
			v := NewVerifier(srv.URL, "example.test", "secret", srv.Client())
			ok, err := v.Verify(context.Background(), domain.AttemptID("attempt"), application.AdministratorSignIn, "token")
			if ok || !errors.Is(err, ErrProviderUnavailable) || calls.Load() != 1 {
				t.Fatalf("ok=%v err=%v calls=%d", ok, err, calls.Load())
			}
		})
	}
}

func TestVerifyRechecksCallerCancellationBeforeReturningResult(t *testing.T) {
	for _, tc := range []struct {
		name string
		body string
	}{
		{"positive response", `{"success":true,"hostname":"example.test","action":"unit_sign_in"}`},
		{"known rejection response", `{"success":false,"error-codes":["invalid-input-response"]}`},
	} {
		t.Run(tc.name, func(t *testing.T) {
			var calls atomic.Int32
			ctx, cancel := context.WithCancel(context.Background())
			client := &http.Client{Transport: roundTripFunc(func(r *http.Request) (*http.Response, error) {
				calls.Add(1)
				cancel()
				return &http.Response{
					StatusCode: http.StatusOK,
					Header:     http.Header{"Content-Type": []string{"application/json"}},
					Body:       io.NopCloser(strings.NewReader(tc.body)),
				}, nil
			})}
			v := NewVerifier("https://challenges.example.test/turnstile/v0/siteverify", "example.test", "secret", client)
			ok, err := v.Verify(ctx, domain.AttemptID("attempt"), application.UnitSignIn, "token")
			if ok || !errors.Is(err, context.Canceled) || calls.Load() != 1 {
				t.Fatalf("ok=%v err=%v calls=%d", ok, err, calls.Load())
			}
		})
	}
}

func TestVerifyRechecksSharedBudgetBeforeReturningResult(t *testing.T) {
	for _, tc := range []struct {
		name string
		body string
	}{
		{"positive response", `{"success":true,"hostname":"example.test","action":"unit_sign_in"}`},
		{"known rejection response", `{"success":false,"error-codes":["timeout-or-duplicate"]}`},
	} {
		t.Run(tc.name, func(t *testing.T) {
			var calls atomic.Int32
			client := &http.Client{Transport: roundTripFunc(func(r *http.Request) (*http.Response, error) {
				calls.Add(1)
				<-r.Context().Done()
				return &http.Response{
					StatusCode: http.StatusOK,
					Header:     http.Header{"Content-Type": []string{"application/json"}},
					Body:       io.NopCloser(strings.NewReader(tc.body)),
				}, nil
			})}
			v := NewVerifier("https://challenges.example.test/turnstile/v0/siteverify", "example.test", "secret", client)
			v.budget = 40 * time.Millisecond
			ok, err := v.Verify(context.Background(), domain.AttemptID("attempt"), application.UnitSignIn, "token")
			if ok || !errors.Is(err, ErrProviderUnavailable) || !errors.Is(err, context.DeadlineExceeded) || calls.Load() != 1 {
				t.Fatalf("ok=%v err=%v calls=%d", ok, err, calls.Load())
			}
		})
	}
}
