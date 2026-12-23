package application

import (
	"context"
	"errors"
)

var (
	ErrNotFound            = errors.New("listing not found")
	ErrIdentityUnavailable = errors.New("identity unavailable")
)

type Pin struct {
	Latitude  float64 `json:"latitude"`
	Longitude float64 `json:"longitude"`
}
type Property struct {
	Name          string `json:"name,omitempty"`
	StreetAddress string `json:"street_address,omitempty"`
	District      string `json:"district,omitempty"`
	Province      string `json:"province,omitempty"`
	Department    string `json:"department,omitempty"`
	Reference     string `json:"reference,omitempty"`
	Pin           *Pin   `json:"pin,omitempty"`
}
type Unit struct {
	Name         string `json:"name,omitempty"`
	UnitNumber   string `json:"unit_number,omitempty"`
	BedroomCount *int   `json:"bedroom_count,omitempty"`
}
type GalleryItem struct {
	Kind string `json:"kind"`
	URL  string `json:"url"`
	Role string `json:"role,omitempty"`
}
type Listing struct {
	PublicID     string        `json:"public_id"`
	Revision     int           `json:"revision"`
	Property     Property      `json:"property"`
	Unit         Unit          `json:"unit"`
	RentalStatus string        `json:"rental_status"`
	Tags         []string      `json:"tags,omitempty"`
	Gallery      []GalleryItem `json:"gallery"`
}
type PublishedReader interface {
	ReadPublished(context.Context, string) (Listing, error)
}

func ReadPublished(ctx context.Context, reader PublishedReader, publicID string) (Listing, error) {
	if reader == nil || publicID == "" {
		return Listing{}, ErrNotFound
	}
	listing, err := reader.ReadPublished(ctx, publicID)
	if errors.Is(err, ErrNotFound) {
		return Listing{}, ErrNotFound
	}
	if err != nil || (listing.RentalStatus != "vacant" && listing.RentalStatus != "rented") {
		return Listing{}, ErrIdentityUnavailable
	}
	return listing, nil
}
