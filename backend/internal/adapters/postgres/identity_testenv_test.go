package postgres

import (
	"errors"
	"slices"
	"strings"
	"testing"
)

// The callback is the runner's write boundary. These tests never dial a server.
func TestIdentityMigrationGuard(t *testing.T) {
	const testURL = "postgres://127.0.0.1/bh_lisenhold_test"
	for _, tc := range []struct{ name, url, schema string }{
		{"missing settings", "", ""},
		{"missing schema", testURL, ""},
		{"missing URL", "", "identity_test"},
		{"non-test database", "postgres://127.0.0.1/bh_lisenhold", "identity_test"},
		{"shared schema", testURL, "public"},
		{"remote host", "postgres://db.example.invalid/bh_test", "identity_test"},
		{"missing host", "postgres:///bh_test", "identity_test"},
		{"multiple hosts", "postgres://127.0.0.1,localhost/bh_test", "identity_test"},
		{"invalid port", "postgres://localhost:65536/bh_test", "identity_test"},
		{"unknown TLS mode", testURL + "?sslmode=unexpected", "identity_test"},
		{"duplicate TLS mode", testURL + "?sslmode=require&sslmode=disable", "identity_test"},
		{"database override", testURL + "?dbname=production", "identity_test"},
		{"host override", testURL + "?host=db.example.invalid", "identity_test"},
		{"search path override", testURL + "?options=-csearch_path=public", "identity_test"},
		{"malformed query", testURL + "?host=bad;sslmode=disable", "identity_test"},
		{"fragment", testURL + "#unexpected", "identity_test"},
		{"ambiguous path", testURL + "/other_test", "identity_test"},
		{"reserved schema", testURL, "pg_internal_test"},
		{"qualified schema", testURL, "public.identity_test"},
		{"truncated schema", testURL, strings.Repeat("a", 59) + "_test"},
	} {
		t.Run(tc.name, func(t *testing.T) {
			writes := 0
			err := RunIdentityMigrations(tc.url, tc.schema, false, func(string) error {
				writes++
				return nil
			})
			if !errors.Is(err, ErrUnsafeTestTarget) || writes != 0 {
				t.Fatalf("expected refusal before writes, got %v and %d writes", err, writes)
			}
		})
	}
}

func TestIdentityMigrationStopsAtFirstFailure(t *testing.T) {
	failure := errors.New("migration failed")
	var applied []string
	err := RunIdentityMigrations("postgresql://[::1]/bh_test?sslmode=disable", "identity_test", true, func(file string) error {
		applied = append(applied, file)
		if file == "002_01_owner.sql" {
			return failure
		}
		return nil
	})
	if !errors.Is(err, failure) || !slices.Equal(applied, []string{"002_00_unit_registry.sql", "002_01_owner.sql"}) {
		t.Fatalf("expected stop at owner migration, got %v, %v", applied, err)
	}
}

func TestIdentityMigrationOrder(t *testing.T) {
	for _, tc := range []struct {
		name       string
		integrated bool
		first      string
	}{
		{"identity registry key", false, "002_00_unit_registry.sql"},
		{"shared registry", true, "002_00_unit_registry.sql"},
	} {
		t.Run(tc.name, func(t *testing.T) {
			var applied []string
			err := RunIdentityMigrations("postgres://127.0.0.1/bh_lisenhold_test", "identity_test", tc.integrated, func(file string) error {
				applied = append(applied, file)
				return nil
			})
			want := []string{tc.first, "002_01_owner.sql", "002_02_unit_accounts.sql", "002_03_stays.sql", "002_04_access.sql"}
			if tc.integrated {
				want = append(want, "003_01_registry.sql")
			}
			if err != nil || !slices.Equal(applied, want) {
				t.Fatalf("applied %v, error %v; want %v", applied, err, want)
			}
		})
	}
}
