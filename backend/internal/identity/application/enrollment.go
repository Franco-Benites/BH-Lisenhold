package application

import (
	"context"
	"crypto/rand"
	"crypto/sha256"
	"crypto/subtle"
	"encoding/base64"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"net/mail"
	"net/netip"
	"strings"
	"time"

	"github.com/Franco-Benites/BH-Lisenhold/backend/internal/identity/domain"
)

var (
	ErrInvalidOwnerSetup         = errors.New("invalid owner setup authorization")
	ErrOwnerAlreadyConfigured    = errors.New("owner already configured")
	ErrInvalidAuthenticatorProof = errors.New("invalid authenticator proof")
)

func CryptoRandom(dst []byte) error {
	_, err := rand.Read(dst)
	return err
}

type InitialEnrollment struct {
	ID                     domain.EnrollmentID
	Subject                domain.AdministratorID
	PendingEncryptedSeed   []byte
	ProofBinding           []byte
	CreatedAt, ExpiresAt   time.Time
	AuthorizationExpiresAt time.Time
}

type InitialActivation struct {
	EnrollmentID     domain.EnrollmentID
	Subject          domain.AdministratorID
	ProofBinding     []byte
	Email            string
	PasswordVerifier string
	ActivationStep   int64
	RecoveryCodes    []domain.RecoveryCode
	Now              time.Time
}

type InitialOwnerStore interface {
	OwnerExists(context.Context) (bool, error)
	BeginInitial(context.Context, InitialEnrollment) (domain.Enrollment, error)
	GetEnrollment(context.Context, domain.EnrollmentID) (domain.Enrollment, error)
	ExpireInitial(context.Context, domain.EnrollmentID, time.Time) error
	ActivateInitial(context.Context, InitialActivation) error
}

type OwnerSeedCipher interface {
	Encrypt(context.Context, domain.AdministratorID, int64, []byte) ([]byte, error)
	Decrypt(context.Context, domain.AdministratorID, int64, []byte) ([]byte, error)
}

// SetupProtector authenticates and encrypts local setup and confirmation contexts.
type SetupProtector interface {
	Seal(context.Context, domain.AdministratorID, []byte) ([]byte, error)
	Open(context.Context, domain.AdministratorID, []byte) ([]byte, error)
}

type EnrollmentMaterial struct {
	Seed []byte
	QR   []byte
}

func (EnrollmentMaterial) String() string   { return "EnrollmentMaterial{redacted}" }
func (EnrollmentMaterial) GoString() string { return "EnrollmentMaterial{redacted}" }

type EnrollmentGenerator interface {
	GenerateEnrollment(context.Context, string) (EnrollmentMaterial, error)
}

type RecoverySet struct {
	Printable []string
	Records   []domain.RecoveryCode
}

func (RecoverySet) String() string   { return "RecoverySet{redacted}" }
func (RecoverySet) GoString() string { return "RecoverySet{redacted}" }

type RecoveryGenerator interface {
	GenerateRecoverySet(context.Context, domain.AdministratorID, int64) (RecoverySet, error)
}

type OwnerSetupDependencies struct {
	Store     InitialOwnerStore
	Passwords PasswordCredentials
	Seeds     OwnerSeedCipher
	Protector SetupProtector
	Material  EnrollmentGenerator
	Verifier  AuthenticatorVerifier
	Recovery  RecoveryGenerator
	Limits    ProofLimiter
	Clock     Clock
	Random    RandomBytes
}

type OwnerSetupService struct{ deps OwnerSetupDependencies }

func NewOwnerSetupService(deps OwnerSetupDependencies) (*OwnerSetupService, error) {
	if deps.Store == nil || deps.Passwords == nil || deps.Seeds == nil || deps.Protector == nil ||
		deps.Material == nil || deps.Verifier == nil || deps.Recovery == nil || deps.Limits == nil || deps.Clock == nil || deps.Random == nil {
		return nil, ErrInvalidOwnerSetup
	}
	return &OwnerSetupService{deps: deps}, nil
}

// SetupView is returned once when the pending authenticator is created.
type SetupView struct {
	ID      domain.EnrollmentID
	Expires time.Time
	QR      []byte
	Context string
}

func (SetupView) String() string   { return "SetupView{redacted}" }
func (SetupView) GoString() string { return "SetupView{redacted}" }

type setupClaims struct {
	Kind     string                 `json:"kind"`
	Subject  domain.AdministratorID `json:"subject"`
	ID       domain.EnrollmentID    `json:"id"`
	Email    string                 `json:"email"`
	Verifier string                 `json:"verifier"`
	Expires  time.Time              `json:"expires"`
	Binding  []byte                 `json:"binding,omitempty"`
}

