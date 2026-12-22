package domain

import (
	"bytes"
	"errors"
	"math"
	"testing"
	"time"
)

func TestValidateAdministratorSingleton(t *testing.T) {
	now := time.Date(2026, 12, 16, 15, 0, 0, 0, time.UTC)
	valid := AdministratorAccount{
		ID:               "admin-1",
		SingletonKey:     true,
		Email:            "owner@example.invalid",
		PasswordVerifier: "$argon2id$v=19$m=19456,t=2,p=1$salt$digest",
		ActiveGeneration: 1,
		ActivatedAt:      now.Add(-time.Hour),
	}

	got, err := ValidateAdministratorSingleton([]AdministratorAccount{valid}, now)
	if err != nil {
		t.Fatalf("expected valid singleton administrator, got error: %v", err)
	}
	if got != valid {
		t.Fatalf("got %+v, want %+v", got, valid)
	}

	second := valid
	second.ID = "admin-2"

	for _, tc := range []struct {
		name     string
		accounts []AdministratorAccount
		at       time.Time
		wantErr  error
	}{
		{name: "zero administrators", accounts: nil, at: now, wantErr: ErrSingletonViolation},
		{name: "two administrators", accounts: []AdministratorAccount{valid, second}, at: now, wantErr: ErrSingletonViolation},
		{name: "missing clock time", accounts: []AdministratorAccount{valid}, at: time.Time{}, wantErr: ErrInvalidAdministrator},
		{name: "missing admin ID", accounts: []AdministratorAccount{{SingletonKey: true, Email: valid.Email, PasswordVerifier: valid.PasswordVerifier, ActiveGeneration: 1, ActivatedAt: valid.ActivatedAt}}, at: now, wantErr: ErrInvalidAdministrator},
		{name: "disabled singleton key", accounts: []AdministratorAccount{{ID: valid.ID, SingletonKey: false, Email: valid.Email, PasswordVerifier: valid.PasswordVerifier, ActiveGeneration: 1, ActivatedAt: valid.ActivatedAt}}, at: now, wantErr: ErrSingletonViolation},
		{name: "blank email", accounts: []AdministratorAccount{{ID: valid.ID, SingletonKey: true, Email: " \t\n\u00a0 ", PasswordVerifier: valid.PasswordVerifier, ActiveGeneration: 1, ActivatedAt: valid.ActivatedAt}}, at: now, wantErr: ErrInvalidAdministrator},
		{name: "blank verifier", accounts: []AdministratorAccount{{ID: valid.ID, SingletonKey: true, Email: valid.Email, PasswordVerifier: "\u2007\u202f", ActiveGeneration: 1, ActivatedAt: valid.ActivatedAt}}, at: now, wantErr: ErrInvalidAdministrator},
		{name: "zero active generation", accounts: []AdministratorAccount{{ID: valid.ID, SingletonKey: true, Email: valid.Email, PasswordVerifier: valid.PasswordVerifier, ActiveGeneration: 0, ActivatedAt: valid.ActivatedAt}}, at: now, wantErr: ErrInvalidAdministrator},
		{name: "negative active generation", accounts: []AdministratorAccount{{ID: valid.ID, SingletonKey: true, Email: valid.Email, PasswordVerifier: valid.PasswordVerifier, ActiveGeneration: -1, ActivatedAt: valid.ActivatedAt}}, at: now, wantErr: ErrInvalidAdministrator},
		{name: "zero activated instant", accounts: []AdministratorAccount{{ID: valid.ID, SingletonKey: true, Email: valid.Email, PasswordVerifier: valid.PasswordVerifier, ActiveGeneration: 1}}, at: now, wantErr: ErrInvalidAdministrator},
		{name: "future activated instant", accounts: []AdministratorAccount{{ID: valid.ID, SingletonKey: true, Email: valid.Email, PasswordVerifier: valid.PasswordVerifier, ActiveGeneration: 1, ActivatedAt: now.Add(time.Nanosecond)}}, at: now, wantErr: ErrInvalidAdministrator},
	} {
		t.Run(tc.name, func(t *testing.T) {
			res, err := ValidateAdministratorSingleton(tc.accounts, tc.at)
			if !errors.Is(err, tc.wantErr) {
				t.Fatalf("error = %v, want %v", err, tc.wantErr)
			}
			if res != (AdministratorAccount{}) {
				t.Fatalf("expected zero account on failure, got %+v", res)
			}
		})
	}
}

