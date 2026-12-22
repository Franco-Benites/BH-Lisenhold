package application_test

import (
	"context"
	"testing"

	"github.com/Franco-Benites/BH-Lisenhold/backend/internal/identity/application"
	"github.com/Franco-Benites/BH-Lisenhold/backend/internal/identity/domain"
)

// Compile the consumer-facing contracts with the exact key types. A caller
// cannot substitute an account ID for a unit or a session ID for an attempt.
var (
	_ func(application.UnitReader, context.Context, domain.UnitID) (application.UnitSnapshot, error)                    = application.UnitReader.LoadUnit
	_ func(application.SignInVerifier, context.Context, domain.AttemptID, application.SignInForm, string) (bool, error) = application.SignInVerifier.Verify
)

func TestSignInFormsAreDistinct(t *testing.T) {
	var unset application.SignInForm
	if application.AdministratorSignIn == application.UnitSignIn ||
		application.AdministratorSignIn == unset || application.UnitSignIn == unset {
		t.Fatal("the verifier must distinguish the two forms from each other and from an unset form")
	}
}
