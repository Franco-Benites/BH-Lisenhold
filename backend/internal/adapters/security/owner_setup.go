package security

import (
	"context"
	"crypto/hmac"
	"crypto/sha256"

	"github.com/Franco-Benites/BH-Lisenhold/backend/internal/identity/application"
	"github.com/Franco-Benites/BH-Lisenhold/backend/internal/identity/domain"
)

// OwnerSetupProtector seals short-lived setup credentials using a separate
// derived key and a purpose-bound authenticated envelope.
type OwnerSetupProtector struct{ cipher aeadCipher }

func NewOwnerSetupProtector(current string, keys map[string][]byte) *OwnerSetupProtector {
	derived := make(map[string][]byte, len(keys))
	for id, key := range keys {
		if len(key) != aes256KeyBytes {
			derived[id] = nil
			continue
		}
		mac := hmac.New(sha256.New, key)
		_, _ = mac.Write([]byte("bh-lisenhold:owner-setup-key:v1"))
		derived[id] = mac.Sum(nil)
	}
	c := newAEADCipher(current, derived, "owner-setup-authorization", ownerKindAdministrator)
	for _, key := range derived {
		clear(key)
	}
	return &OwnerSetupProtector{cipher: c}
}

func (p *OwnerSetupProtector) Seal(ctx context.Context, id domain.AdministratorID, data []byte) ([]byte, error) {
	if p == nil {
		return nil, ErrInvalidCipherConfig
	}
	return p.cipher.encrypt(ctx, string(id), 1, data)
}

func (p *OwnerSetupProtector) Open(ctx context.Context, id domain.AdministratorID, data []byte) ([]byte, error) {
	if p == nil {
		return nil, ErrInvalidCipherConfig
	}
	return p.cipher.decrypt(ctx, string(id), 1, data)
}

type TOTPEnrollmentGenerator struct{ issuer string }

func NewTOTPEnrollmentGenerator(issuer string) *TOTPEnrollmentGenerator {
	return &TOTPEnrollmentGenerator{issuer: issuer}
}

func (g *TOTPEnrollmentGenerator) GenerateEnrollment(ctx context.Context, account string) (application.EnrollmentMaterial, error) {
	if err := ctx.Err(); err != nil {
		return application.EnrollmentMaterial{}, err
	}
	if g == nil {
		return application.EnrollmentMaterial{}, ErrInvalidTOTPConfig
	}
	material, err := GenerateTOTPEnrollment(TOTPEnrollmentOptions{Issuer: g.issuer, AccountName: account})
	if err != nil {
		return application.EnrollmentMaterial{}, err
	}
	return application.EnrollmentMaterial{Seed: material.Seed, QR: material.QRImage}, nil
}

func (g *RecoveryCodeGenerator) GenerateRecoverySet(ctx context.Context, id domain.AdministratorID, generation int64) (application.RecoverySet, error) {
	set, err := g.GenerateSet(ctx, id, generation)
	if err != nil {
		return application.RecoverySet{}, err
	}
	return application.RecoverySet{Printable: set.Printable, Records: set.Records}, nil
}
