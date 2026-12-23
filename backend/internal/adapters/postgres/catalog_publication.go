package postgres

import (
	"context"
	"crypto/rand"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"errors"
	"strconv"

	catalog "github.com/Franco-Benites/BH-Lisenhold/backend/internal/catalog/application"
	identity "github.com/Franco-Benites/BH-Lisenhold/backend/internal/identity/application"
	"github.com/Franco-Benites/BH-Lisenhold/backend/internal/identity/domain"
	"github.com/jackc/pgx/v5"
)

type catalogResolved struct {
	Projection catalog.Listing
	AssetIDs   []string
	Kinds      []string
	Revision   int
	Token      string
}

func (r CatalogReader) resolve(ctx context.Context, tx pgx.Tx, id string, s catalog.Selection, lock bool) (catalogResolved, error) {
	var out catalogResolved
	if len(s.TagIDs) > 0 || len(s.Gallery) > 32 || len(s.PropertyFields) > 8 || len(s.UnitFields) > 3 {
		return out, catalog.ErrInvalidSelection
	}
	query := `SELECT p.id::text,p.name,p.latitude::float8,p.longitude::float8,p.street_address,p.district,p.province,p.department,COALESCE(p.reference,''),u.name,u.unit_number,u.bedroom_count FROM rental_units u JOIN properties p ON p.id=u.property_id WHERE u.id::text=$1`
	if lock {
		query += ` FOR UPDATE OF u FOR SHARE OF p`
	}
	var propertyID, pname, street, district, province, department, reference, unitName string
	var lat, lon float64
	var number int
	var bedrooms *int
	if err := tx.QueryRow(ctx, query, id).Scan(&propertyID, &pname, &lat, &lon, &street, &district, &province, &department, &reference, &unitName, &number, &bedrooms); err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			return out, catalog.ErrNotFound
		}
		return out, err
	}
	occupied, err := identity.ReadOccupancy(ctx, NewBoundUnitStore(tx), domain.UnitID(id), r.Clock)
	if err != nil {
		return out, catalog.ErrIdentityUnavailable
	}
	out.Projection.RentalStatus = "vacant"
	if occupied {
		out.Projection.RentalStatus = "rented"
	}
	seen := map[string]bool{}
	for _, field := range s.PropertyFields {
		if seen["p:"+field] {
			return out, catalog.ErrInvalidSelection
		}
		seen["p:"+field] = true
		switch field {
		case "name":
			out.Projection.Property.Name = pname
		case "street_address":
			out.Projection.Property.StreetAddress = street
		case "district":
			out.Projection.Property.District = district
		case "province":
			out.Projection.Property.Province = province
		case "department":
			out.Projection.Property.Department = department
		case "reference":
			out.Projection.Property.Reference = reference
		case "pin":
			out.Projection.Property.Pin = &catalog.Pin{Latitude: lat, Longitude: lon}
		case "facade": // facade must also be explicitly selected as a gallery asset
		default:
			return out, catalog.ErrInvalidSelection
		}
	}
	for _, field := range s.UnitFields {
		if seen["u:"+field] {
			return out, catalog.ErrInvalidSelection
		}
		seen["u:"+field] = true
		switch field {
		case "name":
			out.Projection.Unit.Name = unitName
		case "unit_number":
			out.Projection.Unit.UnitNumber = strconv.Itoa(number)
		case "bedroom_count":
			out.Projection.Unit.BedroomCount = bedrooms
		default:
			return out, catalog.ErrInvalidSelection
		}
	}
	for _, asset := range s.Gallery {
		if seen["a:"+asset] {
			return out, catalog.ErrInvalidSelection
		}
		seen["a:"+asset] = true
		var kind string
		var isFacade bool
		err = tx.QueryRow(ctx, `SELECT kind,property_id IS NOT NULL FROM catalog_media_assets WHERE id::text=$1 AND (unit_id::text=$2 OR property_id::text=$3)`, asset, id, propertyID).Scan(&kind, &isFacade)
		if err != nil || (isFacade && !seen["p:facade"]) {
			return out, catalog.ErrInvalidSelection
		}
		out.AssetIDs = append(out.AssetIDs, asset)
		out.Kinds = append(out.Kinds, kind)
		role := ""
		if isFacade {
			role = "facade"
		}
		out.Projection.Gallery = append(out.Projection.Gallery, catalog.GalleryItem{Kind: kind, URL: "/api/v1/admin/media/" + asset, Role: role})
	}
	err = tx.QueryRow(ctx, `SELECT published_revision FROM catalog_listings WHERE unit_id::text=$1`, id).Scan(&out.Revision)
	if err != nil && !errors.Is(err, pgx.ErrNoRows) {
		return out, err
	}
	// Occupancy is deliberately excluded: it changes independently of approval.
	copyProjection := out.Projection
	copyProjection.RentalStatus = ""
	material, _ := json.Marshal(struct {
		Unit       string
		Revision   int
		Selection  catalog.Selection
		Projection catalog.Listing
		Assets     []string
	}{id, out.Revision, s, copyProjection, out.AssetIDs})
	digest := sha256.Sum256(material)
	out.Token = hex.EncodeToString(digest[:])
	return out, nil
}
func (r CatalogReader) Preview(ctx context.Context, id string, s catalog.Selection) (catalog.Preview, error) {
	if r.Pool == nil || r.Clock == nil {
		return catalog.Preview{}, catalog.ErrIdentityUnavailable
	}
	tx, err := r.Pool.BeginTx(ctx, pgx.TxOptions{IsoLevel: pgx.RepeatableRead, AccessMode: pgx.ReadOnly})
	if err != nil {
		return catalog.Preview{}, catalog.ErrIdentityUnavailable
	}
	defer tx.Rollback(ctx)
	value, err := r.resolve(ctx, tx, id, s, false)
	if err != nil {
		return catalog.Preview{}, err
	}
	result := catalog.Preview{Listing: value.Projection, Token: value.Token, Blockers: []string{}}
	photo := false
	for _, kind := range value.Kinds {
		if kind == "photo" {
			photo = true
		}
	}
	if !photo {
		result.Blockers = append(result.Blockers, "photo_required")
	}
	return result, tx.Commit(ctx)
}
func randomCatalogID() (string, error) {
	var b [24]byte
	_, err := rand.Read(b[:])
	return hex.EncodeToString(b[:]), err
}
func (r CatalogReader) Publish(ctx context.Context, id string, s catalog.Selection, token string) (catalog.Listing, bool, error) {
	if r.Pool == nil || r.Clock == nil {
		return catalog.Listing{}, false, catalog.ErrIdentityUnavailable
	}
	tx, err := r.Pool.BeginTx(ctx, pgx.TxOptions{IsoLevel: pgx.RepeatableRead})
	if err != nil {
		return catalog.Listing{}, false, err
	}
	defer tx.Rollback(ctx)
	value, err := r.resolve(ctx, tx, id, s, true)
	if err != nil {
		return catalog.Listing{}, false, err
	}
	if token == "" || token != value.Token {
		return catalog.Listing{}, false, catalog.ErrStalePreview
	}
	photo := false
	for _, kind := range value.Kinds {
		if kind == "photo" {
			photo = true
		}
	}
	if !photo {
		return catalog.Listing{}, false, catalog.ErrPhotoRequired
	}
	created := value.Revision == 0
	var listingID, publicID string
	if created {
		publicID, err = randomCatalogID()
		if err != nil {
			return catalog.Listing{}, false, err
		}
		err = tx.QueryRow(ctx, `INSERT INTO catalog_listings(id,unit_id,public_id,published_revision) VALUES(gen_random_uuid(),$1,$2,1) RETURNING id::text`, id, publicID).Scan(&listingID)
	} else {
		err = tx.QueryRow(ctx, `UPDATE catalog_listings SET published_revision=published_revision+1 WHERE unit_id::text=$1 RETURNING id::text,public_id`, id).Scan(&listingID, &publicID)
	}
	if err != nil {
		return catalog.Listing{}, false, err
	}
	value.Projection.RentalStatus = ""
	value.Projection.Gallery = nil
	raw, err := json.Marshal(value.Projection)
	if err != nil {
		return catalog.Listing{}, false, err
	}
	revision := value.Revision + 1
	_, err = tx.Exec(ctx, `INSERT INTO catalog_listing_revisions(listing_id,revision,public_fields) VALUES($1,$2,$3)`, listingID, revision, raw)
	if err != nil {
		return catalog.Listing{}, false, err
	}
	for i, asset := range value.AssetIDs {
		_, err = tx.Exec(ctx, `INSERT INTO catalog_listing_media(listing_id,revision,position,asset_id) VALUES($1,$2,$3,$4)`, listingID, revision, i, asset)
		if err != nil {
			return catalog.Listing{}, false, err
		}
	}
	if err = tx.Commit(ctx); err != nil {
		return catalog.Listing{}, false, err
	}
	return catalog.Listing{PublicID: publicID, Revision: revision}, created, nil
}
