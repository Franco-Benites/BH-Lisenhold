package application

import (
	"context"
	"errors"
	"github.com/Franco-Benites/BH-Lisenhold/backend/internal/identity/domain"
	"testing"
	"time"
)

type occupancyFake struct {
	snapshot UnitSnapshot
	err      error
}

func (f occupancyFake) LoadUnit(context.Context, domain.UnitID) (UnitSnapshot, error) {
	return f.snapshot, f.err
}
func TestReadOccupancyFailsClosed(t *testing.T) {
	now := func() time.Time { return time.Date(2026, 12, 16, 0, 0, 0, 0, time.UTC) }
	if _, err := ReadOccupancy(context.Background(), occupancyFake{err: errors.New("offline")}, "unit", now); err == nil {
		t.Fatal("failed read must not imply vacancy")
	}
	state := UnitSnapshot{Account: domain.UnitAccount{ID: "account", UnitID: "unit", Username: "PROP001-DEP04"}}
	occupied, err := ReadOccupancy(context.Background(), occupancyFake{snapshot: state}, "unit", now)
	if err != nil || occupied {
		t.Fatalf("got %v %v", occupied, err)
	}
}
