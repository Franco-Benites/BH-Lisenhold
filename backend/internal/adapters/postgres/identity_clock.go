package postgres

import (
	"time"

	"github.com/jackc/pgx/v5/pgxpool"
)

// NewFactorRepositoryWithClock shares the application clock with locked
// enrollment expiry checks.
func NewFactorRepositoryWithClock(pool *pgxpool.Pool, clock func() time.Time) (*FactorRepository, error) {
	if pool == nil || clock == nil {
		return nil, ErrInvalidFactorConfig
	}
	return &FactorRepository{pool: pool, clock: clock}, nil
}

// NewUnitIdentityRepositoryWithClock shares the application clock with
// sign-in decisions recorded under the unit account lock.
func NewUnitIdentityRepositoryWithClock(pool *pgxpool.Pool, clock func() time.Time) (*UnitIdentityRepository, error) {
	if pool == nil || clock == nil {
		return nil, ErrInvalidUnitIdentityConfig
	}
	return &UnitIdentityRepository{pool: pool, clock: clock}, nil
}
