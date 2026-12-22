// Package domain defines the rules for sharing a water bill.
package domain

import (
	"errors"
	"fmt"
	"strings"
)

var (
	ErrNoParticipants = errors.New("select at least one unit")
	ErrInvalidUnit    = errors.New("unit ID is required")
	ErrNegativeBill   = errors.New("water bill cannot be negative")
)

type Share struct {
	UnitID      string
	AmountMinor int64
}

// RemainderError leaves the allocation unresolved until a rounding rule is defined.
type RemainderError struct {
	MinorUnits int64
}

func (e *RemainderError) Error() string {
	return fmt.Sprintf("equal split leaves %d unallocated minor units", e.MinorUnits)
}

// Split returns equal shares in order of first selection, or no shares on error.
func Split(totalMinor int64, unitIDs []string) ([]Share, error) {
	if len(unitIDs) == 0 {
		return nil, ErrNoParticipants
	}
	if totalMinor < 0 {
		return nil, ErrNegativeBill
	}

	seen := make(map[string]bool, len(unitIDs))
	shares := make([]Share, 0, len(unitIDs))
	for _, id := range unitIDs {
		if strings.TrimSpace(id) == "" {
			return nil, ErrInvalidUnit
		}
		if !seen[id] {
			seen[id] = true
			shares = append(shares, Share{UnitID: id})
		}
	}

	count := int64(len(shares))
	if remainder := totalMinor % count; remainder != 0 {
		return nil, &RemainderError{MinorUnits: remainder}
	}
	for i := range shares {
		shares[i].AmountMinor = totalMinor / count
	}
	return shares, nil
}
