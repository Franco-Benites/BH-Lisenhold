package postgres

import (
	"context"
	"errors"
	"fmt"
	"math"
	"strings"
	"time"

	identityapp "github.com/Franco-Benites/BH-Lisenhold/backend/internal/identity/application"
	"github.com/Franco-Benites/BH-Lisenhold/backend/internal/identity/domain"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgconn"
	"github.com/jackc/pgx/v5/pgxpool"
)

var ErrRegistryInvalid = errors.New("invalid registry input")
var ErrRegistryNotFound = errors.New("registry record not found")
var ErrUnitNumberTaken = errors.New("unit number taken")

type PropertyInput struct {
	Name          string  `json:"name"`
	Latitude      float64 `json:"-"`
	Longitude     float64 `json:"-"`
	StreetAddress string  `json:"street_address"`
	District      string  `json:"district"`
	Province      string  `json:"province"`
	Department    string  `json:"department"`
	Reference     *string `json:"reference,omitempty"`
}
type Pin struct {
	Latitude  float64 `json:"latitude"`
	Longitude float64 `json:"longitude"`
}

type Property struct {
	ID   string `json:"property_id"`
	Code string `json:"property_code"`
	PropertyInput
	Pin       *Pin   `json:"pin,omitempty"`
	UnitCount int    `json:"unit_count"`
	Units     []Unit `json:"units,omitempty"`
}
type UnitInput struct {
	Number       int    `json:"unit_number"`
	Name         string `json:"name,omitempty"`
	BedroomCount *int   `json:"bedroom_count,omitempty"`
}
type Unit struct {
	ID         string `json:"unit_id"`
	PropertyID string `json:"property_id"`
	UnitInput
	Username        string `json:"username"`
	OccupancyStatus string `json:"occupancy_status"`
}
type Registry struct{ Pool *pgxpool.Pool }

func NewRegistry(pool *pgxpool.Pool) *Registry { return &Registry{Pool: pool} }
func validProperty(p PropertyInput) bool {
	return strings.TrimSpace(p.Name) != "" && strings.TrimSpace(p.StreetAddress) != "" && strings.TrimSpace(p.District) != "" && strings.TrimSpace(p.Province) != "" && strings.TrimSpace(p.Department) != "" && !math.IsNaN(p.Latitude) && !math.IsNaN(p.Longitude) && p.Latitude >= -90 && p.Latitude <= 90 && p.Longitude >= -180 && p.Longitude <= 180
}
func (r *Registry) CreateProperty(ctx context.Context, input PropertyInput) (p Property, err error) {
	if !validProperty(input) {
		return p, ErrRegistryInvalid
	}
	p.PropertyInput = input
	p.Pin = &Pin{Latitude: input.Latitude, Longitude: input.Longitude}
	err = pgx.BeginTxFunc(ctx, r.Pool, pgx.TxOptions{}, func(tx pgx.Tx) error {
		var n int64
		if e := tx.QueryRow(ctx, `UPDATE property_code_counter SET last_number=last_number+1 WHERE singleton RETURNING last_number`).Scan(&n); e != nil {
			return e
		}
		p.Code = fmt.Sprintf("PROP%03d", n)
		return tx.QueryRow(ctx, `INSERT INTO properties(property_code,name,latitude,longitude,street_address,district,province,department,reference) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING id::text`, p.Code, input.Name, input.Latitude, input.Longitude, input.StreetAddress, input.District, input.Province, input.Department, input.Reference).Scan(&p.ID)
	})
	return
}
func (r *Registry) CreateUnit(ctx context.Context, propertyID string, input UnitInput) (u Unit, err error) {
	if input.Number <= 0 || (input.BedroomCount != nil && *input.BedroomCount < 0) {
		return u, ErrRegistryInvalid
	}
	u.PropertyID = propertyID
	u.UnitInput = input
	err = pgx.BeginTxFunc(ctx, r.Pool, pgx.TxOptions{}, func(tx pgx.Tx) error {
		var code, account string
		e := tx.QueryRow(ctx, `SELECT property_code FROM properties WHERE id::text=$1`, propertyID).Scan(&code)
		if errors.Is(e, pgx.ErrNoRows) {
			return ErrRegistryNotFound
		}
		if e != nil {
			return e
		}
		e = tx.QueryRow(ctx, `INSERT INTO rental_units(property_id,unit_number,name,bedroom_count) VALUES($1,$2,$3,$4) RETURNING id::text,gen_random_uuid()::text`, propertyID, input.Number, input.Name, input.BedroomCount).Scan(&u.ID, &account)
		if e != nil {
			var pe *pgconn.PgError
			if errors.As(e, &pe) && pe.ConstraintName == "rental_units_property_number_key" {
				return ErrUnitNumberTaken
			}
			return e
		}
		u.Username, e = identityapp.ProvisionUnitAccount(ctx, NewBoundUnitStore(tx), domain.AccountID(account), domain.UnitID(u.ID), code, input.Number)
		u.OccupancyStatus = "vacant"
		return e
	})
	return
}
func (r *Registry) UnitIDs(ctx context.Context, propertyID string) ([]string, error) {
	rows, e := r.Pool.Query(ctx, `SELECT id::text FROM rental_units WHERE property_id::text=$1 ORDER BY unit_number`, propertyID)
	if e != nil {
		return nil, e
	}
	defer rows.Close()
	ids := []string{}
	for rows.Next() {
		var id string
		if e = rows.Scan(&id); e != nil {
			return nil, e
		}
		ids = append(ids, id)
	}
	return ids, rows.Err()
}

