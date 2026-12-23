package postgres

import (
	"encoding/base64"
	"encoding/json"
	"testing"
	"time"
)

func TestEventCursorBoundToUnitAndStay(t *testing.T) {
	c := eventCursor{Unit: "unit-a", Stay: "stay-a", At: time.Date(2026, 1, 1, 0, 0, 0, 0, time.UTC), ID: "00000000-0000-4000-8000-000000000001"}
	b, _ := json.Marshal(c)
	raw := base64.RawURLEncoding.EncodeToString(b)
	for _, tc := range []struct {
		unit, stay string
		valid      bool
	}{{"unit-a", "stay-a", true}, {"unit-b", "stay-a", false}, {"unit-a", "stay-b", false}, {"unit-a", "", false}} {
		_, err := decodeEventCursor(raw, tc.unit, tc.stay)
		if (err == nil) != tc.valid {
			t.Errorf("selection %q/%q: %v", tc.unit, tc.stay, err)
		}
	}
}