func TestUnitAccountBlankUsernameUnicode(t *testing.T) {
	now := time.Date(2026, 12, 16, 15, 0, 0, 0, time.UTC)
	for _, tc := range []struct {
		name     string
		username string
	}{
		{"empty", ""},
		{"spaces", "   "},
		{"tabs", "\t\t"},
		{"newlines", "\r\n"},
		{"mixed", " \t\r\n "},
		{"nbsp and narrow spaces", "\u00a0\u2007\u202f"},
	} {
		t.Run(tc.name, func(t *testing.T) {
			acct := UnitAccount{ID: "acct-101", UnitID: "unit-101", Username: tc.username, CredentialVersion: 0}
			if err := ValidateUnitAccountState(acct, nil, nil, now); !errors.Is(err, ErrInvalidUnitAccount) {
				t.Fatalf("username %q: error = %v, want %v", tc.username, err, ErrInvalidUnitAccount)
			}
		})
	}
}

func TestUnitAccountCredentialVersionAndRetiredState(t *testing.T) {
	now := time.Date(2026, 12, 16, 15, 0, 0, 0, time.UTC)
	t1 := now.Add(-2 * time.Hour)
	t2 := now.Add(-time.Hour)
	acct0 := UnitAccount{ID: "acct-101", UnitID: "unit-101", Username: "PROP001-DEP101", CredentialVersion: 0}
	acct1 := UnitAccount{ID: "acct-101", UnitID: "unit-101", Username: "PROP001-DEP101", CredentialVersion: 1}
	acct2 := UnitAccount{ID: "acct-101", UnitID: "unit-101", Username: "PROP001-DEP101", CredentialVersion: 2}
	acct3 := UnitAccount{ID: "acct-101", UnitID: "unit-101", Username: "PROP001-DEP101", CredentialVersion: 3}
	cred1 := UnitCredential{
		AccountID: acct1.ID, Version: 1, PasswordVerifier: "verifier-1",
		EncryptedPassword: []byte("sealed-1"), AssignedAt: t1,
	}
	cred2 := UnitCredential{
		AccountID: acct2.ID, Version: 2, PasswordVerifier: "verifier-2",
		EncryptedPassword: []byte("sealed-2"), AssignedAt: t2,
	}
	cred3 := UnitCredential{
		AccountID: acct3.ID, Version: 3, PasswordVerifier: "verifier-3",
		EncryptedPassword: []byte("sealed-3"), AssignedAt: t2.Add(time.Minute),
	}
	retired1 := RetiredUnitVerifier{AccountID: acct2.ID, Version: 1, PasswordVerifier: "verifier-1"}

	if err := ValidateUnitAccountState(acct0, nil, nil, now); err != nil {
		t.Fatalf("version zero without credential should be valid: %v", err)
	}
	if err := ValidateUnitAccountState(acct1, &cred1, nil, now); err != nil {
		t.Fatalf("version one with matching credential should be valid: %v", err)
	}
	if err := ValidateUnitAccountState(acct2, &cred2, []RetiredUnitVerifier{retired1}, now); err != nil {
		t.Fatalf("version two with retired version one should be valid: %v", err)
	}

	foreignCred := cred1
	foreignCred.AccountID = "acct-102"
	wrongVerCred := cred1
	wrongVerCred.Version = 2
	blankVerCred := cred1
	blankVerCred.PasswordVerifier = "\u00a0\u202f"
	emptyCipherCred := cred1
	emptyCipherCred.EncryptedPassword = nil
	zeroTimeCred := cred1
	zeroTimeCred.AssignedAt = time.Time{}
	futureTimeCred := cred1
	futureTimeCred.AssignedAt = now.Add(time.Nanosecond)
	foreignRetired := retired1
	foreignRetired.AccountID = "acct-102"
	activeRetired := retired1
	activeRetired.Version = 2
	zeroRetired := retired1
	zeroRetired.Version = 0
	blankRetired := retired1
	blankRetired.PasswordVerifier = "\t\n\u2007"

	for _, tc := range []struct {
		name    string
		acct    UnitAccount
		current *UnitCredential
		retired []RetiredUnitVerifier
		at      time.Time
		wantErr error
	}{
		{name: "missing clock time", acct: acct0, at: time.Time{}, wantErr: ErrInvalidUnitAccount},
		{name: "missing unit ID", acct: UnitAccount{ID: "acct-101", Username: "PROP001-DEP101"}, at: now, wantErr: ErrInvalidUnitAccount},
		{name: "missing account ID", acct: UnitAccount{UnitID: "unit-101", Username: "PROP001-DEP101"}, at: now, wantErr: ErrInvalidUnitAccount},
		{name: "negative version", acct: UnitAccount{ID: "acct-101", UnitID: "unit-101", Username: "PROP001-DEP101", CredentialVersion: -1}, at: now, wantErr: ErrInvalidUnitAccount},
		{name: "version zero with credential", acct: acct0, current: &cred1, at: now, wantErr: ErrInvalidCredential},
		{name: "version zero with retired verifier", acct: acct0, retired: []RetiredUnitVerifier{retired1}, at: now, wantErr: ErrInvalidRetiredSet},
		{name: "positive version without credential", acct: acct1, current: nil, at: now, wantErr: ErrCredentialAbsent},
		{name: "foreign credential account", acct: acct1, current: &foreignCred, at: now, wantErr: ErrInvalidCredential},
		{name: "credential version mismatch", acct: acct1, current: &wrongVerCred, at: now, wantErr: ErrInvalidCredential},
		{name: "blank credential verifier", acct: acct1, current: &blankVerCred, at: now, wantErr: ErrInvalidCredential},
		{name: "empty credential ciphertext", acct: acct1, current: &emptyCipherCred, at: now, wantErr: ErrInvalidCredential},
		{name: "zero assigned timestamp", acct: acct1, current: &zeroTimeCred, at: now, wantErr: ErrInvalidCredential},
		{name: "future assigned timestamp", acct: acct1, current: &futureTimeCred, at: now, wantErr: ErrInvalidCredential},
		{name: "version one with retired verifier", acct: acct1, current: &cred1, retired: []RetiredUnitVerifier{retired1}, at: now, wantErr: ErrInvalidRetiredSet},
		{name: "version two missing retired version one", acct: acct2, current: &cred2, retired: nil, at: now, wantErr: ErrInvalidRetiredSet},
		{name: "retired verifier for foreign account", acct: acct2, current: &cred2, retired: []RetiredUnitVerifier{foreignRetired}, at: now, wantErr: ErrInvalidRetiredSet},
		{name: "active version in retired set", acct: acct2, current: &cred2, retired: []RetiredUnitVerifier{retired1, activeRetired}, at: now, wantErr: ErrInvalidRetiredSet},
		{name: "zero version in retired set", acct: acct2, current: &cred2, retired: []RetiredUnitVerifier{zeroRetired}, at: now, wantErr: ErrInvalidRetiredSet},
		{name: "duplicate retired version", acct: acct3, current: &cred3, retired: []RetiredUnitVerifier{retired1, retired1}, at: now, wantErr: ErrInvalidRetiredSet},
		{name: "blank retired verifier", acct: acct2, current: &cred2, retired: []RetiredUnitVerifier{blankRetired}, at: now, wantErr: ErrInvalidRetiredSet},
		{name: "current verifier matches retired verifier", acct: acct2, current: &cred2, retired: []RetiredUnitVerifier{{AccountID: acct2.ID, Version: 1, PasswordVerifier: cred2.PasswordVerifier}}, at: now, wantErr: ErrInvalidRetiredSet},
	} {
		t.Run(tc.name, func(t *testing.T) {
			if err := ValidateUnitAccountState(tc.acct, tc.current, tc.retired, tc.at); !errors.Is(err, tc.wantErr) {
				t.Fatalf("error = %v, want %v", err, tc.wantErr)
			}
		})
	}
}

