package application

import (
	"context"
	"crypto/sha256"
	"crypto/subtle"
	"encoding/base64"
	"errors"
	"net/netip"
	"time"

	"github.com/Franco-Benites/BH-Lisenhold/backend/internal/identity/domain"
)

var (
	ErrInvalidReplacement = errors.New("invalid authenticator replacement")
	ErrStaleReplacement   = errors.New("authenticator replacement is no longer pending")
)

type OwnerActor struct {
	AdminID   domain.AdministratorID
	SessionID domain.SessionID
}

type FactorStatus struct {
	Generation     int64
	RemainingCodes int
}

type ReplacementStart struct {
	Actor                      OwnerActor
	ID                         domain.EnrollmentID
	Generation                 int64
	ProofDigest, Seed, Binding []byte
	CreatedAt, ExpiresAt       time.Time
}

type ReplacementConfirmation struct {
	Actor      OwnerActor
	ID         domain.EnrollmentID
	Generation int64
	Binding    []byte
	Step       int64
	Codes      []domain.RecoveryCode
	Now        time.Time
}

type ReplacementCancellation struct {
	Actor      OwnerActor
	ID         domain.EnrollmentID
	Generation int64
	Binding    []byte
	Now        time.Time
}

// The store rechecks the session, proof, generation and deadlines under lock.
type ReplacementStore interface {
	ResolveOwner(context.Context, []byte) (OwnerActor, error)
	FactorStatus(context.Context, OwnerActor) (FactorStatus, string, error)
	CleanupExpiredEnrollments(context.Context) error
	GetEnrollment(context.Context, domain.EnrollmentID) (domain.Enrollment, error)
	BeginReplacement(context.Context, ReplacementStart) error
	ConfirmReplacement(context.Context, ReplacementConfirmation) error
	CancelReplacement(context.Context, ReplacementCancellation) error
	ExpireEnrollment(context.Context, domain.EnrollmentID, time.Time) error
}

type ReplacementDependencies struct {
	Store    ReplacementStore
	Seeds    OwnerSeedCipher
	Material EnrollmentGenerator
	Verifier AuthenticatorVerifier
	Recovery RecoveryGenerator
	Limits   ProofLimiter
	Clock    Clock
	Random   RandomBytes
}

type ReplacementService struct{ deps ReplacementDependencies }

func NewReplacementService(d ReplacementDependencies) (*ReplacementService, error) {
	if d.Store == nil || d.Seeds == nil || d.Material == nil || d.Verifier == nil || d.Recovery == nil ||
		d.Limits == nil || d.Clock == nil || d.Random == nil {
		return nil, ErrInvalidReplacement
	}
	return &ReplacementService{deps: d}, nil
}

type FactorIssuance struct {
	Generation    int64
	RecoveryCodes []string
}

func (FactorIssuance) String() string   { return "FactorIssuance{redacted}" }
func (FactorIssuance) GoString() string { return "FactorIssuance{redacted}" }

func (s *ReplacementService) Status(ctx context.Context, sessionDigest []byte) (FactorStatus, error) {
	actor, err := s.deps.Store.ResolveOwner(ctx, sessionDigest)
	if err != nil {
		return FactorStatus{}, err
	}
	if err := s.deps.Store.CleanupExpiredEnrollments(ctx); err != nil {
		return FactorStatus{}, err
	}
	status, _, err := s.deps.Store.FactorStatus(ctx, actor)
	return status, err
}

func (s *ReplacementService) Begin(ctx context.Context, sessionDigest []byte, proof string) (SetupView, error) {
	actor, err := s.deps.Store.ResolveOwner(ctx, sessionDigest)
	if err != nil {
		return SetupView{}, err
	}
	digest, err := DigestOpaqueToken(proof, "replacement")
	if err != nil {
		return SetupView{}, ErrInvalidReplacement
	}
	if err := s.deps.Store.CleanupExpiredEnrollments(ctx); err != nil {
		return SetupView{}, err
	}
	status, email, err := s.deps.Store.FactorStatus(ctx, actor)
	if err != nil {
		return SetupView{}, err
	}
	id, err := setupUUID(s.deps.Random)
	if err != nil {
		return SetupView{}, err
	}
	contextBytes := make([]byte, 32)
	if err := s.deps.Random(contextBytes); err != nil {
		return SetupView{}, err
	}
	defer clear(contextBytes)
	material, err := s.deps.Material.GenerateEnrollment(ctx, email)
	if err != nil {
		return SetupView{}, err
	}
	defer clear(material.Seed)
	encrypted, err := s.deps.Seeds.Encrypt(ctx, actor.AdminID, status.Generation+1, material.Seed)
	if err != nil {
		return SetupView{}, err
	}
	now := s.deps.Clock().UTC()
	expires := now.Add(domain.EnrollmentWindow)
	err = s.deps.Store.BeginReplacement(ctx, ReplacementStart{
		Actor: actor, ID: domain.EnrollmentID(id), Generation: status.Generation, ProofDigest: digest,
		Seed: encrypted, Binding: contextBytes, CreatedAt: now, ExpiresAt: expires,
	})
	if err != nil {
		return SetupView{}, err
	}
	return SetupView{ID: domain.EnrollmentID(id), Expires: expires, QR: material.QR,
		Context: base64.RawURLEncoding.EncodeToString(contextBytes)}, nil
}

