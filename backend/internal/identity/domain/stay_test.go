package domain

import "testing"

func TestHandoverDates(t *testing.T) {
	for _, tc := range []struct {
		name, date, last, want string
		bad                    bool
	}{{" Alex ", "", "", "2026-12-16", false}, {"Sam", "2026-12-11", "2026-12-12", "", true}, {"Sam", "2026-12-12", "2026-12-12", "2026-12-12", false}, {"", "2026-12-12", "", "", true}, {"  ", "", "", "", false}, {"Sam", "2026-12-17", "", "", true}, {"Sam", "2026-02-30", "", "", true}} {
		_, got, err := ArrivalProposal(tc.name, tc.date, tc.last, "2026-12-16")
		if (err != nil) != tc.bad || got != tc.want {
			t.Errorf("arrival %+v: %q %v", tc, got, err)
		}
	}
	for _, tc := range []struct {
		date string
		bad  bool
	}{{"", false}, {"2026-12-01", false}, {"2026-11-30", true}, {"2026-12-17", true}} {
		_, err := DepartureProposal(true, tc.date, "2026-12-01", "2026-12-16")
		if (err != nil) != tc.bad {
			t.Errorf("departure %q: %v", tc.date, err)
		}
	}
	if _, err := DepartureProposal(false, "", "2026-12-01", "2026-12-16"); err == nil {
		t.Error("closure requires confirmation")
	}
}

func TestArrivalProposalStory2Boundaries(t *testing.T) {
	for _, tc := range []struct {
		name, occupant, date, lastDeparture, wantName, wantDate string
		wantErr                                                 bool
	}{
		{name: "first named stay defaults to today", occupant: " Alex ", wantName: "Alex", wantDate: "2026-12-16"},
		{name: "accepts an explicit backdate", occupant: "Sam", date: "2026-12-05", wantName: "Sam", wantDate: "2026-12-05"},
		{name: "departure date is inclusive", occupant: "Sam", date: "2026-12-12", lastDeparture: "2026-12-12", wantName: "Sam", wantDate: "2026-12-12"},
		{name: "rejects arrival before last departure", occupant: "Sam", date: "2026-12-11", lastDeparture: "2026-12-12", wantErr: true},
		{name: "accepts current day", occupant: "Sam", date: "2026-12-16", wantName: "Sam", wantDate: "2026-12-16"},
		{name: "rejects future arrival", occupant: "Sam", date: "2026-12-17", wantErr: true},
		{name: "rejects invalid calendar date", occupant: "Sam", date: "2026-02-30", wantErr: true},
		{name: "blank name leaves unit vacant", occupant: "  "},
		{name: "cleared name leaves no successor after a prior stay", lastDeparture: "2026-12-12"},
		{name: "blank name cannot carry arrival date", date: "2026-12-16", wantErr: true},
		{name: "invalid prior departure", occupant: "Sam", lastDeparture: "2026-12-17", wantErr: true},
	} {
		t.Run(tc.name, func(t *testing.T) {
			gotName, gotDate, err := ArrivalProposal(tc.occupant, tc.date, tc.lastDeparture, "2026-12-16")
			if (err != nil) != tc.wantErr || gotName != tc.wantName || gotDate != tc.wantDate {
				t.Fatalf("proposal = (%q, %q, %v), want (%q, %q), error=%v", gotName, gotDate, err, tc.wantName, tc.wantDate, tc.wantErr)
			}
		})
	}
}

func TestStayProposalStory2SameDayDepartureThenArrival(t *testing.T) {
	const today = "2026-12-16"
	departure, err := DepartureProposal(true, "", "2026-12-01", today)
	if err != nil || departure != today {
		t.Fatalf("departure = (%q, %v), want (%q, nil)", departure, err, today)
	}

	name, arrival, err := ArrivalProposal("Sam", departure, departure, today)
	if err != nil || name != "Sam" || arrival != departure {
		t.Fatalf("successor = (%q, %q, %v), want (%q, %q, nil)", name, arrival, err, "Sam", departure)
	}
}

func TestDepartureProposalStory2Boundaries(t *testing.T) {
	for _, tc := range []struct {
		name, date, arrival, today, want string
		confirm                          bool
		wantError                        error
	}{
		{name: "requires explicit confirmation", date: "2026-12-16", arrival: "2026-12-01", today: "2026-12-16", wantError: ErrClosureConfirmation},
		{name: "defaults departure to today", arrival: "2026-12-01", today: "2026-12-16", confirm: true, want: "2026-12-16"},
		{name: "accepts arrival date inclusively", date: "2026-12-01", arrival: "2026-12-01", today: "2026-12-16", confirm: true, want: "2026-12-01"},
		{name: "accepts today inclusively", date: "2026-12-16", arrival: "2026-12-01", today: "2026-12-16", confirm: true, want: "2026-12-16"},
		{name: "rejects day before arrival", date: "2026-11-30", arrival: "2026-12-01", today: "2026-12-16", confirm: true, wantError: ErrInvalidStayDate},
		{name: "rejects day after today", date: "2026-12-17", arrival: "2026-12-01", today: "2026-12-16", confirm: true, wantError: ErrInvalidStayDate},
		{name: "rejects invalid date", date: "2026-02-30", arrival: "2026-12-01", today: "2026-12-16", confirm: true, wantError: ErrInvalidStayDate},
		{name: "rejects missing arrival", date: "2026-12-16", today: "2026-12-16", confirm: true, wantError: ErrInvalidStayDate},
		{name: "rejects future arrival", date: "2026-12-16", arrival: "2026-12-17", today: "2026-12-16", confirm: true, wantError: ErrInvalidStayDate},
	} {
		t.Run(tc.name, func(t *testing.T) {
			got, err := DepartureProposal(tc.confirm, tc.date, tc.arrival, tc.today)
			if err != tc.wantError || got != tc.want {
				t.Fatalf("proposal = (%q, %v), want (%q, %v)", got, err, tc.want, tc.wantError)
			}
		})
	}
}
func TestGeneratedUnitUsername(t *testing.T) {
	for _, tc := range []struct {
		name, code string
		number     int
		want       string
		wantErr    bool
	}{
		{name: "pads a single-digit unit", code: "PROP001", number: 4, want: "PROP001-DEP04"},
		{name: "preserves a three-digit unit", code: "PROP001", number: 101, want: "PROP001-DEP101"},
		{name: "rejects a missing persisted property code", number: 4, wantErr: true},
		{name: "rejects whitespace around persisted property code", code: " PROP001 ", number: 4, wantErr: true},
		{name: "rejects a non-positive unit number", code: "PROP001", number: 0, wantErr: true},
	} {
		t.Run(tc.name, func(t *testing.T) {
			got, err := UnitUsername(tc.code, tc.number)
			if (err != nil) != tc.wantErr || got != tc.want {
				t.Fatalf("username = (%q, %v), want (%q, error=%v)", got, err, tc.want, tc.wantErr)
			}
		})
	}
}
