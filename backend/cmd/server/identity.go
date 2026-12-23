package main

import (
	"context"
	"crypto/hmac"
	"crypto/sha256"
	"crypto/subtle"
	"encoding/base64"
	"encoding/hex"
	"errors"
	"net/http"
	"os"
	"regexp"
	"strings"
	"time"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"

	identityhttp "github.com/Franco-Benites/BH-Lisenhold/backend/internal/adapters/http"
	"github.com/Franco-Benites/BH-Lisenhold/backend/internal/adapters/http/admin"
	"github.com/Franco-Benites/BH-Lisenhold/backend/internal/adapters/http/unit"
	identityadapter "github.com/Franco-Benites/BH-Lisenhold/backend/internal/adapters/identity"
	"github.com/Franco-Benites/BH-Lisenhold/backend/internal/adapters/postgres"
	"github.com/Franco-Benites/BH-Lisenhold/backend/internal/adapters/security"
	"github.com/Franco-Benites/BH-Lisenhold/backend/internal/adapters/turnstile"
	"github.com/Franco-Benites/BH-Lisenhold/backend/internal/identity/application"
)

const siteverifyURL = "https://challenges.cloudflare.com/turnstile/v0/siteverify"

var envSecretName = regexp.MustCompile("^[A-Z][A-Z0-9_]*$")

type secretResolver func(string) ([]byte, error)

// Environment references identify server-only deployment secrets.
func resolveEnvironmentSecret(ref string) ([]byte, error) {
	name, ok := strings.CutPrefix(ref, "env:")
	if !ok || !envSecretName.MatchString(name) || strings.HasPrefix(name, "VITE_") {
		return nil, errors.New("invalid server secret reference")
	}
	value, ok := os.LookupEnv(name)
	if !ok || value == "" || strings.TrimSpace(value) != value {
		return nil, errors.New("server secret unavailable")
	}
	return []byte(value), nil
}

func keyVersion(ref string) string {
	sum := sha256.Sum256([]byte(ref))
	return hex.EncodeToString(sum[:16])
}

func loadKeyring(resolve secretResolver, current string, previous []string) (string, map[string][]byte, error) {
	keys := make(map[string][]byte, len(previous)+1)
	clearKeys := func() {
		for _, key := range keys {
			clear(key)
		}
	}
	for _, ref := range append([]string{current}, previous...) {
		raw, err := resolve(ref)
		if err != nil {
			clearKeys()
			return "", nil, errors.New("server key unavailable")
		}
		key, err := base64.StdEncoding.Strict().DecodeString(string(raw))
		clear(raw)
		if err != nil || len(key) != 32 {
			clear(key)
			clearKeys()
			return "", nil, errors.New("invalid server key")
		}
		id := keyVersion(ref)
		if _, exists := keys[id]; exists {
			clear(key)
			clearKeys()
			return "", nil, errors.New("duplicate server key")
		}
		keys[id] = key
	}
	return keyVersion(current), keys, nil
}

type identityRuntime struct {
	guard                       *identityhttp.SessionGuard
	principals                  *identityadapter.PrincipalResolver
	setup                       *application.OwnerSetupService
	auth, factors, activity, me http.Handler
	unitCredentials             *admin.UnitCredentialsHandler
	unitDevices                 http.Handler
	unitPassword                http.Handler
	repository                  interface{ CleanupExpiredEnrollments(context.Context) error }
	attempts                    interface {
		CleanupExpired(context.Context, time.Time) (postgres.CleanupResult, error)
	}
	clock         application.Clock
	unitPasswords application.UnitPasswordCipher
}

