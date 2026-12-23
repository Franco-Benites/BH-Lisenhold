package application

import (
	"time"

	"github.com/Franco-Benites/BH-Lisenhold/backend/internal/identity/domain"
)

// CheckFutureDeliveryEligibility requires a current unit session bound to the
// unit's active stay and linked device before a delivery can be queued.
func CheckFutureDeliveryEligibility(session domain.Session, account domain.UnitAccount, stay domain.Stay, link domain.DeviceLink, now time.Time) error {
	return session.CheckUnitAccess(account, stay, link, now)
}
