package postgres

import (
	"context"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"

	"github.com/Franco-Benites/BH-Lisenhold/backend/internal/identity/application"
)

// IdentityTransactions binds a repository for the lifetime of a callback.
// Callers that already own a transaction (e.g. registry provisioning) use
// Bind directly. The repository must never commit or roll back its caller.
type IdentityTransactions struct {
	Pool *pgxpool.Pool
	Bind func(pgx.Tx) application.UnitStore
}

var (
	_ application.TransactionRunner = IdentityTransactions{}
	_ application.SnapshotReader    = IdentityTransactions{}
)

func withinTx(ctx context.Context, pool *pgxpool.Pool, mode pgx.TxAccessMode, run func(pgx.Tx) error) error {
	return pgx.BeginTxFunc(ctx, pool, pgx.TxOptions{
		IsoLevel:   pgx.ReadCommitted,
		AccessMode: mode,
	}, run)
}

func (r IdentityTransactions) WithinTx(ctx context.Context, run func(application.UnitStore) error) error {
	return withinTx(ctx, r.Pool, pgx.ReadWrite, func(tx pgx.Tx) error {
		return run(r.Bind(tx))
	})
}

// WithinSnapshot supplies a read-only repository. At Read Committed each
// statement has its own snapshot, so load related facts in a single query.
func (r IdentityTransactions) WithinSnapshot(ctx context.Context, read func(application.UnitReader) error) error {
	return withinTx(ctx, r.Pool, pgx.ReadOnly, func(tx pgx.Tx) error {
		return read(r.Bind(tx))
	})
}