// Provision is called only by the local setup command with protected input.
// Its sealed, short-lived authorization can start one enrollment.
func (s *OwnerSetupService) Provision(ctx context.Context, email string, password []byte) (string, error) {
	email = strings.ToLower(strings.TrimSpace(email))
	address, err := mail.ParseAddress(email)
	if err != nil || address.Address != email || len(email) > 256 || len(password) == 0 || len(password) > 1024 {
		return "", ErrInvalidOwnerSetup
	}
	exists, err := s.deps.Store.OwnerExists(ctx)
	if err != nil {
		return "", err
	}
	if exists {
		return "", ErrOwnerAlreadyConfigured
	}
	verifier, err := s.deps.Passwords.Hash(ctx, password)
	if err != nil {
		return "", err
	}
	defer clear(verifier)
	subject, err := setupUUID(s.deps.Random)
	if err != nil {
		return "", err
	}
	id, err := setupUUID(s.deps.Random)
	if err != nil {
		return "", err
	}
	now := s.deps.Clock().UTC()
	if now.IsZero() {
		return "", ErrInvalidOwnerSetup
	}
	return s.seal(ctx, setupClaims{Kind: "provision", Subject: domain.AdministratorID(subject),
		ID: domain.EnrollmentID(id), Email: email, Verifier: string(verifier), Expires: now.Add(domain.EnrollmentWindow)})
}

// Begin exchanges the local authorization for a context-bound pending enrollment.
func (s *OwnerSetupService) Begin(ctx context.Context, token string) (SetupView, error) {
	claims, err := s.open(ctx, token, "provision")
	if err != nil {
		return SetupView{}, err
	}
	now := s.deps.Clock().UTC()
	authorizationExpiresAt := claims.Expires
	if now.IsZero() || !now.Before(authorizationExpiresAt) {
		return SetupView{}, ErrInvalidOwnerSetup
	}
	material, err := s.deps.Material.GenerateEnrollment(ctx, claims.Email)
	if err != nil {
		return SetupView{}, err
	}
	defer clear(material.Seed)
	encrypted, err := s.deps.Seeds.Encrypt(ctx, claims.Subject, 1, material.Seed)
	if err != nil {
		return SetupView{}, err
	}
	claims.Kind, claims.Expires = "confirm", now.Add(domain.EnrollmentWindow)
	claims.Binding = make([]byte, 32)
	if err := s.deps.Random(claims.Binding); err != nil {
		return SetupView{}, err
	}
	protected, err := s.seal(ctx, claims)
	if err != nil {
		return SetupView{}, err
	}
	_, err = s.deps.Store.BeginInitial(ctx, InitialEnrollment{
		ID: claims.ID, Subject: claims.Subject, PendingEncryptedSeed: encrypted,
		ProofBinding: setupBinding(claims.ID, claims.Binding), CreatedAt: now, ExpiresAt: claims.Expires,
		AuthorizationExpiresAt: authorizationExpiresAt,
	})
	if err != nil {
		return SetupView{}, err
	}
	return SetupView{ID: claims.ID, Expires: claims.Expires, QR: material.QR, Context: protected}, nil
}

