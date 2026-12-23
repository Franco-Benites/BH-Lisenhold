package domain

import (
	"fmt"
	"strings"
)

// UnitUsername derives an immutable username from persisted registry values.
func UnitUsername(propertyCode string, number int) (string, error) {
	if propertyCode == "" || strings.TrimSpace(propertyCode) != propertyCode || number <= 0 {
		return "", ErrInvalidUnitAccount
	}
	return fmt.Sprintf("%s-DEP%02d", propertyCode, number), nil
}
