package main

import (
	"context"
	"encoding/json"
	"errors"
	"regexp"
	"strconv"
	"strings"
	"time"
	"unicode"
)

type identityConfig struct {
	serverConfig
	turnstile                  turnstileConfig
	passwordKeyRef, seedKeyRef string
	limits                     signInLimits
	passwordWork               *passwordLimiter
}

type turnstileConfig struct {
	hostname, adminAction, unitAction string
	siteKey, secretRef                string
	timeout                           time.Duration
}

type proofLimit struct {
	failures      int
	window, pause time.Duration
}

type signInLimits struct {
	password, factor proofLimit
	ipSubmissions    int
	ipWindow         time.Duration
}

// PublicSettings uses an explicit allowlist, independent of server fields.
func (c *identityConfig) PublicSettings() string {
	data, _ := json.Marshal(struct {
		Origin  string `json:"app_origin"`
		SiteKey string `json:"turnstile_site_key"`
	}{c.origin.String(), c.turnstile.siteKey})
	return string(data)
}

// Read all settings before allocating capacity. Keep the first failure.
type settingsReader struct {
	getenv func(string) string
	err    error
}

func (r *settingsReader) invalid(key string) {
	if r.err == nil {
		r.err = invalidSetting(key)
	}
}

func (r *settingsReader) required(key string) string {
	value := r.getenv(key)
	if value == "" || strings.ContainsAny(value, "<>") || strings.IndexFunc(value, unicode.IsSpace) >= 0 || strings.IndexFunc(value, unicode.IsControl) >= 0 {
		r.invalid(key)
	}
	return value
}

func (r *settingsReader) count(key string, fallback, minimum int) int {
	raw := r.getenv(key)
	if raw == "" && fallback >= minimum {
		return fallback
	}
	n, err := strconv.ParseUint(raw, 10, 31)
	if err != nil || int(n) < minimum {
		r.invalid(key)
	}
	return int(n)
}

func (r *settingsReader) duration(key string, fallback time.Duration) time.Duration {
	raw := r.getenv(key)
	if raw == "" && fallback > 0 {
		return fallback
	}
	d, err := time.ParseDuration(raw)
	if err != nil || d <= 0 {
		r.invalid(key)
	}
	return d
}

func (r *settingsReader) proofLimit(stage string) proofLimit {
	prefix := "SIGN_IN_" + stage
	return proofLimit{
		failures: r.count(prefix+"_FAILURES", 5, 1),
		window:   r.duration(prefix+"_WINDOW", 15*time.Minute),
		pause:    r.duration(prefix+"_PAUSE", 15*time.Minute),
	}
}

var widgetAction = regexp.MustCompile(`^[a-zA-Z0-9_-]+$`)

func loadIdentityConfig(getenv func(string) string, now func() time.Time) (*identityConfig, error) {
	server, err := loadServerConfig(getenv, now)
	if err != nil {
		return nil, err
	}
	r := settingsReader{getenv: getenv}
	cfg := &identityConfig{
		serverConfig:   server,
		passwordKeyRef: r.required("UNIT_PASSWORD_KEY_REF"),
		seedKeyRef:     r.required("AUTHENTICATOR_SEED_KEY_REF"),
		turnstile: turnstileConfig{
			hostname:    r.required("TURNSTILE_HOSTNAME"),
			adminAction: r.required("TURNSTILE_ADMIN_ACTION"),
			unitAction:  r.required("TURNSTILE_UNIT_ACTION"),
			siteKey:     r.required("VITE_TURNSTILE_SITE_KEY"),
			secretRef:   r.required("TURNSTILE_SECRET_REF"),
			timeout:     r.duration("TURNSTILE_TIMEOUT", 3*time.Second),
		},
		limits: signInLimits{
			password:      r.proofLimit("PASSWORD"),
			factor:        r.proofLimit("FACTOR"),
			ipSubmissions: r.count("SIGN_IN_IP_SUBMISSIONS", 60, 1),
			ipWindow:      r.duration("SIGN_IN_IP_WINDOW", time.Minute),
		},
	}
	if raw := getenv("VITE_APP_ORIGIN"); raw != "" {
		browser, err := trustedOrigin(raw)
		if err != nil || browser.Host != server.origin.Host {
			r.invalid("VITE_APP_ORIGIN")
		}
	}
	widget := cfg.turnstile
	if widget.hostname != server.origin.Hostname() {
		r.invalid("TURNSTILE_HOSTNAME")
	}
	if !widgetAction.MatchString(widget.adminAction) || !widgetAction.MatchString(widget.unitAction) || widget.adminAction == widget.unitAction {
		r.invalid("TURNSTILE_ADMIN_ACTION / TURNSTILE_UNIT_ACTION")
	}
	for _, key := range []string{"VITE_TURNSTILE_SECRET", "VITE_UNIT_PASSWORD_KEY", "VITE_AUTHENTICATOR_SEED_KEY"} {
		if getenv(key) != "" || getenv(key+"_REF") != "" {
			r.invalid(key + " or its reference")
		}
	}
	if cfg.passwordKeyRef == cfg.seedKeyRef || widget.secretRef == cfg.passwordKeyRef || widget.secretRef == cfg.seedKeyRef {
		r.invalid("distinct server key references")
	}
	if widget.siteKey == widget.secretRef || widget.siteKey == cfg.passwordKeyRef || widget.siteKey == cfg.seedKeyRef {
		r.invalid("VITE_TURNSTILE_SITE_KEY")
	}

	// Deployment capacity must be measured. Only synthetic tests get defaults.
	workers, queue, wait := 0, -1, time.Duration(0)
	if getenv("APP_ENV") == "test" {
		workers, queue, wait = 1, 1, time.Second
	}
	workers = r.count("ARGON2_WORKERS", workers, 1)
	queue = r.count("ARGON2_QUEUE_SIZE", queue, 0)
	wait = r.duration("ARGON2_QUEUE_WAIT", wait)
	if r.err != nil {
		return nil, r.err
	}
	cfg.passwordWork = &passwordLimiter{
		active:  make(chan struct{}, workers),
		waiting: make(chan struct{}, queue),
		maxWait: wait,
	}
	return cfg, nil
}

var errPasswordCapacity = errors.New("password work capacity exhausted")

type passwordLimiter struct {
	active, waiting chan struct{}
	maxWait         time.Duration
}

// Do admits work before hashing memory is allocated. Cancellation stops a
// pending call, but a running hash owns its slot until the callback returns.
func (l *passwordLimiter) Do(ctx context.Context, work func() error) error {
	if err := ctx.Err(); err != nil {
		return err
	}
	select {
	case l.active <- struct{}{}:
	default:
		if err := l.wait(ctx); err != nil {
			return err
		}
	}
	defer func() { <-l.active }()
	if err := ctx.Err(); err != nil {
		return err
	}
	return work()
}

func (l *passwordLimiter) wait(ctx context.Context) error {
	select {
	case l.waiting <- struct{}{}:
		defer func() { <-l.waiting }()
	default:
		return errPasswordCapacity
	}
	wait, cancel := context.WithTimeout(ctx, l.maxWait)
	defer cancel()
	select {
	case l.active <- struct{}{}:
		if wait.Err() == nil {
			return nil
		}
		<-l.active
	case <-wait.Done():
	}
	if err := ctx.Err(); err != nil {
		return err
	}
	return errPasswordCapacity
}
