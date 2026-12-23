package postgres

import (
	"errors"
	"testing"
	"time"

	"github.com/jackc/pgx/v5/pgxpool"
)

func TestIdentityRepositoriesShareInjectedClock(t *testing.T) {
	pool := &pgxpool.Pool{}
	now := time.Date(2001, 2, 3, 4, 5, 6, 123, time.UTC)
	clock := func() time.Time { return now }
	factors, err := NewFactorRepositoryWithClock(pool, clock)
	if err != nil {
		t.Fatal(err)
	}
	units, err := NewUnitIdentityRepositoryWithClock(pool, clock)
	if err != nil {
		t.Fatal(err)
	}
	now = now.Add(time.Minute)
	if !factors.currentTime().Equal(now) || !units.clock().Equal(now) {
		t.Fatal("repositories used a different clock")
	}
	if _, err := NewFactorRepositoryWithClock(pool, nil); !errors.Is(err, ErrInvalidFactorConfig) {
		t.Fatal(err)
	}
	if _, err := NewUnitIdentityRepositoryWithClock(pool, nil); !errors.Is(err, ErrInvalidUnitIdentityConfig) {
		t.Fatal(err)
	}
}
