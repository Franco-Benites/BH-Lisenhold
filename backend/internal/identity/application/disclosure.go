package application

import (
	"context"
	"errors"
	"github.com/Franco-Benites/BH-Lisenhold/backend/internal/identity/domain"
)

var ErrPasswordUnset = errors.New("password unset")

// DisclosureStore rechecks and locks the administrator session, selected unit,
// and credential version throughout release. The callback must not retain ciphertext.
type DisclosureStore interface {
	WithCurrentPassword(context.Context, domain.AdministratorPrincipal, domain.UnitID, int, func(domain.AccountID, EncryptedUnitPassword) error) error
}
type DisclosureService struct {
	Store  DisclosureStore
	Cipher UnitPasswordCipher
}

func (s DisclosureService) Reveal(ctx context.Context, actor domain.AdministratorPrincipal, unit domain.UnitID, version int) ([]byte, error) {
	if actor.AdministratorID == "" || actor.SessionID == "" {
		return nil, ErrSessionRequired
	}
	if s.Store == nil || s.Cipher == nil || unit == "" || version < 0 {
		return nil, ErrIdentityUnavailable
	}
	var secret []byte
	err := s.Store.WithCurrentPassword(ctx, actor, unit, version, func(account domain.AccountID, encrypted EncryptedUnitPassword) error {
		var err error
		secret, err = s.Cipher.Decrypt(ctx, account, version, encrypted)
		if err != nil || len(secret) == 0 {
			clear(secret)
			secret = nil
			return ErrIdentityUnavailable
		}
		return nil
	})
	if err != nil {
		clear(secret)
		return nil, err
	}
	return secret, nil
}
