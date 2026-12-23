package application

import (
	"context"
	"github.com/Franco-Benites/BH-Lisenhold/backend/internal/identity/domain"
)

// ProvisionUnitAccount participates in the registry caller's existing transaction.
// Its repository must remain bound to that transaction and must not commit it.
func ProvisionUnitAccount(ctx context.Context, store UnitStore, accountID domain.AccountID, unitID domain.UnitID, propertyCode string, unitNumber int) (string, error) {
	if store == nil || accountID == "" || unitID == "" {
		return "", domain.ErrInvalidUnitAccount
	}
	username, err := domain.UnitUsername(propertyCode, unitNumber)
	if err != nil {
		return "", err
	}
	account := domain.UnitAccount{ID: accountID, UnitID: unitID, Username: username}
	if err := store.InsertUnitAccount(ctx, account); err != nil {
		return "", err
	}
	return username, nil
}
