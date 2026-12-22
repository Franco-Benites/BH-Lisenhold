// Package domain defines identity references independently of storage and transport.
package domain

import (
	"cmp"
	"errors"
	"slices"
	"strings"
	"time"
)

// IDs are opaque. A username, a unit number and a session token are not IDs.
type (
	UnitID          string
	AccountID       string
	StayID          string
	SessionID       string
	AdministratorID string
	DeviceLinkID    string
	AttemptID       string
)

// Principals identify the subject of an already verified session. They carry
// no proof, credential or authority to select a different unit.
type AdministratorPrincipal struct {
	AdministratorID AdministratorID
	SessionID       SessionID
}

type UnitPrincipal struct {
	Scope             UnitScope
	SessionID         SessionID
	DeviceLinkID      DeviceLinkID
	CredentialVersion int
}

// UnitScope binds references at decision time. Only a vacant account's
// event may omit the stay. A unit principal always requires an open stay.
type UnitScope struct {
	UnitID    UnitID
	AccountID AccountID
	StayID    StayID
}

type UnitAccount struct {
	ID                AccountID
	UnitID            UnitID
	Username          string
	CredentialVersion int
}

// Calendar dates are independent of the instants the owner confirmed them.
type Stay struct {
	ID           StayID
	AccountID    AccountID
	StartVersion int
	OccupantName string
	MoveInDate   string
	MoveOutDate  string
	StartedAt    time.Time
	ClosedAt     *time.Time
}

// The stable account determines the unit of a stored link.
type DeviceLink struct {
	ID         DeviceLinkID
	AccountID  AccountID
	StayID     StayID
	LinkedAt   time.Time
	UnlinkedAt *time.Time
}

type UnitState struct {
	UnitID            UnitID
	AccountID         AccountID
	Username          string
	CredentialVersion int
	HasCredential     bool
	ActiveStayID      StayID
}

var ErrInvalidIdentity = errors.New("inconsistent unit identity")

// ResolveUnitState projects one consistent account snapshot. A failed lookup
// or a broken relationship must never be interpreted as a vacant unit.
func ResolveUnitState(account UnitAccount, stays []Stay, links []DeviceLink, clock func() time.Time) (UnitState, error) {
	if clock == nil || account.ID == "" || account.UnitID == "" ||
		strings.TrimSpace(account.Username) == "" || account.CredentialVersion < 0 {
		return UnitState{}, ErrInvalidIdentity
	}
	now := clock()
	ordered := slices.Clone(stays)
	slices.SortFunc(ordered, func(a, b Stay) int { return cmp.Compare(a.StartVersion, b.StartVersion) })
	byID := make(map[StayID]Stay, len(stays))
	var active StayID
	for i, stay := range ordered {
		if _, exists := byID[stay.ID]; exists || !stay.validFor(account, now) {
			return UnitState{}, ErrInvalidIdentity
		}
		if i > 0 && !stay.follows(ordered[i-1]) {
			return UnitState{}, ErrInvalidIdentity
		}
		byID[stay.ID] = stay
		if stay.ClosedAt == nil {
			active = stay.ID
		}
	}
	seenLinkIDs := make(map[DeviceLinkID]struct{}, len(links))
	for _, link := range links {
		if _, duplicate := seenLinkIDs[link.ID]; duplicate {
			return UnitState{}, ErrInvalidIdentity
		}
		stay, exists := byID[link.StayID]
		if !exists || link.AccountID != account.ID || !link.validFor(stay, now) {
			return UnitState{}, ErrInvalidIdentity
		}
		seenLinkIDs[link.ID] = struct{}{}
	}
	return UnitState{
		UnitID: account.UnitID, AccountID: account.ID, Username: account.Username,
		CredentialVersion: account.CredentialVersion, HasCredential: account.CredentialVersion > 0,
		ActiveStayID: active,
	}, nil
}

func (s Stay) validFor(account UnitAccount, now time.Time) bool {
	if s.ID == "" || s.AccountID != account.ID || s.StartVersion <= 0 ||
		s.StartedAt.IsZero() || s.StartedAt.After(now) ||
		s.OccupantName == "" || strings.TrimSpace(s.OccupantName) != s.OccupantName {
		return false
	}
	if _, err := time.Parse(time.DateOnly, s.MoveInDate); err != nil {
		return false
	}
	if s.ClosedAt == nil {
		return s.MoveOutDate == "" && s.StartVersion == account.CredentialVersion
	}
	_, err := time.Parse(time.DateOnly, s.MoveOutDate)
	return err == nil && s.MoveOutDate >= s.MoveInDate &&
		!s.ClosedAt.Before(s.StartedAt) && !s.ClosedAt.After(now) &&
		s.StartVersion < account.CredentialVersion
}

func (s Stay) follows(previous Stay) bool {
	// Closing the previous stay and starting the next each advance the credential version.
	return previous.ClosedAt != nil && s.StartVersion-previous.StartVersion >= 2 &&
		!s.StartedAt.Before(*previous.ClosedAt) && s.MoveInDate >= previous.MoveOutDate
}

func (l DeviceLink) validFor(stay Stay, now time.Time) bool {
	if l.ID == "" || l.LinkedAt.IsZero() || l.LinkedAt.Before(stay.StartedAt) || l.LinkedAt.After(now) {
		return false
	}
	if l.UnlinkedAt == nil {
		return stay.ClosedAt == nil
	}
	if stay.ClosedAt != nil && l.UnlinkedAt.After(*stay.ClosedAt) {
		return false
	}
	return !l.UnlinkedAt.Before(l.LinkedAt) && !l.UnlinkedAt.After(now)
}

func (s UnitState) Scope() UnitScope {
	return UnitScope{UnitID: s.UnitID, AccountID: s.AccountID, StayID: s.ActiveStayID}
}

// CheckSignInScope checks reference agreement for one successful sign-in.
// Session proof, revocation and device eligibility are separate checks.
func (s UnitState) CheckSignInScope(link DeviceLink, session UnitPrincipal, event UnitScope) error {
	if s.UnitID == "" || s.AccountID == "" || s.ActiveStayID == "" || !s.HasCredential || s.CredentialVersion <= 0 {
		return ErrInvalidIdentity
	}
	if link.ID == "" || link.UnlinkedAt != nil || link.AccountID != s.AccountID || link.StayID != s.ActiveStayID {
		return ErrInvalidIdentity
	}
	if session.SessionID == "" || session.DeviceLinkID != link.ID || session.CredentialVersion != s.CredentialVersion {
		return ErrInvalidIdentity
	}
	if session.Scope != s.Scope() || event != s.Scope() {
		return ErrInvalidIdentity
	}
	return nil
}
