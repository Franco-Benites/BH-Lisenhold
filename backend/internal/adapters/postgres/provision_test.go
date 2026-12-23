package postgres

import (
	"context"
	"github.com/Franco-Benites/BH-Lisenhold/backend/internal/identity/application"
	"testing"
)

func TestBoundUnitStoreImplementsContract(t *testing.T) {
	var _ application.UnitStore = (*BoundUnitStore)(nil)
	if _, err := NewBoundUnitStore(nil).LoadUnit(context.Background(), "missing"); err == nil {
		t.Fatal("nil transaction must fail")
	}
}