func TestUnitAccountImmutabilityAndProvisioning(t *testing.T) {
	now := time.Date(2026, 12, 16, 15, 0, 0, 0, time.UTC)
	base := UnitAccount{ID: "acct-101", UnitID: "unit-101", Username: "PROP001-DEP101", CredentialVersion: 0}
	cred1 := UnitCredential{
		AccountID: base.ID, Version: 1, PasswordVerifier: "verifier-1",
		EncryptedPassword: []byte("sealed-1"), AssignedAt: now,
	}

	if err := ValidateInitialUnitAccount(base, nil, now); err != nil {
		t.Fatalf("initial version zero failed: %v", err)
	}
	v1 := base
	v1.CredentialVersion = 1
	if err := ValidateInitialUnitAccount(v1, &cred1, now); err != nil {
		t.Fatalf("direct initial version one failed: %v", err)
	}
	v2 := base
	v2.CredentialVersion = 2
	if err := ValidateInitialUnitAccount(v2, &cred1, now); !errors.Is(err, ErrInvalidUnitAccount) {
		t.Fatalf("expected version gap rejection, got %v", err)
	}
	if err := ValidateInitialUnitAccount(v1, nil, now); !errors.Is(err, ErrCredentialAbsent) {
		t.Fatalf("expected missing credential rejection, got %v", err)
	}

	for _, tc := range []struct {
		name string
		next UnitAccount
	}{
		{"changed account ID", UnitAccount{ID: "acct-999", UnitID: base.UnitID, Username: base.Username, CredentialVersion: 0}},
		{"changed unit ID", UnitAccount{ID: base.ID, UnitID: "unit-999", Username: base.Username, CredentialVersion: 0}},
		{"changed username", UnitAccount{ID: base.ID, UnitID: base.UnitID, Username: "PROP001-DEP999", CredentialVersion: 0}},
		{"version gap", UnitAccount{ID: base.ID, UnitID: base.UnitID, Username: base.Username, CredentialVersion: 3}},
		{"version regression", UnitAccount{ID: base.ID, UnitID: base.UnitID, Username: base.Username, CredentialVersion: 0}},
	} {
		t.Run(tc.name, func(t *testing.T) {
			current := v1
			if err := current.ValidateTransitionTo(tc.next); !errors.Is(err, ErrImmutableUnitAccount) {
				t.Fatalf("error = %v, want %v", err, ErrImmutableUnitAccount)
			}
		})
	}
	if err := v1.ValidateTransitionTo(v1); err != nil {
		t.Fatalf("unchanged transition should pass: %v", err)
	}
	if err := v1.ValidateTransitionTo(v2); err != nil {
		t.Fatalf("single-step increment should pass: %v", err)
	}
}

