package application

import (
	"context"
	"errors"
	"github.com/Franco-Benites/BH-Lisenhold/backend/internal/identity/domain"
	"testing"
)

type disclosureStoreFake struct {
	calls      int
	err        error
	account    domain.AccountID
	ciphertext EncryptedUnitPassword
}

func (s *disclosureStoreFake) WithCurrentPassword(ctx context.Context, actor domain.AdministratorPrincipal, unit domain.UnitID, version int, release func(domain.AccountID, EncryptedUnitPassword) error) error {
	s.calls++
	if s.err != nil {
		return s.err
	}
	return release(s.account, s.ciphertext)
}

type disclosureCipherFake struct {
	seen int
	err  error
}

func (c *disclosureCipherFake) Encrypt(context.Context, domain.AccountID, int, []byte) (EncryptedUnitPassword, error) {
	panic("unexpected encrypt")
}
func (c *disclosureCipherFake) Decrypt(_ context.Context, _ domain.AccountID, version int, _ EncryptedUnitPassword) ([]byte, error) {
	c.seen = version
	if c.err != nil {
		return nil, c.err
	}
	return []byte("current-only"), nil
}
func TestDisclosureChecksActorAndPropagatesBoundedFailures(t *testing.T) {
	store := &disclosureStoreFake{account: "account", ciphertext: []byte("encrypted")}
	cipher := &disclosureCipherFake{}
	service := DisclosureService{Store: store, Cipher: cipher}
	if _, err := service.Reveal(context.Background(), domain.AdministratorPrincipal{}, "unit", 1); !errors.Is(err, ErrSessionRequired) || store.calls != 0 {
		t.Fatalf("missing actor: %v", err)
	}
	actor := domain.AdministratorPrincipal{AdministratorID: "owner", SessionID: "session"}
	value, err := service.Reveal(context.Background(), actor, "unit", 3)
	if err != nil || string(value) != "current-only" || cipher.seen != 3 {
		t.Fatalf("current result: %q %v", value, err)
	}
	store.err = ErrStaleCredential
	if value, err = service.Reveal(context.Background(), actor, "unit", 2); !errors.Is(err, ErrStaleCredential) || len(value) != 0 {
		t.Fatal("stale version returned secret")
	}
	store.err = nil
	cipher.err = errors.New("sensitive decrypt details")
	if value, err = service.Reveal(context.Background(), actor, "unit", 3); !errors.Is(err, ErrIdentityUnavailable) || len(value) != 0 {
		t.Fatal("decryption failure not redacted")
	}
}