func newIdentityRuntime(ctx context.Context, cfg *identityConfig, pool *pgxpool.Pool, resolve secretResolver) (*identityRuntime, error) {
	if cfg == nil || pool == nil || resolve == nil {
		return nil, application.ErrIdentityUnavailable
	}
	passwordID, passwordKeys, err := loadKeyring(resolve, cfg.passwordKeyRef, cfg.passwordPrevious)
	if err != nil {
		return nil, err
	}
	defer func() {
		for _, key := range passwordKeys {
			clear(key)
		}
	}()
	seedID, seedKeys, err := loadKeyring(resolve, cfg.seedKeyRef, cfg.seedPrevious)
	if err != nil {
		return nil, err
	}
	defer func() {
		for _, key := range seedKeys {
			clear(key)
		}
	}()
	for _, passwordKey := range passwordKeys {
		for _, seedKey := range seedKeys {
			if subtle.ConstantTimeCompare(passwordKey, seedKey) == 1 {
				return nil, errors.New("identity keys must be distinct")
			}
		}
	}
	widgetSecret, err := resolve(cfg.turnstile.secretRef)
	if err != nil {
		return nil, errors.New("verification secret unavailable")
	}
	defer clear(widgetSecret)
	if len(widgetSecret) == 0 || string(widgetSecret) == cfg.turnstile.siteKey {
		return nil, errors.New("invalid verification secret")
	}

	mac := hmac.New(sha256.New, seedKeys[seedID])
	_, _ = mac.Write([]byte("bh-lisenhold:preauthentication-key:v1"))
	csrfKey := mac.Sum(nil)
	defer clear(csrfKey)
	clock := application.Clock(cfg.now)
	factors, err := postgres.NewFactorRepositoryWithClock(pool, cfg.now)
	if err != nil {
		return nil, err
	}
	units, err := postgres.NewUnitIdentityRepositoryWithClock(pool, cfg.now)
	if err != nil {
		return nil, err
	}
	sessions, err := postgres.NewSessionRepositoryWithClock(pool, cfg.now)
	if err != nil {
		return nil, err
	}
	policy := postgres.DefaultLimitPolicy()
	policy.Password.MaxFailures, policy.Password.Window, policy.Password.Pause = cfg.limits.password.failures, cfg.limits.password.window, cfg.limits.password.pause
	policy.Factor.MaxFailures, policy.Factor.Window, policy.Factor.Pause = cfg.limits.factor.failures, cfg.limits.factor.window, cfg.limits.factor.pause
	policy.IPSubmissions, policy.IPWindow = cfg.limits.ipSubmissions, cfg.limits.ipWindow
	attempts, err := postgres.NewAttemptRepository(pool, policy)
	if err != nil {
		return nil, err
	}
	loginStore := postgres.NewLoginStore(factors, units, attempts)
	proofLimits := postgres.NewProofLimitStore(attempts)
	passwords := security.NewCredentialsWithPool(cfg.passwordWork)
	dummy := make([]byte, 32)
	if err := application.CryptoRandom(dummy); err != nil {
		return nil, application.ErrIdentityUnavailable
	}
	defer clear(dummy)
	dummyVerifier, err := passwords.Hash(ctx, dummy)
	if err != nil {
		return nil, err
	}
	defer clear(dummyVerifier)
	widget := turnstile.NewVerifierWithBudget(siteverifyURL, cfg.turnstile.hostname, string(widgetSecret), nil, cfg.turnstile.timeout)
	// The dummy verifier belongs to the runtime after construction.
	signIn, err := application.NewSignInService(application.SignInDependencies{
		Accounts: loginStore, Attempts: loginStore, Passwords: passwords, Limits: loginStore, Widget: widget,
		Events: units, DummyVerifier: append(application.PasswordVerifier(nil), dummyVerifier...), Clock: clock, Random: application.CryptoRandom,
	})
	if err != nil {
		return nil, err
	}
	seeds := security.NewTOTPSecretCipher(seedID, seedKeys, "authenticator-seed")
	material := security.NewTOTPEnrollmentGenerator("BH Lisenhold")
	verifier := security.NewProductionTOTPVerifier(clock)
	recovery := security.NewDefaultRecoveryCodeGenerator()
	auth, err := application.NewAuthenticationService(signIn, application.CompletionDependencies{
		Factors: loginStore, Seeds: seeds, Verifier: verifier, Recovery: security.MatchRecoveryForSignIn,
		Limits: proofLimits, Committer: postgres.NewLoginCommitStore(factors, sessions, attempts, units),
	})
	if err != nil {
		return nil, err
	}
	setup, err := application.NewOwnerSetupService(application.OwnerSetupDependencies{
		Store: postgres.NewOwnerEnrollmentStore(factors), Passwords: passwords, Seeds: seeds,
		Protector: security.NewOwnerSetupProtector(seedID, seedKeys), Material: material,
		Verifier: verifier, Recovery: recovery, Limits: proofLimits, Clock: clock, Random: application.CryptoRandom,
	})
	if err != nil {
		return nil, err
	}
	replacement, err := application.NewReplacementService(application.ReplacementDependencies{
		Store: postgres.NewOwnerReplacementStore(factors, sessions), Seeds: seeds, Material: material,
		Verifier: verifier, Recovery: recovery, Limits: proofLimits, Clock: clock, Random: application.CryptoRandom,
	})
	if err != nil {
		return nil, err
	}
	sessionService, err := application.NewSessionService(postgres.NewSessionStore(sessions))
	if err != nil {
		return nil, err
	}
	guard, err := identityhttp.NewSessionGuard(identityhttp.GuardConfig{
		Origin: cfg.origin.String(), CSRFKey: csrfKey, TrustedProxies: cfg.trustedProxies, Clock: clock, Random: application.CryptoRandom,
	}, sessionService)
	if err != nil {
		return nil, err
	}
	cipher := security.NewUnitPasswordCipher(passwordID, passwordKeys, "unit-password")
	credentials := application.CredentialService{Store: postgres.CredentialStore{Pool: pool, Clock: clock}, Passwords: passwords, Cipher: cipher, Clock: clock, Random: application.CryptoRandom}
	unitCredentials := &admin.UnitCredentialsHandler{Guard: guard, Service: credentials, Clock: clock, Snapshots: postgres.IdentityTransactions{Pool: pool, Bind: func(tx pgx.Tx) application.UnitStore { return postgres.NewBoundUnitStore(tx) }}}
	deviceStore, err := postgres.NewDeviceAccessRepository(pool)
	if err != nil {
		return nil, err
	}
	unitDevices := admin.NewUnitDevicesHandler(guard, application.NewDeviceAccessService(deviceStore))
	unitPassword := admin.UnitPasswordHandler{
		Guard: guard,
		Service: application.DisclosureService{
			Store: postgres.DisclosureStore{Pool: pool, Clock: clock}, Cipher: cipher,
		},
	}
	return &identityRuntime{
		guard: guard, principals: identityadapter.NewPrincipalResolver(sessionService), setup: setup,
		auth: identityhttp.NewAuthenticationHandler(auth, guard), factors: admin.NewFactorHandler(guard, setup, replacement),
		activity: admin.NewActivityHandler(guard), me: unit.NewMeHandler(guard), repository: factors, attempts: attempts, clock: clock,
		unitPasswords: cipher, unitCredentials: unitCredentials,
		unitDevices: unitDevices, unitPassword: unitPassword,
	}, nil
}

// OwnerOnly is the shared boundary for private handlers in features 001 and 003.
func (r *identityRuntime) OwnerOnly(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, req *http.Request) {
		write := req.Method != http.MethodGet && req.Method != http.MethodHead
		r.guard.RequireAdministrator(next, write).ServeHTTP(w, req)
	})
}

func (r *identityRuntime) cleanup(ctx context.Context) error {
	enrollmentErr := r.repository.CleanupExpiredEnrollments(ctx)
	_, attemptErr := r.attempts.CleanupExpired(ctx, r.clock().UTC())
	return errors.Join(enrollmentErr, attemptErr)
}

func (r *identityRuntime) cleanupLoop(ctx context.Context) {
	ticker := time.NewTicker(time.Minute)
	defer ticker.Stop()
	for {
		select {
		case <-ctx.Done():
			return
		case <-ticker.C:
			cleanup, cancel := context.WithTimeout(ctx, 5*time.Second)
			_ = r.cleanup(cleanup)
			cancel()
		}
	}
}
