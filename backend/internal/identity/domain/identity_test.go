package domain

import (
	"testing"
	"time"
)

func TestOpaqueIdentityKeys(t *testing.T) {
	// Identical text is not interchangeable across identity namespaces.
	keys := []any{
		UnitID("101"), AccountID("101"), StayID("101"), SessionID("101"),
		AdministratorID("101"), DeviceLinkID("101"), AttemptID("101"),
		UnitPrincipal{}, AdministratorPrincipal{},
	}
	seen := make(map[any]bool)
	for _, key := range keys {
		if seen[key] {
			t.Fatalf("identity key %T aliases another identifier", key)
		}
		seen[key] = true
	}
}

func TestUnitIdentityState(t *testing.T) {
	// It is still December 16 in Lima. The selected dates are independent
	// of the confirmation instants, even when a handover happens in one day.
	now := time.Date(2026, 12, 17, 4, 59, 0, 0, time.UTC)
	const accountID AccountID = "account-101"
	const unitID UnitID = "unit-101"
	const username = "PROP001-DEP101"
	closedAt := now.Add(-time.Hour)
	first := Stay{
		ID: "stay-alex", AccountID: accountID, StartVersion: 1, OccupantName: "Alex",
		MoveInDate: "2026-12-01", MoveOutDate: "2026-12-16",
		StartedAt: now.AddDate(0, 0, -15), ClosedAt: &closedAt,
	}
	second := Stay{
		ID: "stay-sam", AccountID: accountID, StartVersion: 3, OccupantName: "Sam",
		MoveInDate: "2026-12-16", StartedAt: now,
	}
	earlyConfirmation, earlyMoveIn := second, second
	earlyConfirmation.StartedAt = closedAt.Add(-time.Nanosecond)
	earlyMoveIn.MoveInDate = "2026-12-15"
	consecutive, afterVacancyChange := second, second
	consecutive.StartVersion = 2
	afterVacancyChange.StartVersion = 4
	consecutiveClosed := consecutive
	consecutiveClosed.ClosedAt = &now
	consecutiveClosed.MoveOutDate = second.MoveInDate
	linked := DeviceLink{ID: "sam-phone", AccountID: accountID, StayID: second.ID, LinkedAt: now}
	foreign := DeviceLink{ID: "other-phone", AccountID: "account-102", StayID: second.ID, LinkedAt: now}
	previous := DeviceLink{ID: "alex-phone", AccountID: accountID, StayID: first.ID, LinkedAt: first.StartedAt}
	undated, earlyLink, futureLink := linked, linked, linked
	undated.LinkedAt = time.Time{}
	earlyLink.LinkedAt = second.StartedAt.Add(-time.Nanosecond)
	futureLink.LinkedAt = now.Add(time.Nanosecond)
	unlinkedAt := func(link DeviceLink, at time.Time) DeviceLink {
		link.UnlinkedAt = &at
		return link
	}
	// The same instant can be represented with different UTC offsets.
	archived := unlinkedAt(previous, closedAt.In(time.FixedZone("Lima", -5*60*60)))
	undatedArchive := archived
	undatedArchive.LinkedAt = time.Time{}
	reversed := unlinkedAt(previous, first.StartedAt.Add(time.Minute))
	reversed.LinkedAt = reversed.UnlinkedAt.Add(time.Nanosecond)
	archivedWithSameID := archived
	archivedWithSameID.ID = linked.ID
	tablet := linked
	tablet.ID = "sam-tablet"
	missingActiveID, missingArchivedID := linked, archived
	missingActiveID.ID, missingArchivedID.ID = "", ""
	alreadyUnlinked := unlinkedAt(previous, closedAt.Add(-time.Nanosecond))
	alreadyUnlinked.LinkedAt = first.StartedAt.Add(time.Hour)
	unlinkedLate := unlinkedAt(previous, closedAt.Add(time.Nanosecond))
	reopened := second
	reopened.ID = first.ID
	foreignStay := second
	foreignStay.AccountID = "account-102"
	partial := first
	partial.ClosedAt = nil
	future := second
	future.StartedAt = now.Add(time.Minute)
	another := second
	another.ID = "another"
	tests := []struct {
		name           string
		version        int
		stays          []Stay
		links          []DeviceLink
		wantCredential bool
		wantActive     StayID
		wantErr        bool
	}{
		{name: "registered without a credential remains vacant"},
		{name: "closure leaves a credential but no active stay", version: 2,
			stays: []Stay{first}, wantCredential: true},
		{name: "same-day successor has a distinct stay and link", version: 3,
			stays: []Stay{first, second}, links: []DeviceLink{linked}, wantCredential: true, wantActive: second.ID},
		{name: "successor confirmed before previous closure", version: 3,
			stays: []Stay{first, earlyConfirmation}, wantErr: true},
		{name: "successor moves in before previous move-out date", version: 3,
			stays: []Stay{first, earlyMoveIn}, wantErr: true},
		{name: "successor cannot use the closure credential version", version: 2,
			stays: []Stay{first, consecutive}, wantErr: true},
		{name: "consecutive start versions in reversed closed history", version: 3,
			stays: []Stay{consecutiveClosed, first}, wantErr: true},
		{name: "additional password change during vacancy", version: 4,
			stays: []Stay{afterVacancyChange, first}, wantCredential: true, wantActive: second.ID},
		{name: "active link without a link instant", version: 3,
			stays: []Stay{second}, links: []DeviceLink{undated}, wantErr: true},
		{name: "archived link without a link instant", version: 2,
			stays: []Stay{first}, links: []DeviceLink{undatedArchive}, wantErr: true},
		{name: "device linked before the stay", version: 3,
			stays: []Stay{second}, links: []DeviceLink{earlyLink}, wantErr: true},
		{name: "device linked after the snapshot", version: 3,
			stays: []Stay{second}, links: []DeviceLink{futureLink}, wantErr: true},
		{name: "unlink precedes link within the same stay", version: 2,
			stays: []Stay{first}, links: []DeviceLink{reversed}, wantErr: true},
		{name: "active link without an ID", version: 3,
			stays: []Stay{first, second}, links: []DeviceLink{missingActiveID}, wantErr: true},
		{name: "archived link without an ID", version: 2,
			stays: []Stay{first}, links: []DeviceLink{missingArchivedID}, wantErr: true},
		{name: "unlinked device without an ID during an open stay", version: 3,
			stays: []Stay{second}, links: []DeviceLink{unlinkedAt(missingActiveID, now)}, wantErr: true},
		{name: "a link cannot use another account's stay", version: 3,
			stays: []Stay{first, second}, links: []DeviceLink{foreign}, wantErr: true},
		{name: "device unlinked before closure stays unlinked", version: 2,
			stays: []Stay{first}, links: []DeviceLink{alreadyUnlinked}, wantCredential: true},
		{name: "device unlinked exactly at closure", version: 2,
			stays: []Stay{first}, links: []DeviceLink{archived}, wantCredential: true},
		{name: "device unlinked after closure but before the snapshot", version: 2,
			stays: []Stay{first}, links: []DeviceLink{unlinkedLate}, wantErr: true},
		{name: "device unlinked before the stay started", version: 2,
			stays: []Stay{first}, links: []DeviceLink{unlinkedAt(previous, first.StartedAt.Add(-time.Nanosecond))}, wantErr: true},
		{name: "device unlinked at the start of a closed stay", version: 2,
			stays: []Stay{first}, links: []DeviceLink{unlinkedAt(previous, first.StartedAt)}, wantCredential: true},
		{name: "device unlinked before the open stay started", version: 3,
			stays: []Stay{second}, links: []DeviceLink{unlinkedAt(linked, second.StartedAt.Add(-time.Nanosecond))}, wantErr: true},
		{name: "unlinking does not close an open stay", version: 3,
			stays: []Stay{second}, links: []DeviceLink{unlinkedAt(linked, now)}, wantCredential: true, wantActive: second.ID},
		{name: "unlinking after the snapshot", version: 3,
			stays: []Stay{second}, links: []DeviceLink{unlinkedAt(linked, now.Add(time.Nanosecond))}, wantErr: true},
		{name: "history order cannot change the current stay", version: 3,
			stays: []Stay{second, first}, links: []DeviceLink{archived, linked}, wantCredential: true, wantActive: second.ID},
		{name: "distinct link IDs on the same stay", version: 3,
			stays: []Stay{first, second}, links: []DeviceLink{archived, linked, tablet}, wantCredential: true, wantActive: second.ID},
		{name: "duplicate link ID active and unlinked on the same stay", version: 3,
			stays: []Stay{second}, links: []DeviceLink{linked, unlinkedAt(linked, now)}, wantErr: true},
		{name: "duplicate link ID unlinked then active on the same stay", version: 3,
			stays: []Stay{second}, links: []DeviceLink{unlinkedAt(linked, now), linked}, wantErr: true},
		{name: "duplicate link ID across successive stays", version: 3,
			stays: []Stay{first, second}, links: []DeviceLink{archivedWithSameID, tablet, linked}, wantErr: true},
		{name: "duplicate link ID across stays in reverse order", version: 3,
			stays: []Stay{first, second}, links: []DeviceLink{linked, tablet, archivedWithSameID}, wantErr: true},
		{name: "duplicate link ID on identical active rows", version: 3,
			stays: []Stay{second}, links: []DeviceLink{linked, linked}, wantErr: true},
		{name: "duplicate link ID during vacancy", version: 2,
			stays: []Stay{first}, links: []DeviceLink{archived, archived}, wantErr: true},
		{name: "closed stay ID cannot be reused", version: 3, stays: []Stay{first, reopened}, wantErr: true},
		{name: "two open stays", version: 3, stays: []Stay{second, another}, wantErr: true},
		{name: "a previous link cannot follow a new occupant", version: 3,
			stays: []Stay{first, second}, links: []DeviceLink{previous}, wantErr: true},
		{name: "unknown link target", version: 3, stays: []Stay{second}, links: []DeviceLink{archived}, wantErr: true},
		{name: "another account's stay", version: 3, stays: []Stay{foreignStay}, wantErr: true},
		{name: "incomplete closure", version: 3, stays: []Stay{partial}, wantErr: true},
		{name: "unconfirmed future stay", version: 3, stays: []Stay{future}, wantErr: true},
		{name: "stay without a credential", stays: []Stay{second}, wantErr: true},
		{name: "stale open stay version", version: 4, stays: []Stay{second}, wantErr: true},
	}
	for _, tc := range tests {
		t.Run(tc.name, func(t *testing.T) {
			account := UnitAccount{ID: accountID, UnitID: unitID, Username: username, CredentialVersion: tc.version}
			calls := 0
			got, err := ResolveUnitState(account, tc.stays, tc.links, func() time.Time {
				calls++
				return now
			})
			if calls != 1 {
				t.Fatalf("expected one reference instant per snapshot, got %d clock reads", calls)
			}
			if tc.wantErr {
				if err != ErrInvalidIdentity || got != (UnitState{}) {
					t.Fatal("expected ErrInvalidIdentity and no partial state")
				}
				return
			}
			if err != nil {
				t.Fatal(err)
			}
			if got.UnitID != unitID || got.AccountID != accountID || got.Username != username {
				t.Fatal("unit or account identity changed")
			}
			if got.HasCredential != tc.wantCredential || got.ActiveStayID != tc.wantActive {
				t.Errorf("credential present = %t, active stay = %q; want %t, %q",
					got.HasCredential, got.ActiveStayID, tc.wantCredential, tc.wantActive)
			}
		})
	}
}

