package main

import (
	"context"
	"encoding/json"
	"errors"
	"maps"
	"net/url"
	"strings"
	"testing"
	"time"

	"github.com/Franco-Benites/BH-Lisenhold/backend/internal/adapters/security"
)

func identityTestSettings() map[string]string {
	return map[string]string{
		"APP_ENV":                    "test",
		"APP_ORIGIN":                 "https://127.0.0.1:4173",
		"PORTFOLIO_TIME_ZONE":        "America/Lima",
		"TURNSTILE_HOSTNAME":         "127.0.0.1",
		"TURNSTILE_ADMIN_ACTION":     "admin_sign_in",
		"TURNSTILE_UNIT_ACTION":      "unit_sign_in",
		"TURNSTILE_TIMEOUT":          "3s",
		"TURNSTILE_SECRET_REF":       "synthetic/turnstile/v1",
		"UNIT_PASSWORD_KEY_REF":      "synthetic/password/v1",
		"AUTHENTICATOR_SEED_KEY_REF": "synthetic/seed/v1",
		"VITE_APP_ORIGIN":            "https://127.0.0.1:4173",
		"VITE_TURNSTILE_SITE_KEY":    "synthetic-public-site-key",
	}
}

func TestIdentityConfigRequiresServerSettings(t *testing.T) {
	for _, key := range []string{
		"APP_ORIGIN", "PORTFOLIO_TIME_ZONE", "TURNSTILE_SECRET_REF",
		"UNIT_PASSWORD_KEY_REF", "AUTHENTICATOR_SEED_KEY_REF",
	} {
		t.Run(key, func(t *testing.T) {
			values := identityTestSettings()
			delete(values, key)
			if _, err := loadIdentityConfig(func(k string) string { return values[k] }, time.Now); err == nil {
				t.Fatalf("missing %s accepted", key)
			}
		})
	}
}

func TestIdentityConfigClockAndPublicSettings(t *testing.T) {
	values := identityTestSettings()
	now := time.Date(2026, 12, 17, 4, 59, 0, 0, time.UTC)
	cfg, err := loadIdentityConfig(func(k string) string { return values[k] }, func() time.Time { return now })
	if err != nil {
		t.Fatalf("valid test configuration rejected: %T", err)
	}
	if got := cfg.Today().Format("2006-01-02"); got != "2026-12-16" {
		t.Fatalf("today = %s", got)
	}
	now = now.Add(time.Minute)
	if got := cfg.Today().Format("2006-01-02"); got != "2026-12-17" {
		t.Fatalf("today after boundary = %s", got)
	}
	var settings map[string]string
	if err := json.Unmarshal([]byte(cfg.PublicSettings()), &settings); err != nil {
		t.Fatal("expected JSON public settings")
	}
	want := map[string]string{
		"app_origin":         values["VITE_APP_ORIGIN"],
		"turnstile_site_key": values["VITE_TURNSTILE_SITE_KEY"],
	}
	if !maps.Equal(settings, want) {
		t.Error("public configuration must contain only the application origin and public site key")
	}
}

func TestIdentityConfigBrowserOrigin(t *testing.T) {
	for _, tc := range []struct{ name, server, browser, hostname, want string }{
		{"default port", "https://leases.example.invalid:443", "https://leases.example.invalid", "leases.example.invalid", "https://leases.example.invalid"},
		{"browser default port", "https://leases.example.invalid", "https://LEASES.example.invalid:443", "leases.example.invalid", "https://leases.example.invalid"},
		{"nondefault port", "https://leases.example.invalid:08443", "https://leases.example.invalid:8443", "leases.example.invalid", "https://leases.example.invalid:8443"},
		{"IPv6", "https://[0:0:0:0:0:0:0:1]:443", "https://[::1]", "::1", "https://[::1]"},
	} {
		t.Run(tc.name, func(t *testing.T) {
			values := identityTestSettings()
			values["APP_ORIGIN"], values["VITE_APP_ORIGIN"] = tc.server, tc.browser
			values["TURNSTILE_HOSTNAME"] = tc.hostname
			cfg, err := loadIdentityConfig(func(k string) string { return values[k] }, time.Now)
			if err != nil {
				t.Fatalf("equivalent HTTPS origins rejected: %v", err)
			}
			var public map[string]string
			if err := json.Unmarshal([]byte(cfg.PublicSettings()), &public); err != nil || public["app_origin"] != tc.want {
				t.Fatal("expected the browser's serialized origin")
			}
		})
	}
}

