package application_test

import (
	"context"
	"errors"
	"reflect"
	"testing"

	"github.com/Franco-Benites/BH-Lisenhold/backend/internal/water/application"
	"github.com/Franco-Benites/BH-Lisenhold/backend/internal/water/domain"
)

type registry struct {
	properties map[string][]string
	err        error
}

func (r registry) UnitIDs(_ context.Context, propertyID string) ([]string, error) {
	return r.properties[propertyID], r.err
}

func TestPreviewBill(t *testing.T) {
	units := registry{properties: map[string][]string{
		"north": {"A", "B", "C", "D", "E"},
		"south": {"F"},
	}}
	req := application.Request{PropertyID: "north", Period: "2026-11", TotalMinor: 12000}
	for _, tt := range []struct {
		name     string
		selected []string
		each     int64
	}{
		{"A - four units", []string{"A", "B", "C", "D"}, 3000},
		{"B - five units", []string{"A", "B", "C", "D", "E"}, 2400},
		{"C - only B and E", []string{"B", "E"}, 6000},
	} {
		t.Run(tt.name, func(t *testing.T) {
			req.UnitIDs = tt.selected
			want := application.Preview{PropertyID: "north", Period: "2026-11", TotalMinor: 12000}
			for _, id := range tt.selected {
				want.Shares = append(want.Shares, domain.Share{UnitID: id, AmountMinor: tt.each})
			}
			got, err := application.PreviewBill(context.Background(), units, req)
			if err != nil {
				t.Fatal(err)
			}
			if !reflect.DeepEqual(got, want) {
				t.Fatalf("preview = %+v, want %+v", got, want)
			}
			var sum int64
			for _, share := range got.Shares {
				sum += share.AmountMinor
			}
			if sum != got.TotalMinor {
				t.Fatalf("assigned %d of %d", sum, got.TotalMinor)
			}
		})
	}
}

func TestPreviewBillReturnsNoPartialAllocation(t *testing.T) {
	lookupFailed := errors.New("registry unavailable")
	tests := []struct {
		name             string
		property, period string
		selected         []string
		lookupErr, want  error
	}{
		{"other property", "north", "2026-11", []string{"A", "F"}, nil, application.ErrUnitOutsideProperty},
		{"no property", "", "2026-11", []string{"A"}, nil, application.ErrMissingProperty},
		{"no period", "north", " ", []string{"A"}, nil, application.ErrMissingPeriod},
		{"lookup failed", "north", "2026-11", []string{"A"}, lookupFailed, lookupFailed},
		{"selection cleared", "north", "2026-11", nil, nil, domain.ErrNoParticipants},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			units := registry{
				properties: map[string][]string{"north": {"A", "B"}, "south": {"F"}},
				err:        tt.lookupErr,
			}
			req := application.Request{
				PropertyID: tt.property, Period: tt.period, UnitIDs: tt.selected, TotalMinor: 12000,
			}
			got, err := application.PreviewBill(context.Background(), units, req)
			if !errors.Is(err, tt.want) || !reflect.DeepEqual(got, application.Preview{}) {
				t.Fatalf("got (%+v, %v), want empty preview and %v", got, err, tt.want)
			}
		})
	}
}