func TestInvalidIdentitySnapshot(t *testing.T) {
	now := time.Date(2026, 12, 16, 14, 0, 0, 0, time.UTC)
	clock := func() time.Time { return now }
	account := UnitAccount{ID: "account-101", UnitID: "unit-101", Username: "PROP001-DEP101", CredentialVersion: 2}
	closed := Stay{
		ID: "alex", AccountID: account.ID, StartVersion: 1, OccupantName: "Alex",
		StartedAt: now.Add(-time.Hour), ClosedAt: &now, MoveInDate: "2026-12-01", MoveOutDate: "2026-12-16",
	}
	for _, tc := range []struct {
		name   string
		change func(*UnitAccount, *Stay)
	}{
		{"missing unit", func(a *UnitAccount, _ *Stay) { a.UnitID = "" }},
		{"missing account", func(a *UnitAccount, s *Stay) { a.ID, s.AccountID = "", "" }},
		{"empty username", func(a *UnitAccount, _ *Stay) { a.Username = " " }},
		{"negative version", func(a *UnitAccount, _ *Stay) { a.CredentialVersion = -1 }},
		{"missing stay ID", func(_ *UnitAccount, s *Stay) { s.ID = "" }},
		{"invalid start version", func(_ *UnitAccount, s *Stay) { s.StartVersion = 0 }},
		{"missing occupant", func(_ *UnitAccount, s *Stay) { s.OccupantName = " " }},
		{"invalid date", func(_ *UnitAccount, s *Stay) { s.MoveInDate = "2026-02-29" }},
		{"missing departure", func(_ *UnitAccount, s *Stay) { s.MoveOutDate = "" }},
		{"departure before arrival", func(_ *UnitAccount, s *Stay) { s.MoveOutDate = "2026-11-30" }},
		{"invalid closure instant", func(_ *UnitAccount, s *Stay) { s.ClosedAt = new(time.Time) }},
		{"closure without credential rotation", func(a *UnitAccount, _ *Stay) { a.CredentialVersion = 1 }},
	} {
		t.Run(tc.name, func(t *testing.T) {
			a, s := account, closed
			tc.change(&a, &s)
			if got, err := ResolveUnitState(a, []Stay{s}, nil, clock); err == nil || got != (UnitState{}) {
				t.Fatal("inconsistent snapshot produced a usable identity")
			}
		})
	}
	if got, err := ResolveUnitState(account, nil, nil, nil); err == nil || got != (UnitState{}) {
		t.Fatal("missing clock must fail without a partial result")
	}
}

