package application

import (
	"context"
	"github.com/Franco-Benites/BH-Lisenhold/backend/internal/identity/domain"
	"testing"
	"time"
)

func TestReadUnitAccess(t *testing.T) {
	r := occupancyFake{snapshot: UnitSnapshot{Account: domain.UnitAccount{ID: "a", UnitID: "u", Username: "PROP001-DEP04"}}}
	now := func() time.Time { return time.Date(2026, 12, 16, 0, 0, 0, 0, time.UTC) }
	got, err := ReadUnitAccess(context.Background(), r, "u", now)
	if err != nil || got.Username != "PROP001-DEP04" || got.HasCredential || got.ActiveStayID != "" {
		t.Fatalf("got %+v %v", got, err)
	}
}
