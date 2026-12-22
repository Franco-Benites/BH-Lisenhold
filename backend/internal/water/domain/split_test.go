package domain_test

import (
	"errors"
	"slices"
	"testing"

	"github.com/Franco-Benites/BH-Lisenhold/backend/internal/water/domain"
)

func TestSplit(t *testing.T) {
	tests := []struct {
		name  string
		units []string
		want  []domain.Share
	}{
		{
			name:  "A - four units",
			units: []string{"A", "B", "C", "D"},
			want: []domain.Share{
				{UnitID: "A", AmountMinor: 3000},
				{UnitID: "B", AmountMinor: 3000},
				{UnitID: "C", AmountMinor: 3000},
				{UnitID: "D", AmountMinor: 3000},
			},
		},
		{
			name:  "a repeated unit gets one share",
			units: []string{"B", "E", "B"},
			want: []domain.Share{
				{UnitID: "B", AmountMinor: 6000},
				{UnitID: "E", AmountMinor: 6000},
			},
		},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			const total int64 = 12000
			got, err := domain.Split(total, tt.units)
			if err != nil {
				t.Fatal(err)
			}
			if !slices.Equal(got, tt.want) {
				t.Fatalf("shares = %v, want %v", got, tt.want)
			}
			var sum int64
			for _, share := range got {
				sum += share.AmountMinor
			}
			if sum != total {
				t.Errorf("assigned %d of %d", sum, total)
			}
		})
	}
}

func TestSplitInvalidBill(t *testing.T) {
	tests := []struct {
		name  string
		total int64
		units []string
		want  error
	}{
		{"empty selection", 12000, nil, domain.ErrNoParticipants},
		{"missing unit ID", 12000, []string{"A", " "}, domain.ErrInvalidUnit},
		{"negative bill", -1, []string{"A"}, domain.ErrNegativeBill},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			got, err := domain.Split(tt.total, tt.units)
			if !errors.Is(err, tt.want) || len(got) != 0 {
				t.Fatalf("got (%v, %v), want no shares and %v", got, err, tt.want)
			}
		})
	}
}

func TestSplitReportsUnallocatedRemainder(t *testing.T) {
	got, err := domain.Split(10001, []string{"A", "B", "C"})
	var remainder *domain.RemainderError
	if !errors.As(err, &remainder) || remainder.MinorUnits != 2 || len(got) != 0 {
		t.Fatalf("got (%v, %v), want no shares and two unallocated minor units", got, err)
	}
}