func (s *ReplacementService) bound(ctx context.Context, sessionDigest []byte, token string, id domain.EnrollmentID) (OwnerActor, domain.Enrollment, []byte, error) {
	actor, err := s.deps.Store.ResolveOwner(ctx, sessionDigest)
	if err != nil {
		return OwnerActor{}, domain.Enrollment{}, nil, err
	}
	if len(token) != 43 {
		return OwnerActor{}, domain.Enrollment{}, nil, ErrInvalidReplacement
	}
	raw, err := base64.RawURLEncoding.DecodeString(token)
	if err != nil || len(raw) != 32 || base64.RawURLEncoding.EncodeToString(raw) != token {
		clear(raw)
		return OwnerActor{}, domain.Enrollment{}, nil, ErrInvalidReplacement
	}
	enrollment, err := s.deps.Store.GetEnrollment(ctx, id)
	if err != nil {
		clear(raw)
		return OwnerActor{}, domain.Enrollment{}, nil, err
	}
	binding := domain.ReplacementBinding(actor.SessionID, actor.AdminID, enrollment.ExpectedGeneration, raw)
	if enrollment.Subject != actor.AdminID || enrollment.Purpose != domain.EnrollmentReplacement ||
		subtle.ConstantTimeCompare(binding, enrollment.ProofBinding) != 1 {
		clear(raw)
		return OwnerActor{}, domain.Enrollment{}, nil, ErrInvalidReplacement
	}
	if enrollment.State != domain.EnrollmentPending {
		clear(raw)
		return OwnerActor{}, domain.Enrollment{}, nil, ErrStaleReplacement
	}
	if now := s.deps.Clock().UTC(); !now.Before(enrollment.ExpiresAt) {
		clear(raw)
		if err := s.deps.Store.ExpireEnrollment(ctx, id, now); err != nil {
			return OwnerActor{}, domain.Enrollment{}, nil, err
		}
		return OwnerActor{}, domain.Enrollment{}, nil, domain.ErrEnrollmentExpired
	}
	return actor, enrollment, raw, nil
}

// OwnerFactorLimitKey is shared by all challenges and factor methods for this owner.
func OwnerFactorLimitKey(id domain.AdministratorID) []byte {
	digest := sha256.Sum256([]byte("bh-lisenhold:owner-factor-limit:v1:" + string(id)))
	return digest[:]
}

func (s *ReplacementService) Confirm(ctx context.Context, sessionDigest []byte, token string, id domain.EnrollmentID, code string, source netip.Addr) (FactorIssuance, error) {
	actor, enrollment, binding, err := s.bound(ctx, sessionDigest, token, id)
	if err != nil {
		return FactorIssuance{}, err
	}
	defer clear(binding)
	key := OwnerFactorLimitKey(actor.AdminID)
	reservation, err := s.deps.Limits.ReserveProof(ctx, key, source, s.deps.Clock().UTC())
	if err != nil {
		return FactorIssuance{}, err
	}
	if reservation.ID == 0 {
		return FactorIssuance{}, &ProofRateLimitError{RetryAfter: reservation.RetryAfter}
	}
	accounting := &proofAccounting{ctx: ctx, limiter: s.deps.Limits, id: reservation.ID}
	defer func() { _ = accounting.release() }()
	fail := func() (FactorIssuance, error) {
		if err := accounting.fail(key, s.deps.Clock().UTC()); err != nil {
			return FactorIssuance{}, err
		}
		return FactorIssuance{}, ErrInvalidAuthenticatorProof
	}
	if !isAuthenticatorCode(code) {
		return fail()
	}
	seed, err := s.deps.Seeds.Decrypt(ctx, actor.AdminID, enrollment.ExpectedGeneration+1, enrollment.PendingEncryptedSeed)
	if err != nil {
		return FactorIssuance{}, err
	}
	defer clear(seed)
	step, matched, err := s.deps.Verifier.MatchStep(ctx, seed, code, s.deps.Clock().UTC())
	if err != nil {
		return FactorIssuance{}, err
	}
	if !matched {
		return fail()
	}
	if err := accounting.release(); err != nil {
		return FactorIssuance{}, err
	}
	if err := ctx.Err(); err != nil {
		return FactorIssuance{}, err
	}
	next := enrollment.ExpectedGeneration + 1
	recovery, err := s.deps.Recovery.GenerateRecoverySet(ctx, actor.AdminID, next)
	if err != nil {
		return FactorIssuance{}, err
	}
	if err := ctx.Err(); err != nil {
		return FactorIssuance{}, err
	}
	err = s.deps.Store.ConfirmReplacement(ctx, ReplacementConfirmation{
		Actor: actor, ID: id, Generation: enrollment.ExpectedGeneration, Binding: binding, Step: step,
		Codes: recovery.Records, Now: s.deps.Clock().UTC(),
	})
	if err != nil {
		return FactorIssuance{}, err
	}
	return FactorIssuance{Generation: next, RecoveryCodes: recovery.Printable}, nil
}

func (s *ReplacementService) Cancel(ctx context.Context, sessionDigest []byte, token string, id domain.EnrollmentID) error {
	actor, enrollment, binding, err := s.bound(ctx, sessionDigest, token, id)
	if err != nil {
		return err
	}
	defer clear(binding)
	return s.deps.Store.CancelReplacement(ctx, ReplacementCancellation{
		Actor: actor, ID: id, Generation: enrollment.ExpectedGeneration, Binding: binding, Now: s.deps.Clock().UTC(),
	})
}
