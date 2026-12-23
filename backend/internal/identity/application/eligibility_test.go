package application

import (
	"encoding/json"
	"errors"
	"testing"
	"time"

	"github.com/Franco-Benites/BH-Lisenhold/backend/internal/identity/domain"
)

func TestFutureDeliveryRequiresCurrentSessionAndEligibleLink(t *testing.T) {
	issued := time.Date(2026, time.June, 10, 17, 0, 0, 0, time.UTC)
	now := issued.Add(120 * 24 * time.Hour)
	type snapshot struct {
		Session domain.Session
		Account domain.UnitAccount
		Stay    domain.Stay
		Device  domain.DeviceLink
	}
	for _, tc := range []struct {
		name   string
		change func(*snapshot)
		want   error
	}{
		{name: "current session and linked device remain eligible after 120 days"},
		{name: "linked device alone cannot receive", change: func(s *snapshot) { s.Session = domain.Session{} }, want: domain.ErrInvalidSession},
		{name: "signed-out session cannot receive", change: func(s *snapshot) { s.Session.RevokedAt = &now; s.Session.RevocationReason = "logout" }, want: domain.ErrSessionRevoked},
		{name: "stale credential cannot receive", change: func(s *snapshot) { s.Account.CredentialVersion++ }, want: domain.ErrCredentialMismatch},
		{name: "closed stay cannot receive", change: func(s *snapshot) { s.Stay.ClosedAt = &now; s.Stay.MoveOutDate = "2026-10-08" }, want: domain.ErrStayMismatch},
		{name: "unlinked device cannot receive", change: func(s *snapshot) { s.Device.UnlinkedAt = &now }, want: domain.ErrDeviceIneligible},
		{name: "device from peer account cannot receive", change: func(s *snapshot) { s.Device.AccountID = "account-102" }, want: domain.ErrDeviceIneligible},
		{name: "device from previous stay cannot receive", change: func(s *snapshot) { s.Device.StayID = "previous-stay" }, want: domain.ErrDeviceIneligible},
		{name: "different device in same stay cannot receive", change: func(s *snapshot) { s.Device.ID = "second-device" }, want: domain.ErrDeviceIneligible},
		{name: "device created after evaluation cannot receive", change: func(s *snapshot) { s.Device.LinkedAt = now.Add(time.Second) }, want: domain.ErrDeviceIneligible},
	} {
		t.Run(tc.name, func(t *testing.T) {
			account := domain.UnitAccount{ID: "account-101", UnitID: "unit-101", Username: "PROP001-DEP101", CredentialVersion: 4}
			stay := domain.Stay{ID: "stay-101", AccountID: account.ID, StartVersion: 4, OccupantName: "Synthetic Occupant", MoveInDate: "2026-06-10", StartedAt: issued}
			device := domain.DeviceLink{ID: "phone-101", AccountID: account.ID, StayID: stay.ID, LinkedAt: issued}
			session, err := domain.NewUnitSession("session-101", []byte("synthetic-token"), []byte("synthetic-csrf"), domain.UnitScope{UnitID: account.UnitID, AccountID: account.ID, StayID: stay.ID}, device.ID, account.CredentialVersion, issued)
			if err != nil {
				t.Fatal(err)
			}
			state := snapshot{Session: session, Account: account, Stay: stay, Device: device}
			if tc.change != nil {
				tc.change(&state)
			}
			before, err := json.Marshal(state)
			if err != nil {
				t.Fatal(err)
			}
			err = CheckFutureDeliveryEligibility(state.Session, state.Account, state.Stay, state.Device, now)
			if !errors.Is(err, tc.want) {
				t.Fatalf("delivery eligibility error = %v, want %v", err, tc.want)
			}
			after, err := json.Marshal(state)
			if err != nil {
				t.Fatal(err)
			}
			if string(after) != string(before) {
				t.Fatal("evaluating delivery eligibility mutated the supplied state")
			}
		})
	}
}
