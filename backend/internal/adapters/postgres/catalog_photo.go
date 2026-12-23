package postgres

import (
	"bytes"
	"context"
	"errors"
	catalog "github.com/Franco-Benites/BH-Lisenhold/backend/internal/catalog/application"
	"github.com/jackc/pgx/v5"
	"image"
	"image/jpeg"
	"image/png"
	"io"
)

const maxCatalogPhoto = 10 << 20

func sanitizeCatalogPhoto(data []byte) ([]byte, string, error) {
	if len(data) == 0 || len(data) > maxCatalogPhoto {
		return nil, "", catalog.ErrInvalidSelection
	}
	cfg, format, err := image.DecodeConfig(bytes.NewReader(data))
	if err != nil || (format != "jpeg" && format != "png") || cfg.Width <= 0 || cfg.Height <= 0 || int64(cfg.Width)*int64(cfg.Height) > 20_000_000 {
		return nil, "", catalog.ErrInvalidSelection
	}
	img, decoded, err := image.Decode(bytes.NewReader(data))
	if err != nil || decoded != format {
		return nil, "", catalog.ErrInvalidSelection
	}
	var out bytes.Buffer
	mime := "image/png"
	if format == "jpeg" {
		mime = "image/jpeg"
		err = jpeg.Encode(&out, img, &jpeg.Options{Quality: 90})
	} else {
		err = png.Encode(&out, img)
	}
	if err != nil || out.Len() > maxCatalogPhoto {
		return nil, "", catalog.ErrInvalidSelection
	}
	return out.Bytes(), mime, nil
}

// StorePhoto accepts a validated derivative only. The caller must authorize owner access.
func (r CatalogReader) StorePhoto(ctx context.Context, unitID, propertyID string, source io.Reader) (string, error) {
	if r.Pool == nil || (unitID == "") == (propertyID == "") {
		return "", catalog.ErrInvalidSelection
	}
	data, err := io.ReadAll(io.LimitReader(source, maxCatalogPhoto+1))
	if err != nil {
		return "", catalog.ErrInvalidSelection
	}
	safe, mime, err := sanitizeCatalogPhoto(data)
	if err != nil {
		return "", err
	}
	var id string
	if unitID != "" {
		err = r.Pool.QueryRow(ctx, `INSERT INTO catalog_media_assets(id,unit_id,kind,content_type,content) SELECT gen_random_uuid(),id,'photo',$2,$3 FROM rental_units WHERE id::text=$1 RETURNING id::text`, unitID, mime, safe).Scan(&id)
	} else {
		err = r.Pool.QueryRow(ctx, `INSERT INTO catalog_media_assets(id,property_id,kind,content_type,content) SELECT gen_random_uuid(),id,'photo',$2,$3 FROM properties WHERE id::text=$1 RETURNING id::text`, propertyID, mime, safe).Scan(&id)
	}
	if errors.Is(err, pgx.ErrNoRows) {
		return "", catalog.ErrNotFound
	}
	if err != nil {
		return "", err
	}
	return id, nil
}