func TestIdentityConfigRejectsUnsafeSettings(t *testing.T) {
	for _, tc := range []struct{ name, key, value string }{
		{"insecure origin", "APP_ORIGIN", "http://example.invalid"},
		{"origin includes credentials", "APP_ORIGIN", "https://user:synthetic-secret@example.invalid"},
		{"origin includes a route", "APP_ORIGIN", "https://example.invalid/account"},
		{"origin includes a query", "APP_ORIGIN", "https://example.invalid?next=bad"},
		{"wildcard origin", "APP_ORIGIN", "https://*.example.invalid"},
		{"trailing dot", "APP_ORIGIN", "https://leases.example.invalid."},
		{"invalid port", "APP_ORIGIN", "https://example.invalid:65536"},
		{"invalid proxy", "TRUSTED_PROXY_CIDRS", "192.0.2.0/24,broken"},
		{"trust every proxy", "TRUSTED_PROXY_CIDRS", "0.0.0.0/0"},
		{"different browser origin", "VITE_APP_ORIGIN", "https://other.invalid"},
		{"different browser port", "VITE_APP_ORIGIN", "https://127.0.0.1:4174"},
		{"ambiguous numeric hostname", "APP_ORIGIN", "https://127.1"},
		{"wrong calendar", "PORTFOLIO_TIME_ZONE", "UTC"},
		{"unexpected hostname", "TURNSTILE_HOSTNAME", "another.invalid"},
		{"missing hostname", "TURNSTILE_HOSTNAME", ""},
		{"missing widget action", "TURNSTILE_UNIT_ACTION", ""},
		{"same widget action", "TURNSTILE_ADMIN_ACTION", "unit_sign_in"},
		{"unsupported widget action", "TURNSTILE_ADMIN_ACTION", "other_action"},
		{"invalid provider timeout", "TURNSTILE_TIMEOUT", "0s"},
		{"excessive provider timeout", "TURNSTILE_TIMEOUT", "4s"},
		{"missing public key", "VITE_TURNSTILE_SITE_KEY", ""},
		{"blank provider secret", "TURNSTILE_SECRET_REF", "  "},
		{"unicode blank password key", "UNIT_PASSWORD_KEY_REF", "\u00a0"},
		{"placeholder", "UNIT_PASSWORD_KEY_REF", "<secret-store>/password/v1"},
		{"reused encryption key", "AUTHENTICATOR_SEED_KEY_REF", "synthetic/password/v1"},
		{"shared provider secret", "TURNSTILE_SECRET_REF", "synthetic/seed/v1"},
		{"public secret reference", "VITE_TURNSTILE_SITE_KEY", "synthetic/turnstile/v1"},
		{"public key reference", "VITE_TURNSTILE_SITE_KEY", "synthetic/password/v1"},
		{"public provider secret", "VITE_TURNSTILE_SECRET", "synthetic-secret"},
		{"public raw encryption key", "VITE_UNIT_PASSWORD_KEY", "synthetic-secret"},
		{"public raw seed key", "VITE_AUTHENTICATOR_SEED_KEY", "synthetic-secret"},
		{"public encryption reference", "VITE_AUTHENTICATOR_SEED_KEY_REF", "synthetic-secret"},
	} {
		t.Run(tc.name, func(t *testing.T) {
			values := identityTestSettings()
			values[tc.key] = tc.value
			if tc.key == "APP_ORIGIN" {
				// A browser or Turnstile mismatch must not mask an accepted origin.
				values["VITE_APP_ORIGIN"] = tc.value
				if origin, err := url.Parse(tc.value); err == nil {
					values["TURNSTILE_HOSTNAME"] = origin.Hostname()
				}
			}
			cfg, err := loadIdentityConfig(func(k string) string { return values[k] }, time.Now)
			if err == nil || cfg != nil {
				t.Fatal("unsafe configuration accepted")
			}
			if tc.key == "APP_ORIGIN" && err.Error() != invalidSetting("APP_ORIGIN").Error() {
				t.Fatal("expected rejection by APP_ORIGIN validation")
			}
			if strings.Contains(err.Error(), "synthetic") {
				t.Fatal("invalid settings must not appear in diagnostics")
			}
		})
	}
	valid := identityTestSettings()
	if cfg, err := loadIdentityConfig(func(k string) string { return valid[k] }, nil); err == nil || cfg != nil {
		t.Fatal("missing clock accepted")
	}
}

