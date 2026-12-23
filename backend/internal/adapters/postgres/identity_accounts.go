package postgres

import (
	"context"
	"errors"
	"time"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"

	"github.com/Franco-Benites/BH-Lisenhold/backend/internal/identity/application"
	"github.com/Franco-Benites/BH-Lisenhold/backend/internal/identity/domain"
)

var (
	ErrInvalidUnitIdentityConfig = errors.New("invalid unit identity repository configuration")
	ErrInvalidUnitIdentityState  = errors.New("inconsistent unit identity state")
)

// UnitIdentityRepository reads current login state and records unit attempts.
type UnitIdentityRepository struct {
	pool  *pgxpool.Pool
	clock func() time.Time
}

var (
	_ application.UnitLoginReader    = (*UnitIdentityRepository)(nil)
	_ application.UnitSignInRecorder = (*UnitIdentityRepository)(nil)
)

func NewUnitIdentityRepository(pool *pgxpool.Pool) (*UnitIdentityRepository, error) {
	if pool == nil {
		return nil, ErrInvalidUnitIdentityConfig
	}
	return &UnitIdentityRepository{pool: pool, clock: time.Now}, nil
}

// FindUnitByUsername resolves a submitted username without exposing historical credentials.
func (r *UnitIdentityRepository) FindUnitByUsername(ctx context.Context, username string) (application.UnitLoginSnapshot, bool, error) {
	return r.readUnit(ctx, " WHERE a.username = $1", username)
}

func (r *UnitIdentityRepository) FindUnitByID(ctx context.Context, id domain.AccountID) (application.UnitLoginSnapshot, bool, error) {
	if !uuidFormat.MatchString(string(id)) {
		return application.UnitLoginSnapshot{}, false, nil
	}
	return r.readUnit(ctx, " WHERE a.account_id = $1", string(id))
}

func (r *UnitIdentityRepository) readUnit(ctx context.Context, predicate string, value any) (application.UnitLoginSnapshot, bool, error) {
	// One statement gives the account, current credential and open stay the same snapshot.
	const query = `SELECT a.account_id::text, a.unit_id::text, a.username, a.credential_version,
		c.version, c.password_verifier, c.encrypted_password, c.assigned_at,
		s.stay_id::text, s.start_version, s.occupant_name, s.move_in_date::text, s.started_at
		FROM unit_accounts a
		LEFT JOIN unit_credentials c ON c.account_id = a.account_id AND c.version = a.credential_version
		LEFT JOIN stays s ON s.account_id = a.account_id AND s.closed_at IS NULL`
	var accountID, unitID, username string
	var version int
	var credentialVersion, stayVersion *int
	var verifier, stayID, occupant, moveIn *string
	var encrypted []byte
	var assignedAt, startedAt *time.Time
	err := r.pool.QueryRow(ctx, query+predicate, value).Scan(
		&accountID, &unitID, &username, &version,
		&credentialVersion, &verifier, &encrypted, &assignedAt,
		&stayID, &stayVersion, &occupant, &moveIn, &startedAt,
	)
	if errors.Is(err, pgx.ErrNoRows) {
		return application.UnitLoginSnapshot{}, false, nil
	}
	if err != nil {
		return application.UnitLoginSnapshot{}, false, err
	}
	result := application.UnitLoginSnapshot{Account: domain.UnitAccount{
		ID: domain.AccountID(accountID), UnitID: domain.UnitID(unitID), Username: username, CredentialVersion: version,
	}}
	if version > 0 {
		if credentialVersion == nil || *credentialVersion != version || verifier == nil || assignedAt == nil || len(encrypted) == 0 {
			return application.UnitLoginSnapshot{}, false, ErrInvalidUnitIdentityState
		}
		result.Credential = &domain.UnitCredential{
			AccountID: result.Account.ID, Version: version, PasswordVerifier: *verifier,
			EncryptedPassword: encrypted, AssignedAt: assignedAt.UTC(),
		}
	} else if credentialVersion != nil {
		return application.UnitLoginSnapshot{}, false, ErrInvalidUnitIdentityState
	}
	if stayID != nil {
		if stayVersion == nil || occupant == nil || moveIn == nil || startedAt == nil {
			return application.UnitLoginSnapshot{}, false, ErrInvalidUnitIdentityState
		}
		result.Stay = &domain.Stay{
			ID: domain.StayID(*stayID), AccountID: result.Account.ID, StartVersion: *stayVersion,
			OccupantName: *occupant, MoveInDate: *moveIn, StartedAt: startedAt.UTC(),
		}
	}
	return result, true, nil
}
