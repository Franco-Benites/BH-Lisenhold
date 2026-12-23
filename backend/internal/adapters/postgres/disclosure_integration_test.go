//go:build integration

package postgres

import (
	"bytes"
	"errors"
	"fmt"
	"github.com/Franco-Benites/BH-Lisenhold/backend/internal/adapters/security"
	"github.com/Franco-Benites/BH-Lisenhold/backend/internal/identity/application"
	"github.com/Franco-Benites/BH-Lisenhold/backend/internal/identity/domain"
	"testing"
	"time"
)

func TestDisclosureStoreCurrentAndStale(t *testing.T) {
	ctx, db := accessFixture(t)
	unitWrite(t, ctx, db, activateOwner+adminLogin+registerUnits+assignFirst, "")
	var actor domain.AdministratorPrincipal
	if err := db.Pool.QueryRow(ctx, `SELECT admin_id::text, session_id::text FROM sessions WHERE role='admin'`).Scan(&actor.AdministratorID, &actor.SessionID); err != nil {
		t.Fatal(err)
	}
	store := DisclosureStore{Pool: db.Pool, Clock: time.Now}
	var got string
	read := func(account domain.AccountID, encrypted application.EncryptedUnitPassword) error {
		if account != "00000000-0000-4000-8000-000000000001" {
			t.Fatal("wrong account")
		}
		got = string(encrypted)
		return nil
	}
	unit := domain.UnitID("00000000-0000-4000-8000-000000000101")
	if err := store.WithCurrentPassword(ctx, actor, unit, 1, read); err != nil || got != "sealed-A" {
		t.Fatalf("current: %v", err)
	}
	got = ""
	if err := store.WithCurrentPassword(ctx, actor, unit, 0, read); !errors.Is(err, application.ErrStaleCredential) || got != "" {
		t.Fatalf("stale: %v", err)
	}
	if err := store.WithCurrentPassword(ctx, actor, "00000000-0000-4000-8000-000000000004", 0, read); !errors.Is(err, application.ErrPasswordUnset) {
		t.Fatalf("unset: %v", err)
	}
	unitWrite(t, ctx, db, archiveFirst+replaceFirst, "")
	if err := store.WithCurrentPassword(ctx, actor, unit, 1, read); !errors.Is(err, application.ErrStaleCredential) {
		t.Fatalf("handover: %v", err)
	}
	if err := store.WithCurrentPassword(ctx, actor, unit, 2, read); err != nil || got != "sealed-B" {
		t.Fatalf("new current: %v", err)
	}
}

func TestDisclosureEncryptedBindingAndReadOnly(t *testing.T) {
	ctx, db := accessFixture(t)
	unitWrite(t, ctx, db, activateOwner+adminLogin+registerUnits, "")
	var actor domain.AdministratorPrincipal
	if err := db.Pool.QueryRow(ctx, `SELECT admin_id::text, session_id::text FROM sessions WHERE role='admin'`).Scan(&actor.AdministratorID, &actor.SessionID); err != nil {
		t.Fatal(err)
	}
	account := domain.AccountID("00000000-0000-4000-8000-000000000001")
	unit := domain.UnitID("00000000-0000-4000-8000-000000000101")
	cipher := security.NewUnitPasswordCipher("key", map[string][]byte{"key": bytes.Repeat([]byte{1}, 32)}, "unit-password")
	encrypted, err := cipher.Encrypt(ctx, account, 1, []byte("synthetic-current"))
	if err != nil {
		t.Fatal(err)
	}
	if bytes.Contains(encrypted, []byte("synthetic-current")) {
		t.Fatal("plaintext stored in ciphertext")
	}
	unitWrite(t, ctx, db, fmt.Sprintf(`UPDATE unit_accounts SET credential_version=1 WHERE account_id='%s'; INSERT INTO unit_credentials (account_id,version,password_verifier,encrypted_password,assigned_at) VALUES ('%s',1,'synthetic-verifier',decode('%x','hex'),now())`, account, account, encrypted), "")
	snapshot := func() string {
		var value string
		err := db.Pool.QueryRow(ctx, `SELECT (SELECT jsonb_agg(to_jsonb(c) ORDER BY account_id)::text FROM unit_credentials c) || coalesce((SELECT jsonb_agg(to_jsonb(s) ORDER BY stay_id)::text FROM stays s),'') || coalesce((SELECT jsonb_agg(to_jsonb(d))::text FROM device_links d),'') || coalesce((SELECT jsonb_agg(to_jsonb(e))::text FROM unit_sign_in_events e),'')`).Scan(&value)
		if err != nil {
			t.Fatal(err)
		}
		return value
	}
	before := snapshot()
	service := application.DisclosureService{Store: DisclosureStore{Pool: db.Pool, Clock: time.Now}, Cipher: cipher}
	value, err := service.Reveal(ctx, actor, unit, 1)
	if err != nil || string(value) != "synthetic-current" {
		t.Fatalf("current: %q %v", value, err)
	}
	if value, err = service.Reveal(ctx, actor, unit, 0); !errors.Is(err, application.ErrStaleCredential) || len(value) != 0 {
		t.Fatal("stale version released a value")
	}
	wrong := security.NewUnitPasswordCipher("key", map[string][]byte{"key": bytes.Repeat([]byte{2}, 32)}, "unit-password")
	service.Cipher = wrong
	if value, err = service.Reveal(ctx, actor, unit, 1); !errors.Is(err, application.ErrIdentityUnavailable) || len(value) != 0 {
		t.Fatal("wrong key released a value")
	}
	for _, tc := range []struct {
		account domain.AccountID
		version int
	}{{account, 2}, {"00000000-0000-4000-8000-000000000002", 1}} {
		if value, err = cipher.Decrypt(ctx, tc.account, tc.version, encrypted); err == nil || len(value) != 0 {
			t.Fatal("incorrect binding released a value")
		}
	}
	tampered := append(application.EncryptedUnitPassword(nil), encrypted...)
	tampered[len(tampered)-1] ^= 1
	if value, err = cipher.Decrypt(ctx, account, 1, tampered); err == nil || len(value) != 0 {
		t.Fatal("tampered ciphertext released a value")
	}
	if after := snapshot(); after != before {
		t.Fatal("disclosure changed credentials, stays, links or events")
	}
}