func TestIdentityConfigLimits(t *testing.T) {
	values := identityTestSettings()
	read := func(k string) string { return values[k] }
	cfg, err := loadIdentityConfig(read, time.Now)
	if err != nil {
		t.Fatal(err)
	}
	defaultStage := proofLimit{5, 15 * time.Minute, 15 * time.Minute}
	if cfg.limits != (signInLimits{defaultStage, defaultStage, 60, time.Minute}) {
		t.Fatal("expected separate password and combined factor limits and the shared IP allowance")
	}

	values["SIGN_IN_PASSWORD_FAILURES"] = "3"
	values["SIGN_IN_PASSWORD_WINDOW"] = "2m"
	values["SIGN_IN_PASSWORD_PAUSE"] = "4m"
	values["SIGN_IN_FACTOR_FAILURES"] = "6"
	values["SIGN_IN_FACTOR_WINDOW"] = "7m"
	values["SIGN_IN_FACTOR_PAUSE"] = "8m"
	values["SIGN_IN_IP_SUBMISSIONS"] = "90"
	values["SIGN_IN_IP_WINDOW"] = "45s"
	values["TRUSTED_PROXY_CIDRS"] = "192.0.2.0/24, 2001:db8::/32"
	cfg, err = loadIdentityConfig(read, time.Now)
	if err != nil {
		t.Fatal(err)
	}
	want := signInLimits{
		password:      proofLimit{3, 2 * time.Minute, 4 * time.Minute},
		factor:        proofLimit{6, 7 * time.Minute, 8 * time.Minute},
		ipSubmissions: 90, ipWindow: 45 * time.Second,
	}
	if cfg.limits != want || len(cfg.trustedProxies) != 2 || cfg.trustedProxies[1].String() != "2001:db8::/32" {
		t.Fatal("configured limits or proxies lost")
	}
	if cfg.turnstile.timeout != 3*time.Second || cfg.turnstile.hostname != "127.0.0.1" ||
		cfg.turnstile.adminAction != "admin_sign_in" || cfg.turnstile.unitAction != "unit_sign_in" ||
		cfg.turnstile.secretRef != values["TURNSTILE_SECRET_REF"] ||
		cfg.passwordKeyRef != values["UNIT_PASSWORD_KEY_REF"] || cfg.seedKeyRef != values["AUTHENTICATOR_SEED_KEY_REF"] {
		t.Fatal("provider settings or server-only key references lost")
	}
}

func deploymentSettings() map[string]string {
	values := identityTestSettings()
	values["APP_ENV"] = "production"
	values["APP_ORIGIN"] = "https://rent.example.invalid"
	values["VITE_APP_ORIGIN"] = values["APP_ORIGIN"]
	values["TURNSTILE_HOSTNAME"] = "rent.example.invalid"
	values["ARGON2_WORKERS"] = "1"
	values["ARGON2_QUEUE_SIZE"] = "0"
	values["ARGON2_QUEUE_WAIT"] = "25ms"
	return values
}

func TestIdentityConfigRejectsInvalidLimits(t *testing.T) {
	for key, bad := range map[string][]string{
		"SIGN_IN_PASSWORD_FAILURES": {"0", "-1", "1.2"},
		"SIGN_IN_PASSWORD_WINDOW":   {"0s"},
		"SIGN_IN_PASSWORD_PAUSE":    {"-2m"},
		"SIGN_IN_FACTOR_FAILURES":   {"0"},
		"SIGN_IN_FACTOR_WINDOW":     {"5"},
		"SIGN_IN_FACTOR_PAUSE":      {"0s"},
		"SIGN_IN_IP_SUBMISSIONS":    {"0", "999999999999999999999"},
		"SIGN_IN_IP_WINDOW":         {"-1s"},
		"ARGON2_WORKERS":            {"", "0", "-1", "999999999999999999999"},
		"ARGON2_QUEUE_SIZE":         {"", "-1", "unlimited", "999999999999999999999"},
		"ARGON2_QUEUE_WAIT":         {"", "0s", "-1s", "forever"},
	} {
		for _, value := range bad {
			t.Run(key+"/"+value, func(t *testing.T) {
				values := deploymentSettings()
				values[key] = value
				if cfg, err := loadIdentityConfig(func(k string) string { return values[k] }, time.Now); err == nil || cfg != nil {
					t.Fatal("invalid capacity or limit accepted")
				}
			})
		}
	}
}

