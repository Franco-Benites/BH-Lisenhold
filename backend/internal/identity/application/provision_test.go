package application

import (
	"context"
	"github.com/Franco-Benites/BH-Lisenhold/backend/internal/identity/domain"
	"testing"
)

type provisioningFake struct{ account domain.UnitAccount }

func (f *provisioningFake) InsertUnitAccount(_ context.Context, a domain.UnitAccount) error {
	f.account = a
	return nil
}
func (f *provisioningFake) LoadUnit(_ context.Context, _ domain.UnitID) (UnitSnapshot, error) {
	return UnitSnapshot{Account: f.account}, nil
}
func TestProvisionUnitAccount(t *testing.T) {
	f := &provisioningFake{}
	got, err := ProvisionUnitAccount(context.Background(), f, "account", "unit", "PROP001", 4)
	if err != nil || got != "PROP001-DEP04" || f.account.UnitID != "unit" || f.account.CredentialVersion != 0 {
		t.Fatalf("got %q %+v %v", got, f.account, err)
	}
}
