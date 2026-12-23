package identity

import (
	"context"
	"encoding/json"
	"errors"
	"github.com/Franco-Benites/BH-Lisenhold/backend/internal/identity/application"
	"github.com/Franco-Benites/BH-Lisenhold/backend/internal/identity/domain"
	"testing"
)

type historyFixture struct {
	calls   int
	entries map[domain.UnitID][]domain.Stay
}

func TestReadUnitHistoryProjectsOnlyOwnerHistoryFieldsDuringVacancy(t *testing.T) {
	store := &historyFixture{entries: map[domain.UnitID][]domain.Stay{
		"unit-1": {{ID: "stay-a", AccountID: "private-account", StartVersion: 12, OccupantName: "Alex", MoveInDate: "2026-01-01", MoveOutDate: "2026-01-31"}},
	}}
	reader := NewUnitHistory(&principalSessions{admin: domain.AdministratorPrincipal{AdministratorID: "owner", SessionID: "private-session"}}, store)
	got, err := reader.ReadUnitHistory(context.Background(), "owner", "unit-1")
	if err != nil {
		t.Fatal(err)
	}
	encoded, err := json.Marshal(got)
	if err != nil {
		t.Fatal(err)
	}
	want := `[{"stay_id":"stay-a","occupant_name":"Alex","move_in_date":"2026-01-01","move_out_date":"2026-01-31"}]`
	if string(encoded) != want {
		t.Fatalf("history projection = %s, want %s", encoded, want)
	}
}

func (f *historyFixture) LoadUnitHistory(_ context.Context, unit domain.UnitID) ([]domain.Stay, error) {
	f.calls++
	return f.entries[unit], nil
}
func TestReadUnitHistoryAuthorizesBeforeLookupAndScopesUnit(t *testing.T) {
	ctx := context.Background()
	store := &historyFixture{entries: map[domain.UnitID][]domain.Stay{
		"unit-1": {{ID: "stay-a", AccountID: "account-1", StartVersion: 1, OccupantName: "Alex", MoveInDate: "2026-01-01", MoveOutDate: "2026-02-01"}, {ID: "stay-b", AccountID: "account-1", StartVersion: 3, OccupantName: "Sam", MoveInDate: "2026-03-01"}},
		"unit-2": {{ID: "stay-c", AccountID: "account-2", StartVersion: 1, OccupantName: "Other", MoveInDate: "2026-01-01"}},
	}}
	reader := NewUnitHistory(&principalSessions{admin: domain.AdministratorPrincipal{AdministratorID: "owner", SessionID: "session"}}, store)
	for _, tc := range []struct {
		token string
		want  error
	}{{"visitor", application.ErrSessionRequired}, {"unit", application.ErrForbidden}} {
		if _, err := reader.ReadUnitHistory(ctx, tc.token, "unit-1"); !errors.Is(err, tc.want) {
			t.Fatalf("%s: %v", tc.token, err)
		}
	}
	if store.calls != 0 {
		t.Fatal("denied caller reached history")
	}
	got, err := reader.ReadUnitHistory(ctx, "owner", "unit-1")
	if err != nil || len(got) != 2 || got[0].StayID != "stay-a" || got[1].StayID != "stay-b" || got[0].MoveOutDate == nil || *got[0].MoveOutDate != "2026-02-01" || got[1].MoveOutDate != nil {
		t.Fatalf("unexpected history: %#v %v", got, err)
	}
	other, err := reader.ReadUnitHistory(ctx, "owner", "unit-2")
	if err != nil || len(other) != 1 || other[0].StayID != "stay-c" {
		t.Fatalf("unexpected other history: %#v %v", other, err)
	}
}