func TestUnitAccountAssignAndReplaceCredential(t *testing.T) {
	lima := time.FixedZone("Lima", -5*60*60)
	t1 := time.Date(2026, 12, 1, 9, 0, 0, 0, lima)
	t1UTC := time.Date(2026, 12, 1, 14, 0, 0, 0, time.UTC)
	t2 := t1UTC.Add(time.Microsecond)
	now := t2.Add(time.Hour)

	acct0 := UnitAccount{ID: "acct-101", UnitID: "unit-101", Username: "PROP001-DEP101", CredentialVersion: 0}
	firstCipher := []byte("sealed-A")
	first := UnitCredential{
		AccountID: acct0.ID, Version: 1, PasswordVerifier: "verifier-A",
		EncryptedPassword: firstCipher, AssignedAt: t1,
	}

	acct1, assigned, err := acct0.AssignFirstCredential(first, now)
	if err != nil {
		t.Fatalf("assign first credential failed: %v", err)
	}
	if acct0.CredentialVersion != 0 {
		t.Fatal("assign mutated original account")
	}
	if acct1.CredentialVersion != 1 || acct1.ID != acct0.ID || acct1.UnitID != acct0.UnitID || acct1.Username != acct0.Username {
		t.Fatalf("unexpected account after first assignment: %+v", acct1)
	}
	// Mutating caller buffer must not mutate stored credential.
	firstCipher[0] = 'X'
	if !bytes.Equal(assigned.EncryptedPassword, []byte("sealed-A")) {
		t.Fatal("assigned credential aliased caller ciphertext slice")
	}

	if _, _, err := acct1.AssignFirstCredential(first, now); !errors.Is(err, ErrCredentialExists) {
		t.Fatalf("assigning first credential twice: got %v, want %v", err, ErrCredentialExists)
	}

	badFirst := first
	badFirst.Version = 2
	if got, gotCred, err := acct0.AssignFirstCredential(badFirst, now); !errors.Is(err, ErrInvalidCredential) || got != (UnitAccount{}) || gotCred.Version != 0 {
		t.Fatalf("bad first version: acct=%+v cred=%+v err=%v", got, gotCred, err)
	}

	nextCipher := []byte("sealed-B")
	next := UnitCredential{
		AccountID: acct1.ID, Version: 2, PasswordVerifier: "verifier-B",
		EncryptedPassword: nextCipher, AssignedAt: t2,
	}
	acct2, replaced, retired, err := acct1.ReplaceCredential(assigned, next, now)
	if err != nil {
		t.Fatalf("replace credential failed: %v", err)
	}
	if acct1.CredentialVersion != 1 {
		t.Fatal("replace mutated original account")
	}
	if acct2.CredentialVersion != 2 || acct2.ID != acct1.ID || acct2.UnitID != acct1.UnitID || acct2.Username != acct1.Username {
		t.Fatalf("unexpected account after replace: %+v", acct2)
	}
	if replaced.Version != 2 || retired != (RetiredUnitVerifier{AccountID: acct1.ID, Version: 1, PasswordVerifier: "verifier-A"}) {
		t.Fatalf("unexpected replacement result: cred=%+v retired=%+v", replaced, retired)
	}
	nextCipher[0] = 'Y'
	if !bytes.Equal(replaced.EncryptedPassword, []byte("sealed-B")) {
		t.Fatal("replaced credential aliased caller ciphertext slice")
	}

	if _, _, err := (UnitAccount{}).AssignFirstCredential(first, now); !errors.Is(err, ErrInvalidUnitAccount) {
		t.Fatalf("invalid account assign error = %v, want %v", err, ErrInvalidUnitAccount)
	}
	for _, tc := range []struct {
		name    string
		acct    UnitAccount
		cur     UnitCredential
		prop    UnitCredential
		wantErr error
	}{
		{name: "invalid account", acct: UnitAccount{}, cur: assigned, prop: next, wantErr: ErrInvalidUnitAccount},
		{name: "invalid current credential", acct: acct1, cur: UnitCredential{AccountID: acct1.ID, Version: 1}, prop: next, wantErr: ErrInvalidCredential},
		{name: "invalid next credential verifier", acct: acct1, cur: assigned,
			prop: UnitCredential{AccountID: acct1.ID, Version: 2, PasswordVerifier: "   ", EncryptedPassword: []byte("sealed-B"), AssignedAt: t2}, wantErr: ErrInvalidCredential},
		{name: "unassigned account", acct: acct0, cur: assigned, prop: next, wantErr: ErrCredentialAbsent},
		{name: "same instant across timezone offset", acct: acct1, cur: assigned,
			prop: UnitCredential{AccountID: acct1.ID, Version: 2, PasswordVerifier: "verifier-B", EncryptedPassword: []byte("sealed-B"), AssignedAt: t1UTC}, wantErr: ErrIncompleteReplace},
		{name: "earlier timestamp", acct: acct1, cur: assigned,
			prop: UnitCredential{AccountID: acct1.ID, Version: 2, PasswordVerifier: "verifier-B", EncryptedPassword: []byte("sealed-B"), AssignedAt: t1UTC.Add(-time.Nanosecond)}, wantErr: ErrIncompleteReplace},
		{name: "unchanged verifier", acct: acct1, cur: assigned,
			prop: UnitCredential{AccountID: acct1.ID, Version: 2, PasswordVerifier: assigned.PasswordVerifier, EncryptedPassword: []byte("sealed-B"), AssignedAt: t2}, wantErr: ErrIncompleteReplace},
		{name: "unchanged ciphertext", acct: acct1, cur: assigned,
			prop: UnitCredential{AccountID: acct1.ID, Version: 2, PasswordVerifier: "verifier-B", EncryptedPassword: []byte("sealed-A"), AssignedAt: t2}, wantErr: ErrIncompleteReplace},
		{name: "skipped version", acct: acct1, cur: assigned,
			prop: UnitCredential{AccountID: acct1.ID, Version: 3, PasswordVerifier: "verifier-B", EncryptedPassword: []byte("sealed-B"), AssignedAt: t2}, wantErr: ErrIncompleteReplace},
		{name: "foreign next account", acct: acct1, cur: assigned,
			prop: UnitCredential{AccountID: "acct-102", Version: 2, PasswordVerifier: "verifier-B", EncryptedPassword: []byte("sealed-B"), AssignedAt: t2}, wantErr: ErrInvalidCredential},
		{name: "overflow version", acct: UnitAccount{ID: acct1.ID, UnitID: acct1.UnitID, Username: acct1.Username, CredentialVersion: math.MaxInt},
			cur:  UnitCredential{AccountID: acct1.ID, Version: math.MaxInt, PasswordVerifier: "verifier-max", EncryptedPassword: []byte("sealed-max"), AssignedAt: t1},
			prop: next, wantErr: ErrIncompleteReplace},
	} {
		t.Run(tc.name, func(t *testing.T) {
			gotAcct, gotCred, gotRetired, err := tc.acct.ReplaceCredential(tc.cur, tc.prop, now)
			if !errors.Is(err, tc.wantErr) {
				t.Fatalf("error = %v, want %v", err, tc.wantErr)
			}
			if gotAcct != (UnitAccount{}) || gotCred.Version != 0 || gotRetired != (RetiredUnitVerifier{}) {
				t.Fatalf("expected zero results on error, got acct=%+v cred=%+v retired=%+v", gotAcct, gotCred, gotRetired)
			}
		})
	}
}