// Confirm activates the verified owner and returns recovery codes only after commit.
func (s *OwnerSetupService) Confirm(ctx context.Context, token string, id domain.EnrollmentID, code string, source netip.Addr) ([]string, error) {
	claims, err := s.open(ctx, token, "confirm")
	if err != nil || claims.ID != id || len(claims.Binding) != 32 {
		return nil, ErrInvalidOwnerSetup
	}
	enrollment, err := s.deps.Store.GetEnrollment(ctx, id)
	if err != nil {
		return nil, err
	}
	binding := setupBinding(id, claims.Binding)
	if enrollment.Subject != claims.Subject || enrollment.Purpose != domain.EnrollmentInitial ||
		subtle.ConstantTimeCompare(enrollment.ProofBinding, binding) != 1 {
		return nil, ErrInvalidOwnerSetup
	}
	if enrollment.State != domain.EnrollmentPending {
		return nil, ErrStaleReplacement
	}
	now := s.deps.Clock().UTC()
	if !now.Before(enrollment.ExpiresAt) {
		if err := s.deps.Store.ExpireInitial(ctx, id, now); err != nil {
			return nil, err
		}
		return nil, domain.ErrEnrollmentExpired
	}
	if !now.Before(claims.Expires) {
		return nil, ErrInvalidOwnerSetup
	}
	subject := sha256.Sum256([]byte("bh-lisenhold:initial-setup-proof-limit:v1"))
	reservation, err := s.deps.Limits.ReserveProof(ctx, subject[:], source, now)
	if err != nil {
		return nil, err
	}
	if reservation.ID == 0 {
		return nil, &ProofRateLimitError{RetryAfter: reservation.RetryAfter}
	}
	accounting := &proofAccounting{ctx: ctx, limiter: s.deps.Limits, id: reservation.ID}
	defer func() { _ = accounting.release() }()
	if !isAuthenticatorCode(code) {
		if err := accounting.fail(subject[:], s.deps.Clock().UTC()); err != nil {
			return nil, err
		}
		return nil, ErrInvalidAuthenticatorProof
	}
	seed, err := s.deps.Seeds.Decrypt(ctx, claims.Subject, 1, enrollment.PendingEncryptedSeed)
	if err != nil {
		return nil, err
	}
	defer clear(seed)
	now = s.deps.Clock().UTC()
	step, matched, err := s.deps.Verifier.MatchStep(ctx, seed, code, now)
	if err != nil {
		return nil, err
	}
	if !matched {
		if err := accounting.fail(subject[:], s.deps.Clock().UTC()); err != nil {
			return nil, err
		}
		return nil, ErrInvalidAuthenticatorProof
	}
	if err := accounting.release(); err != nil {
		return nil, err
	}
	if err := ctx.Err(); err != nil {
		return nil, err
	}
	recovery, err := s.deps.Recovery.GenerateRecoverySet(ctx, claims.Subject, 1)
	if err != nil {
		return nil, err
	}
	if err := ctx.Err(); err != nil {
		return nil, err
	}
	if err := s.deps.Store.ActivateInitial(ctx, InitialActivation{
		EnrollmentID: id, Subject: claims.Subject, ProofBinding: binding, Email: claims.Email,
		PasswordVerifier: claims.Verifier, ActivationStep: step, RecoveryCodes: recovery.Records,
		Now: s.deps.Clock().UTC(),
	}); err != nil {
		return nil, err
	}
	return recovery.Printable, nil
}

func (s *OwnerSetupService) seal(ctx context.Context, claims setupClaims) (string, error) {
	raw, err := json.Marshal(claims)
	if err != nil {
		return "", err
	}
	defer clear(raw)
	sealed, err := s.deps.Protector.Seal(ctx, claims.Subject, raw)
	if err != nil {
		return "", err
	}
	return string(claims.Subject) + "." + base64.RawURLEncoding.EncodeToString(sealed), nil
}

func (s *OwnerSetupService) open(ctx context.Context, token, kind string) (setupClaims, error) {
	if len(token) > 16384 {
		return setupClaims{}, ErrInvalidOwnerSetup
	}
	subject, encoded, ok := strings.Cut(token, ".")
	if !ok || !setupValidUUID(subject) {
		return setupClaims{}, ErrInvalidOwnerSetup
	}
	sealed, err := base64.RawURLEncoding.DecodeString(encoded)
	if err != nil {
		return setupClaims{}, ErrInvalidOwnerSetup
	}
	raw, err := s.deps.Protector.Open(ctx, domain.AdministratorID(subject), sealed)
	if err != nil {
		return setupClaims{}, ErrInvalidOwnerSetup
	}
	defer clear(raw)
	var claims setupClaims
	if json.Unmarshal(raw, &claims) != nil || claims.Kind != kind || string(claims.Subject) != subject ||
		!setupValidUUID(string(claims.ID)) || claims.Email == "" || claims.Verifier == "" ||
		claims.Expires.IsZero() || (kind == "provision" && !s.deps.Clock().Before(claims.Expires)) {
		return setupClaims{}, ErrInvalidOwnerSetup
	}
	return claims, nil
}

func setupBinding(id domain.EnrollmentID, random []byte) []byte {
	h := sha256.New()
	_, _ = h.Write([]byte("bh-lisenhold:initial-setup-binding:v1:" + string(id)))
	_, _ = h.Write(random)
	return h.Sum(nil)
}

func setupUUID(random RandomBytes) (string, error) {
	var b [16]byte
	if err := random(b[:]); err != nil {
		return "", err
	}
	b[6] = b[6]&0x0f | 0x40
	b[8] = b[8]&0x3f | 0x80
	return fmt.Sprintf("%x-%x-%x-%x-%x", b[0:4], b[4:6], b[6:8], b[8:10], b[10:16]), nil
}

func setupValidUUID(s string) bool {
	if len(s) != 36 || s[8] != '-' || s[13] != '-' || s[18] != '-' || s[23] != '-' {
		return false
	}
	decoded, err := hex.DecodeString(strings.ReplaceAll(s, "-", ""))
	return err == nil && len(decoded) == 16
}

func isAuthenticatorCode(code string) bool {
	if len(code) != 6 {
		return false
	}
	for i := range code {
		if code[i] < '0' || code[i] > '9' {
			return false
		}
	}
	return true
}