func (r *Registry) ListProperties(ctx context.Context) ([]Property, error) {
	rows, err := r.Pool.Query(ctx, `SELECT p.id::text,p.property_code,p.name,count(u.id) FROM properties p LEFT JOIN rental_units u ON u.property_id=p.id GROUP BY p.id ORDER BY p.property_code`)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	out := []Property{}
	for rows.Next() {
		var p Property
		if err = rows.Scan(&p.ID, &p.Code, &p.Name, &p.UnitCount); err != nil {
			return nil, err
		}
		out = append(out, p)
	}
	return out, rows.Err()
}

// loadRegistryAccess uses the identity-owned projection in the registry snapshot.
func loadRegistryAccess(ctx context.Context, tx pgx.Tx, u *Unit) error {
	store := NewBoundUnitStore(tx)
	snapshot, err := store.LoadUnit(ctx, domain.UnitID(u.ID))
	if err != nil {
		return identityapp.ErrIdentityUnavailable
	}
	occupied, err := identityapp.ReadOccupancy(ctx, store, domain.UnitID(u.ID), time.Now)
	if err != nil {
		return identityapp.ErrIdentityUnavailable
	}
	u.Username = snapshot.Account.Username
	u.OccupancyStatus = "vacant"
	if occupied {
		u.OccupancyStatus = "occupied"
	}
	return nil
}
func (r *Registry) Property(ctx context.Context, id string) (p Property, err error) {
	err = pgx.BeginTxFunc(ctx, r.Pool, pgx.TxOptions{IsoLevel: pgx.RepeatableRead, AccessMode: pgx.ReadOnly}, func(tx pgx.Tx) error {
		e := tx.QueryRow(ctx, `SELECT id::text,property_code,name,latitude,longitude,street_address,district,province,department,reference FROM properties WHERE id::text=$1`, id).Scan(&p.ID, &p.Code, &p.Name, &p.Latitude, &p.Longitude, &p.StreetAddress, &p.District, &p.Province, &p.Department, &p.Reference)
		if errors.Is(e, pgx.ErrNoRows) {
			return ErrRegistryNotFound
		}
		if e != nil {
			return e
		}
		p.Pin = &Pin{Latitude: p.Latitude, Longitude: p.Longitude}
		rows, e := tx.Query(ctx, `SELECT id::text,property_id::text,unit_number,name,bedroom_count FROM rental_units WHERE property_id::text=$1 ORDER BY unit_number`, id)
		if e != nil {
			return e
		}
		p.Units = []Unit{}
		for rows.Next() {
			var u Unit
			if e = rows.Scan(&u.ID, &u.PropertyID, &u.Number, &u.Name, &u.BedroomCount); e != nil {
				rows.Close()
				return e
			}
			p.Units = append(p.Units, u)
		}
		e = rows.Err()
		rows.Close()
		if e != nil {
			return e
		}
		for i := range p.Units {
			if e = loadRegistryAccess(ctx, tx, &p.Units[i]); e != nil {
				return e
			}
		}
		p.UnitCount = len(p.Units)
		return nil
	})
	return
}
func (r *Registry) Unit(ctx context.Context, id string) (u Unit, err error) {
	err = pgx.BeginTxFunc(ctx, r.Pool, pgx.TxOptions{IsoLevel: pgx.RepeatableRead, AccessMode: pgx.ReadOnly}, func(tx pgx.Tx) error {
		e := tx.QueryRow(ctx, `SELECT id::text,property_id::text,unit_number,name,bedroom_count FROM rental_units WHERE id::text=$1`, id).Scan(&u.ID, &u.PropertyID, &u.Number, &u.Name, &u.BedroomCount)
		if errors.Is(e, pgx.ErrNoRows) {
			return ErrRegistryNotFound
		}
		if e != nil {
			return e
		}
		return loadRegistryAccess(ctx, tx, &u)
	})
	return
}
func (r *Registry) RenameProperty(ctx context.Context, id, name string) (Property, error) {
	if strings.TrimSpace(name) == "" {
		return Property{}, ErrRegistryInvalid
	}
	tag, err := r.Pool.Exec(ctx, `UPDATE properties SET name=$2 WHERE id::text=$1`, id, name)
	if err != nil {
		return Property{}, err
	}
	if tag.RowsAffected() != 1 {
		return Property{}, ErrRegistryNotFound
	}
	return r.Property(ctx, id)
}
func (r *Registry) UpdateUnit(ctx context.Context, id string, name *string, bedrooms *int) (Unit, error) {
	if (name == nil && bedrooms == nil) || (bedrooms != nil && *bedrooms < 0) {
		return Unit{}, ErrRegistryInvalid
	}
	tag, err := r.Pool.Exec(ctx, `UPDATE rental_units SET name=COALESCE($2,name),bedroom_count=COALESCE($3,bedroom_count) WHERE id::text=$1`, id, name, bedrooms)
	if err != nil {
		return Unit{}, err
	}
	if tag.RowsAffected() != 1 {
		return Unit{}, ErrRegistryNotFound
	}
	return r.Unit(ctx, id)
}