func TestUnitSignInScope(t *testing.T) {
	now := time.Date(2026, 12, 16, 13, 0, 0, 0, time.UTC)
	account := UnitAccount{ID: "account-101", UnitID: "unit-101", Username: "PROP001-DEP101", CredentialVersion: 3}
	stay := Stay{
		ID: "sam", AccountID: account.ID, StartVersion: 3, OccupantName: "Sam",
		MoveInDate: "2026-12-16", StartedAt: now,
	}
	link := DeviceLink{ID: "phone", AccountID: account.ID, StayID: stay.ID, LinkedAt: now}
	state, err := ResolveUnitState(account, []Stay{stay}, []DeviceLink{link}, func() time.Time { return now })
	if err != nil {
		t.Fatal(err)
	}
	scope := UnitScope{UnitID: account.UnitID, AccountID: account.ID, StayID: stay.ID}
	if state.Scope() != scope {
		t.Fatal("the event must keep the unit, account and stay at decision time")
	}
	session := UnitPrincipal{
		SessionID: "session", Scope: scope, DeviceLinkID: link.ID, CredentialVersion: account.CredentialVersion,
	}
	if err := state.CheckSignInScope(link, session, scope); err != nil {
		t.Fatalf("matching references rejected: %v", err)
	}
	inconsistent := state
	inconsistent.HasCredential = false
	if inconsistent.CheckSignInScope(link, session, scope) == nil {
		t.Fatal("a matching version alone cannot replace an absent credential")
	}
	for _, tc := range []struct {
		name   string
		change func(*DeviceLink, *UnitPrincipal, *UnitScope)
	}{
		{"old device", func(l *DeviceLink, _ *UnitPrincipal, _ *UnitScope) { l.StayID = "alex" }},
		{"foreign device", func(l *DeviceLink, _ *UnitPrincipal, _ *UnitScope) { l.AccountID = "account-102" }},
		{"unlinked device", func(l *DeviceLink, _ *UnitPrincipal, _ *UnitScope) { l.UnlinkedAt = &now }},
		{"another device", func(_ *DeviceLink, p *UnitPrincipal, _ *UnitScope) { p.DeviceLinkID = "tablet" }},
		{"absent device", func(l *DeviceLink, p *UnitPrincipal, _ *UnitScope) { l.ID, p.DeviceLinkID = "", "" }},
		{"missing session", func(_ *DeviceLink, p *UnitPrincipal, _ *UnitScope) { p.SessionID = "" }},
		{"another unit", func(_ *DeviceLink, p *UnitPrincipal, _ *UnitScope) { p.Scope.UnitID = "unit-102" }},
		{"stale credential", func(_ *DeviceLink, p *UnitPrincipal, _ *UnitScope) { p.CredentialVersion-- }},
		{"previous session", func(_ *DeviceLink, p *UnitPrincipal, _ *UnitScope) { p.Scope.StayID = "alex" }},
		{"event for previous stay", func(_ *DeviceLink, _ *UnitPrincipal, e *UnitScope) { e.StayID = "alex" }},
		{"event without a stay", func(_ *DeviceLink, _ *UnitPrincipal, e *UnitScope) { e.StayID = "" }},
		{"event for another unit", func(_ *DeviceLink, _ *UnitPrincipal, e *UnitScope) { e.UnitID = "unit-102" }},
		{"event for another account", func(_ *DeviceLink, _ *UnitPrincipal, e *UnitScope) { e.AccountID = "account-102" }},
		{"three matching stale references", func(l *DeviceLink, p *UnitPrincipal, e *UnitScope) {
			l.StayID, p.Scope.StayID, e.StayID = "alex", "alex", "alex"
		}},
	} {
		t.Run(tc.name, func(t *testing.T) {
			device, principal, event := link, session, scope
			tc.change(&device, &principal, &event)
			if state.CheckSignInScope(device, principal, event) != ErrInvalidIdentity {
				t.Fatal("inconsistent sign-in scope accepted")
			}
		})
	}
}

func TestVacancyHasEventScopeButNoUnitPrincipal(t *testing.T) {
	now := time.Date(2026, 12, 16, 12, 0, 0, 0, time.UTC)
	account := UnitAccount{ID: "account-101", UnitID: "unit-101", Username: "PROP001-DEP101", CredentialVersion: 2}
	state, err := ResolveUnitState(account, nil, nil, func() time.Time { return now })
	if err != nil {
		t.Fatal(err)
	}
	scope := state.Scope()
	if scope != (UnitScope{UnitID: account.UnitID, AccountID: account.ID}) {
		t.Fatal("vacancy must retain the account and omit the stay")
	}
	link := DeviceLink{ID: "phone", AccountID: account.ID, LinkedAt: now}
	principal := UnitPrincipal{SessionID: "session", DeviceLinkID: link.ID, CredentialVersion: 2, Scope: scope}
	if state.CheckSignInScope(link, principal, scope) == nil {
		t.Fatal("matching empty stay IDs cannot establish a sign-in scope")
	}
}
