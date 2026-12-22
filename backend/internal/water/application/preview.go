// Package application coordinates read-only water bill previews.
package application

import (
	"context"
	"errors"
	"fmt"
	"strings"

	"github.com/Franco-Benites/BH-Lisenhold/backend/internal/water/domain"
)

var (
	ErrMissingProperty     = errors.New("property ID is required")
	ErrMissingPeriod       = errors.New("billing period is required")
	ErrUnitOutsideProperty = errors.New("selected unit does not belong to this property")
)

// UnitRegistry lists the units available to select for a given property.
type UnitRegistry interface {
	UnitIDs(ctx context.Context, propertyID string) ([]string, error)
}

type Request struct {
	PropertyID string
	Period     string
	TotalMinor int64
	UnitIDs    []string
}

type Preview struct {
	PropertyID string
	Period     string
	TotalMinor int64
	Shares     []domain.Share
}

// PreviewBill calculates a full-period preview without posting charges.
func PreviewBill(ctx context.Context, registry UnitRegistry, req Request) (Preview, error) {
	if strings.TrimSpace(req.PropertyID) == "" {
		return Preview{}, ErrMissingProperty
	}
	if strings.TrimSpace(req.Period) == "" {
		return Preview{}, ErrMissingPeriod
	}

	units, err := registry.UnitIDs(ctx, req.PropertyID)
	if err != nil {
		return Preview{}, fmt.Errorf("list property units: %w", err)
	}
	available := make(map[string]bool, len(units))
	for _, id := range units {
		available[id] = true
	}
	for _, id := range req.UnitIDs {
		if !available[id] {
			return Preview{}, ErrUnitOutsideProperty
		}
	}

	shares, err := domain.Split(req.TotalMinor, req.UnitIDs)
	if err != nil {
		return Preview{}, err
	}
	return Preview{
		PropertyID: req.PropertyID,
		Period:     req.Period,
		TotalMinor: req.TotalMinor,
		Shares:     shares,
	}, nil
}