func TestIdentityProcessSharesPasswordCapacity(t *testing.T) {
	values := deploymentSettings()
	load := newProcessConfig(func(k string) string { return values[k] }, time.Now)
	login, err := load()
	if err != nil {
		t.Fatal(err)
	}
	values["ARGON2_WORKERS"] = "2"
	history, err := load()
	if err != nil {
		t.Fatal(err)
	}
	ctx, cancel := context.WithTimeout(context.Background(), 2*time.Second)
	defer cancel()
	started := make(chan struct{})
	release := make(chan struct{})
	finished := make(chan error, 1)
	failure := errors.New("synthetic worker failure")
	running, stop := context.WithCancel(ctx)
	defer stop()
	go func() {
		finished <- login.passwordWork.Run(running, func() error {
			close(started)
			select {
			case <-release:
				return failure
			case <-ctx.Done():
				return ctx.Err()
			}
		})
	}()
	select {
	case <-started:
	case <-ctx.Done():
		t.Fatal("first worker did not start")
	}
	// A canceled caller cannot free the memory of a hash still in progress.
	stop()
	err = history.passwordWork.Run(ctx, func() error {
		t.Error("history check bypassed the busy login worker")
		return nil
	})
	close(release)
	if !errors.Is(err, security.ErrPasswordCapacity) || !errors.Is(<-finished, failure) {
		t.Fatal("expected immediate overload and the original worker failure")
	}
	if err := history.passwordWork.Run(ctx, func() error { return nil }); err != nil {
		t.Fatal("worker capacity was not released")
	}
}

func TestIdentityPasswordQueueCancellation(t *testing.T) {
	values := deploymentSettings()
	values["ARGON2_QUEUE_SIZE"] = "1"
	values["ARGON2_QUEUE_WAIT"] = "5s"
	cfg, err := loadIdentityConfig(func(k string) string { return values[k] }, time.Now)
	if err != nil {
		t.Fatal(err)
	}
	ctx, cancel := context.WithTimeout(context.Background(), 2*time.Second)
	defer cancel()
	run := cfg.passwordWork.Run
	queued := func(waiter context.Context) <-chan error {
		t.Helper()
		result := make(chan error, 1)
		go func() {
			result <- run(waiter, func() error { return nil })
		}()
		// Synchronize with admission without depending on scheduler delays.
		if err := cfg.passwordWork.WaitQueued(ctx, 1); err != nil {
			t.Fatal("work did not enter the queue")
		}
		return result
	}
	var successor <-chan error
	err = run(ctx, func() error {
		waiter, stop := context.WithCancel(ctx)
		defer stop()
		pending := queued(waiter)
		if err := run(ctx, func() error { return nil }); !errors.Is(err, security.ErrPasswordCapacity) {
			t.Fatal("expected overflow while the queue is full")
		}
		stop()
		if err := <-pending; !errors.Is(err, context.Canceled) {
			t.Fatal("a canceled wait must not run")
		}
		successor = queued(ctx)
		return nil
	})
	if err != nil || <-successor != nil {
		t.Fatal("queued work must resume when capacity is released")
	}
}

func TestIdentityPasswordQueueDeadline(t *testing.T) {
	values := deploymentSettings()
	values["ARGON2_WORKERS"] = "2"
	values["ARGON2_QUEUE_SIZE"] = "1"
	values["ARGON2_QUEUE_WAIT"] = "5ms"
	cfg, err := loadIdentityConfig(func(k string) string { return values[k] }, time.Now)
	if err != nil {
		t.Fatal(err)
	}
	ctx, cancel := context.WithTimeout(context.Background(), 2*time.Second)
	defer cancel()
	run := cfg.passwordWork.Run
	err = run(ctx, func() error {
		return run(ctx, func() error {
			never := func() error { t.Fatal("unadmitted work ran"); return nil }
			canceled, stop := context.WithCancel(ctx)
			stop()
			if !errors.Is(run(canceled, never), context.Canceled) {
				t.Fatal("cancellation must be preserved")
			}
			start := time.Now()
			if !errors.Is(run(ctx, never), security.ErrPasswordCapacity) || time.Since(start) < 5*time.Millisecond {
				t.Fatal("queued work must respect the configured wait")
			}
			return nil
		})
	})
	if err != nil {
		t.Fatal(err)
	}
}
