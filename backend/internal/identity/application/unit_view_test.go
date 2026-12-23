package application

import (
	"github.com/Franco-Benites/BH-Lisenhold/backend/internal/identity/domain"
	"testing"
)

func TestCurrentUnitViewRejectsOtherRoles(t *testing.T) {
	for _, role := range []domain.Role{domain.RoleAdministrator, ""} {
		_, err := CurrentUnitView(CurrentSession{Role: role, Unit: UnitIdentityView{Username: "secret", Greeting: "Previous"}})
		if err == nil {
			t.Fatal("non-unit received private view")
		}
	}
	got, err := CurrentUnitView(CurrentSession{Role: domain.RoleUnit, Unit: UnitIdentityView{Username: "PROP001-DEP101", Greeting: "Sam"}})
	if err != nil || got.Username != "PROP001-DEP101" || got.Greeting != "Sam" {
		t.Fatalf("incorrect current view: %#v %v", got, err)
	}
}

func TestCurrentUnitViewAllowsBlankIncomingGreeting(t *testing.T) {
	got, err := CurrentUnitView(CurrentSession{Role: domain.RoleUnit, Unit: UnitIdentityView{Username: "PROP001-DEP101"}})
	if err != nil || got.Username != "PROP001-DEP101" || got.Greeting != "" {
		t.Fatalf("blank incoming greeting: %#v %v", got, err)
	}
}
