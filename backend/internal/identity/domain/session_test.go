package domain

import (
	"bytes"
	"errors"
	"testing"
	"time"
)

func TestSignInAttemptTransitionsAndPrivileges(t *testing.T) {
	t0 := time.Date(2026, 12, 16, 9, 0, 0, 0, time.UTC)
	expires := t0.Add(AttemptWindow)
	binding := []byte("pre-auth-binding")
	digest := []byte("widget-token-digest")

	// Pending and invalid creations.
	if _, _, err := func() (SignInAttempt, bool, error) {
		a, err := NewSignInAttempt("att-bad", binding, Role("visitor"), t0, expires)
		return a, a.HasPrivileges(), err
	}(); !errors.Is(err, ErrInvalidAttempt) {
		t.Fatalf("invalid role error = %v, want %v", err, ErrInvalidAttempt)
	}
	for _, tc := range []struct {
		name      string
		id        AttemptID
		binding   []byte
		createdAt time.Time
		expiresAt time.Time
	}{
		{"missing ID", "", binding, t0, expires},
		{"empty binding", "att-1", nil, t0, expires},
		{"zero createdAt", "att-1", binding, time.Time{}, expires},
		{"zero expiresAt", "att-1", binding, t0, time.Time{}},
		{"expiresAt equals createdAt", "att-1", binding, t0, t0},
		{"expiresAt exceeds window", "att-1", binding, t0, t0.Add(AttemptWindow + time.Second)},
	} {
		t.Run("create/"+tc.name, func(t *testing.T) {
			got, err := NewSignInAttempt(tc.id, tc.binding, RoleUnit, tc.createdAt, tc.expiresAt)
			if !errors.Is(err, ErrInvalidAttempt) || got.ID != "" {
				t.Fatalf("got=%+v err=%v, want zero and %v", got, err, ErrInvalidAttempt)
			}
		})
	}

	// Owner flow: pending -> reserve token -> verified -> challenge -> success.
	adminAtt, err := NewSignInAttempt("att-admin", binding, RoleAdministrator, t0, expires)
	if err != nil {
		t.Fatal(err)
	}
	binding[0] = 'X'
	if !bytes.Equal(adminAtt.PreAuthenticationBinding, []byte("pre-auth-binding")) {
		t.Fatal("attempt aliased caller binding slice")
	}
	if adminAtt.ExpectedWidgetAction != "admin_sign_in" || adminAtt.State != AttemptPending || adminAtt.HasPrivileges() {
		t.Fatalf("unexpected initial admin attempt: %+v", adminAtt)
	}
	// Cannot verify without widget token reservation (FR-017).
	if _, err := adminAtt.Verify(t0); !errors.Is(err, ErrAttemptTransition) {
		t.Fatalf("verify without reservation error = %v, want %v", err, ErrAttemptTransition)
	}

	resUntil := t0.Add(AttemptWindow)
	reserved, err := adminAtt.ReserveToken(digest, resUntil)
	if err != nil {
		t.Fatal(err)
	}
	digest[0] = 'Y'
	if !bytes.Equal(reserved.TokenDigest, []byte("widget-token-digest")) {
		t.Fatal("attempt aliased token digest slice")
	}
	// Cannot overwrite an active reservation.
	if _, err := reserved.ReserveToken([]byte("other-digest"), resUntil.Add(time.Minute)); !errors.Is(err, ErrAttemptTransition) {
		t.Fatalf("duplicate reserve error = %v, want %v", err, ErrAttemptTransition)
	}
	// Cannot complete directly from pending.
	if _, err := reserved.CompleteSuccess(t0); !errors.Is(err, ErrAttemptTransition) {
		t.Fatalf("complete from pending error = %v, want %v", err, ErrAttemptTransition)
	}

	tVerify := t0.Add(10 * time.Second)
	verified, err := reserved.Verify(tVerify)
	if err != nil {
		t.Fatal(err)
	}
	if verified.State != AttemptVerified || verified.HasPrivileges() {
		t.Fatalf("unexpected verified state: %+v", verified)
	}
	// Owner cannot skip second factor (verified -> success rejected).
	if _, err := verified.CompleteSuccess(t0.Add(20 * time.Second)); !errors.Is(err, ErrAttemptTransition) {
		t.Fatalf("owner skipped challenge: %v", err)
	}

	// Challenge transition preserves original widget reservation deadline and anchors to tVerify + 5m.
	tChal := t0.Add(30 * time.Second)
	chalExpires := tVerify.Add(AttemptWindow)
	challenge, err := verified.StartChallenge("admin-1", 2, chalExpires, tChal)
	if err != nil {
		t.Fatal(err)
	}
	if challenge.State != AttemptChallenge || challenge.Subject != "admin-1" || challenge.Generation != 2 || challenge.HasPrivileges() {
		t.Fatalf("unexpected challenge state: %+v", challenge)
	}
	if challenge.ReservedUntil == nil || !challenge.ReservedUntil.Equal(resUntil) {
		t.Fatalf("challenge restarted widget reservation window: got %v, want %v", challenge.ReservedUntil, resUntil)
	}
	// Challenge cannot exceed 5 minutes from initial verification (even when opened later).
	if _, err := verified.StartChallenge("admin-1", 2, tChal.Add(AttemptWindow), tChal); !errors.Is(err, ErrInvalidAttempt) {
		t.Fatalf("challenge over 5m from verification error = %v, want %v", err, ErrInvalidAttempt)
	}
	// Challenge rejects completion at exact expiry deadline.
	if _, err := challenge.CompleteSuccess(chalExpires); !errors.Is(err, ErrAttemptExpired) {
		t.Fatalf("expired challenge error = %v, want %v", err, ErrAttemptExpired)
	}
	// Challenge completes before expiry, then becomes terminal.
	done, err := challenge.CompleteSuccess(chalExpires.Add(-time.Nanosecond))
	if err != nil {
		t.Fatal(err)
	}
	if !done.State.IsTerminal() || done.State != AttemptSuccess || done.HasPrivileges() {
		t.Fatalf("unexpected terminal success state: %+v", done)
	}
	// Terminal attempts reject every further transition.
	for _, target := range []AttemptState{AttemptDenied, AttemptUnavailable, AttemptExpired} {
		if _, err := done.Terminate(target, chalExpires); !errors.Is(err, ErrAttemptTransition) {
			t.Fatalf("terminal transition to %s error = %v, want %v", target, err, ErrAttemptTransition)
		}
	}

	// Unit flow: pending -> reserve -> verified -> success (no second factor, no challenge).
	unitAtt, err := NewSignInAttempt("att-unit", []byte("unit-binding"), RoleUnit, t0, expires)
	if err != nil {
		t.Fatal(err)
	}
	if unitAtt.ExpectedWidgetAction != "unit_sign_in" {
		t.Fatalf("unit widget action = %q, want unit_sign_in", unitAtt.ExpectedWidgetAction)
	}
	unitReserved, err := unitAtt.ReserveToken([]byte("unit-digest"), resUntil)
	if err != nil {
		t.Fatal(err)
	}
	unitVerified, err := unitReserved.Verify(t0)
	if err != nil {
		t.Fatal(err)
	}
	if _, err := unitVerified.StartChallenge("admin-1", 1, expires, t0); !errors.Is(err, ErrAttemptTransition) {
		t.Fatalf("unit attempt started challenge: %v", err)
	}
	unitDone, err := unitVerified.CompleteSuccess(expires.Add(-time.Nanosecond))
	if err != nil {
		t.Fatalf("unit complete failed: %v", err)
	}
	if unitDone.State != AttemptSuccess || unitDone.HasPrivileges() {
		t.Fatalf("unexpected unit terminal attempt: %+v", unitDone)
	}

	// Termination paths (denied, unavailable, expired).
	denied, err := unitAtt.Terminate(AttemptDenied, t0.Add(time.Second))
	if err != nil || denied.State != AttemptDenied {
		t.Fatalf("terminate denied: state=%v err=%v", denied.State, err)
	}
	unavail, err := unitAtt.Terminate(AttemptUnavailable, t0.Add(time.Second))
	if err != nil || unavail.State != AttemptUnavailable {
		t.Fatalf("terminate unavailable: state=%v err=%v", unavail.State, err)
	}
	if _, err := unitAtt.Terminate(AttemptExpired, expires.Add(-time.Nanosecond)); !errors.Is(err, ErrAttemptTransition) {
		t.Fatalf("premature expiry error = %v, want %v", err, ErrAttemptTransition)
	}
	expAtt, err := unitAtt.Terminate(AttemptExpired, expires)
	if err != nil || expAtt.State != AttemptExpired {
		t.Fatalf("terminate expired: state=%v err=%v", expAtt.State, err)
	}
	if _, err := unitAtt.Terminate(AttemptSuccess, t0); !errors.Is(err, ErrAttemptTransition) {
		t.Fatalf("terminate to non-failure state error = %v, want %v", err, ErrAttemptTransition)
	}

	// Validation rejects broken attempt shapes.
	for _, tc := range []struct {
		name   string
		mutate func(*SignInAttempt)
	}{
		{"wrong widget action", func(a *SignInAttempt) { a.ExpectedWidgetAction = "unit_sign_in" }},
		{"token digest without reservedUntil", func(a *SignInAttempt) { a.TokenDigest = []byte("d"); a.ReservedUntil = nil }},
		{"reservedUntil without token digest", func(a *SignInAttempt) { u := t0; a.TokenDigest = nil; a.ReservedUntil = &u }},
		{"zero reservedUntil", func(a *SignInAttempt) { a.TokenDigest = []byte("d"); a.ReservedUntil = new(time.Time) }},
		{"negative generation", func(a *SignInAttempt) { a.Generation = -1 }},
		{"unit with generation", func(a *SignInAttempt) { a.Role = RoleUnit; a.ExpectedWidgetAction = "unit_sign_in"; a.Generation = 1 }},
		{"challenge without subject", func(a *SignInAttempt) { a.State = AttemptChallenge; a.Subject = ""; a.Generation = 1 }},
		{"challenge without generation", func(a *SignInAttempt) { a.State = AttemptChallenge; a.Subject = "admin-1"; a.Generation = 0 }},
		{"unknown state", func(a *SignInAttempt) { a.State = "weird" }},
	} {
		t.Run("validate/"+tc.name, func(t *testing.T) {
			broken := adminAtt.Clone()
			tc.mutate(&broken)
			if err := broken.Validate(); !errors.Is(err, ErrInvalidAttempt) {
				t.Fatalf("error = %v, want %v", err, ErrInvalidAttempt)
			}
		})
	}
}

func TestAdministratorSessionIdleDeadlineAndIsolation(t *testing.T) {
	loginAt := time.Date(2026, 12, 16, 9, 0, 0, 0, time.UTC)
	token1 := []byte("token-digest-1")
	csrf1 := []byte("csrf-1")

	s1, err := NewAdministratorSession("sess-admin-1", token1, csrf1, "admin-1", loginAt)
	if err != nil {
		t.Fatal(err)
	}
	s2, err := NewAdministratorSession("sess-admin-2", []byte("token-digest-2"), []byte("csrf-2"), "admin-1", loginAt)
	if err != nil {
		t.Fatal(err)
	}
	token1[0] = 'X'
	csrf1[0] = 'Y'
	if !bytes.Equal(s1.TokenDigest, []byte("token-digest-1")) || !bytes.Equal(s1.CSRFBinding, []byte("csrf-1")) {
		t.Fatal("administrator session aliased caller slices")
	}

	// Deliberate action on s1 at 09:40 extends s1 to 10:40:00, leaving s2 at 10:00:00.
	actionAt := time.Date(2026, 12, 16, 9, 40, 0, 0, time.UTC)
	s1After, err := s1.RecordAdministratorAction(actionAt)
	if err != nil {
		t.Fatal(err)
	}
	d1, err := s1After.IdleExpiresAt()
	if err != nil || !d1.Equal(time.Date(2026, 12, 16, 10, 40, 0, 0, time.UTC)) {
		t.Fatalf("s1 deadline = %v err = %v, want 10:40:00", d1, err)
	}
	d2, err := s2.IdleExpiresAt()
	if err != nil || !d2.Equal(time.Date(2026, 12, 16, 10, 0, 0, 0, time.UTC)) {
		t.Fatalf("s2 deadline changed by s1 action: %v err = %v, want 10:00:00", d2, err)
	}

	// Background refresh check at 10:39:59 succeeds without extending s1.
	justBefore := time.Date(2026, 12, 16, 10, 39, 59, 0, time.UTC)
	if err := s1After.CheckAdministratorAccess(justBefore); err != nil {
		t.Fatalf("access at 10:39:59 rejected: %v", err)
	}
	if d, _ := s1After.IdleExpiresAt(); !d.Equal(d1) {
		t.Fatalf("background check altered deadline: got %v, want %v", d, d1)
	}
	// s2 is already expired at 10:00:00 (independent of s1).
	if err := s2.CheckAdministratorAccess(time.Date(2026, 12, 16, 10, 0, 0, 0, time.UTC)); !errors.Is(err, ErrSessionExpired) {
		t.Fatalf("s2 at exact deadline error = %v, want %v", err, ErrSessionExpired)
	}

	// One nanosecond before deadline still passes; exact deadline fails and does NOT extend.
	if err := s1After.CheckAdministratorAccess(d1.Add(-time.Nanosecond)); err != nil {
		t.Fatalf("access 1ns before deadline rejected: %v", err)
	}
	rejected, err := s1After.RecordAdministratorAction(d1)
	if !errors.Is(err, ErrSessionExpired) || rejected.ID != "" {
		t.Fatalf("action at exact deadline: got=%+v err=%v, want zero and %v", rejected, err, ErrSessionExpired)
	}
	if d, _ := s1After.IdleExpiresAt(); !d.Equal(d1) {
		t.Fatalf("rejected action extended deadline: got %v, want %v", d, d1)
	}
	if err := s1After.CheckAdministratorAccess(d1.Add(time.Minute)); !errors.Is(err, ErrSessionExpired) {
		t.Fatalf("access after deadline error = %v, want %v", err, ErrSessionExpired)
	}

	// Action before LastActionAt is rejected without modifying session.
	if got, err := s1After.RecordAdministratorAction(actionAt.Add(-time.Second)); !errors.Is(err, ErrInvalidSession) || got.ID != "" {
		t.Fatalf("backdated action: got=%+v err=%v, want zero and %v", got, err, ErrInvalidSession)
	}

	// Revocation before deadline rejects both access and action, and cannot be overwritten.
	revoked, err := s1After.Revoke("sign_out", actionAt.Add(time.Minute))
	if err != nil {
		t.Fatal(err)
	}
	if err := revoked.CheckAdministratorAccess(actionAt.Add(2 * time.Minute)); !errors.Is(err, ErrSessionRevoked) {
		t.Fatalf("revoked admin access error = %v, want %v", err, ErrSessionRevoked)
	}
	if got, err := revoked.RecordAdministratorAction(actionAt.Add(2 * time.Minute)); !errors.Is(err, ErrSessionRevoked) || got.ID != "" {
		t.Fatalf("revoked admin action: got=%+v err=%v, want zero and %v", got, err, ErrSessionRevoked)
	}
	if _, err := revoked.Revoke("again", actionAt.Add(3*time.Minute)); !errors.Is(err, ErrSessionRevoked) {
		t.Fatalf("double revoke error = %v, want %v", err, ErrSessionRevoked)
	}
	// Revoking before LastActionAt fails (matches SQL CHECK revoked_at >= last_action_at).
	if _, err := s1After.Revoke("early", actionAt.Add(-time.Second)); !errors.Is(err, ErrInvalidSession) {
		t.Fatalf("revoke before last_action_at error = %v, want %v", err, ErrInvalidSession)
	}
}

func TestUnitSessionNoIdleLimitAndEligibility(t *testing.T) {
	start := time.Date(2026, 1, 1, 9, 0, 0, 0, time.UTC)
	account := UnitAccount{ID: "acct-101", UnitID: "unit-101", Username: "PROP001-DEP101", CredentialVersion: 3}
	stay := Stay{
		ID: "stay-sam", AccountID: account.ID, StartVersion: 3, OccupantName: "Sam",
		MoveInDate: "2026-01-01", StartedAt: start,
	}
	link := DeviceLink{ID: "sam-phone", AccountID: account.ID, StayID: stay.ID, LinkedAt: start}
	scope := UnitScope{UnitID: account.UnitID, AccountID: account.ID, StayID: stay.ID}

	sess, err := NewUnitSession("sess-unit-1", []byte("unit-tok"), []byte("unit-csrf"), scope, link.ID, account.CredentialVersion, start)
	if err != nil {
		t.Fatal(err)
	}
	if sess.LastActionAt != nil {
		t.Fatal("unit session must not carry last_action_at")
	}
	if _, err := sess.IdleExpiresAt(); !errors.Is(err, ErrInvalidSession) {
		t.Fatalf("unit session IdleExpiresAt error = %v, want %v", err, ErrInvalidSession)
	}
	if _, err := sess.RecordAdministratorAction(start.Add(time.Minute)); !errors.Is(err, ErrInvalidSession) {
		t.Fatalf("unit session accepted admin action: %v", err)
	}
	if err := sess.CheckAdministratorAccess(start.Add(time.Minute)); !errors.Is(err, ErrInvalidSession) {
		t.Fatalf("unit session passed admin check: %v", err)
	}

	// Reopening after 120 and 401 days remains valid with no server-side age or idle limit.
	for _, days := range []int{120, 401, 3650} {
		later := start.AddDate(0, 0, days)
		if err := sess.CheckUnitAccess(account, stay, link, later); err != nil {
			t.Fatalf("unit session failed after %d days: %v", days, err)
		}
	}

	checkAt := start.AddDate(0, 0, 120)
	closedAt := checkAt.Add(-time.Hour)
	closedStay := stay
	closedStay.MoveOutDate = "2026-04-30"
	closedStay.ClosedAt = &closedAt

	rotatedAccount := account
	rotatedAccount.CredentialVersion = 4

	unlinkedAt := checkAt.Add(-time.Minute)
	unlinked := link
	unlinked.UnlinkedAt = &unlinkedAt

	foreignLink := DeviceLink{ID: "other-phone", AccountID: "acct-102", StayID: stay.ID, LinkedAt: start}
	wrongStayLink := DeviceLink{ID: link.ID, AccountID: account.ID, StayID: "stay-alex", LinkedAt: start}
	differentLink := DeviceLink{ID: "sam-tablet", AccountID: account.ID, StayID: stay.ID, LinkedAt: start}
	foreignStay := stay
	foreignStay.AccountID = "acct-102"
	wrongStay := stay
	wrongStay.ID = "stay-other"
	foreignAccount := account
	foreignAccount.ID = "acct-102"

	for _, tc := range []struct {
		name    string
		acct    UnitAccount
		stay    Stay
		link    DeviceLink
		at      time.Time
		wantErr error
	}{
		{"foreign account", foreignAccount, stay, link, checkAt, ErrInvalidSession},
		{"access before issuedAt", account, stay, link, start.Add(-time.Second), ErrInvalidSession},
		{"zero check time", account, stay, link, time.Time{}, ErrInvalidSession},
		{"closed stay", account, closedStay, link, checkAt, ErrStayMismatch},
		{"wrong stay ID", account, wrongStay, link, checkAt, ErrStayMismatch},
		{"foreign stay account", account, foreignStay, link, checkAt, ErrStayMismatch},
		{"stale credential version", rotatedAccount, stay, link, checkAt, ErrCredentialMismatch},
		{"unlinked device", account, stay, unlinked, checkAt, ErrDeviceIneligible},
		{"foreign device account", account, stay, foreignLink, checkAt, ErrDeviceIneligible},
		{"device from another stay", account, stay, wrongStayLink, checkAt, ErrDeviceIneligible},
		{"different device link ID", account, stay, differentLink, checkAt, ErrDeviceIneligible},
		{"future device link", account, stay, DeviceLink{ID: link.ID, AccountID: account.ID, StayID: stay.ID, LinkedAt: checkAt.Add(time.Second)}, checkAt, ErrDeviceIneligible},
	} {
		t.Run(tc.name, func(t *testing.T) {
			if err := sess.CheckUnitAccess(tc.acct, tc.stay, tc.link, tc.at); !errors.Is(err, tc.wantErr) {
				t.Fatalf("error = %v, want %v", err, tc.wantErr)
			}
		})
	}

	// Empty/unauthenticated session cannot gain access from a valid device link alone.
	var empty Session
	if err := empty.CheckUnitAccess(account, stay, link, checkAt); !errors.Is(err, ErrInvalidSession) {
		t.Fatalf("empty session with valid device link error = %v, want %v", err, ErrInvalidSession)
	}

	// Revoked unit session fails even with current credential, open stay and linked device.
	revoked, err := sess.Revoke("remote_sign_out", checkAt)
	if err != nil {
		t.Fatal(err)
	}
	if err := revoked.CheckUnitAccess(account, stay, link, checkAt.Add(time.Second)); !errors.Is(err, ErrSessionRevoked) {
		t.Fatalf("revoked unit session error = %v, want %v", err, ErrSessionRevoked)
	}

	// Validation rejects mixed admin/unit session fields.
	for _, tc := range []struct {
		name   string
		mutate func(*Session)
	}{
		{"unit with admin ID", func(s *Session) { s.AdminID = "admin-1" }},
		{"unit with last action", func(s *Session) { at := start; s.LastActionAt = &at }},
		{"unit with zero version", func(s *Session) { s.CredentialVersion = 0 }},
		{"unit without device link", func(s *Session) { s.DeviceLinkID = "" }},
		{"revoked without reason", func(s *Session) { at := start; s.RevokedAt = &at; s.RevocationReason = " " }},
		{"reason without revokedAt", func(s *Session) { s.RevocationReason = "logout" }},
		{"unknown role", func(s *Session) { s.Role = "other" }},
		{"admin with account ID", func(s *Session) { at := start; s.Role = RoleAdministrator; s.AdminID = "admin-1"; s.LastActionAt = &at }},
	} {
		t.Run("validate/"+tc.name, func(t *testing.T) {
			broken := sess.Clone()
			tc.mutate(&broken)
			if err := broken.Validate(); !errors.Is(err, ErrInvalidSession) {
				t.Fatalf("error = %v, want %v", err, ErrInvalidSession)
			}
		})
	}
}

func TestSessionAndAttemptEdgeGuards(t *testing.T) {
	t0 := time.Date(2026, 12, 16, 9, 0, 0, 0, time.UTC)
	expires := t0.Add(AttemptWindow)
	att, err := NewSignInAttempt("att-g", []byte("binding"), RoleAdministrator, t0, expires)
	if err != nil {
		t.Fatal(err)
	}
	res, err := att.ReserveToken([]byte("digest"), expires)
	if err != nil {
		t.Fatal(err)
	}
	ver, err := res.Verify(t0)
	if err != nil {
		t.Fatal(err)
	}

	// ReserveToken guards.
	if _, err := (SignInAttempt{}).ReserveToken([]byte("d"), expires); !errors.Is(err, ErrInvalidAttempt) {
		t.Fatalf("invalid attempt reserve error = %v", err)
	}
	if _, err := att.ReserveToken(nil, expires); !errors.Is(err, ErrInvalidAttempt) {
		t.Fatalf("empty digest reserve error = %v", err)
	}
	// Verify guards.
	if _, err := (SignInAttempt{}).Verify(t0); !errors.Is(err, ErrInvalidAttempt) {
		t.Fatalf("invalid attempt verify error = %v", err)
	}
	if _, err := res.Verify(t0.Add(-time.Nanosecond)); !errors.Is(err, ErrInvalidAttempt) {
		t.Fatalf("verify before createdAt error = %v", err)
	}
	if _, err := res.Verify(expires); !errors.Is(err, ErrAttemptExpired) {
		t.Fatalf("verify at expiresAt error = %v", err)
	}
	// StartChallenge guards.
	if _, err := (SignInAttempt{}).StartChallenge("admin-1", 1, expires, t0); !errors.Is(err, ErrInvalidAttempt) {
		t.Fatalf("invalid attempt challenge error = %v", err)
	}
	if _, err := ver.StartChallenge("", 1, expires, t0); !errors.Is(err, ErrInvalidAttempt) {
		t.Fatalf("empty admin challenge error = %v", err)
	}
	if _, err := ver.StartChallenge("admin-1", 1, expires.Add(AttemptWindow), expires); !errors.Is(err, ErrAttemptExpired) {
		t.Fatalf("expired verify before challenge error = %v", err)
	}
	// CompleteSuccess guards.
	if _, err := (SignInAttempt{}).CompleteSuccess(t0); !errors.Is(err, ErrInvalidAttempt) {
		t.Fatalf("invalid attempt complete error = %v", err)
	}
	chal, err := ver.StartChallenge("admin-1", 1, t0.Add(AttemptWindow), t0)
	if err != nil {
		t.Fatal(err)
	}
	if _, err := chal.CompleteSuccess(t0.Add(-time.Nanosecond)); !errors.Is(err, ErrInvalidAttempt) {
		t.Fatalf("complete before createdAt error = %v", err)
	}
	// Terminate guards.
	if _, err := (SignInAttempt{}).Terminate(AttemptDenied, t0); !errors.Is(err, ErrInvalidAttempt) {
		t.Fatalf("invalid attempt terminate error = %v", err)
	}
	if _, err := att.Terminate(AttemptDenied, time.Time{}); !errors.Is(err, ErrInvalidAttempt) {
		t.Fatalf("zero time terminate error = %v", err)
	}
	if _, err := att.Terminate(AttemptDenied, t0.Add(-time.Nanosecond)); !errors.Is(err, ErrInvalidAttempt) {
		t.Fatalf("terminate before createdAt error = %v", err)
	}

	// Session constructor and method guards.
	if _, err := NewAdministratorSession("", []byte("t"), []byte("c"), "admin-1", t0); !errors.Is(err, ErrInvalidSession) {
		t.Fatalf("empty admin session ID error = %v", err)
	}
	if _, err := NewUnitSession("u1", []byte("t"), []byte("c"), UnitScope{}, "dev-1", 1, t0); !errors.Is(err, ErrInvalidSession) {
		t.Fatalf("incomplete unit scope session error = %v", err)
	}
	var empty Session
	if _, err := empty.IdleExpiresAt(); !errors.Is(err, ErrInvalidSession) {
		t.Fatalf("empty IdleExpiresAt error = %v", err)
	}
	if err := empty.CheckAdministratorAccess(t0); !errors.Is(err, ErrInvalidSession) {
		t.Fatalf("empty CheckAdministratorAccess error = %v", err)
	}
	if _, err := empty.Revoke("logout", t0); !errors.Is(err, ErrInvalidSession) {
		t.Fatalf("empty Revoke error = %v", err)
	}
	adminSess, err := NewAdministratorSession("a1", []byte("t"), []byte("c"), "admin-1", t0)
	if err != nil {
		t.Fatal(err)
	}
	if err := adminSess.CheckUnitAccess(UnitAccount{}, Stay{}, DeviceLink{}, t0); !errors.Is(err, ErrInvalidSession) {
		t.Fatalf("admin passed CheckUnitAccess: %v", err)
	}
	if err := adminSess.CheckAdministratorAccess(t0.Add(-time.Second)); !errors.Is(err, ErrInvalidSession) {
		t.Fatalf("admin check before lastActionAt error = %v", err)
	}
	if err := DeviceEligible(DeviceLink{}, UnitAccount{}, Stay{}, time.Time{}); !errors.Is(err, ErrDeviceIneligible) {
		t.Fatalf("empty DeviceEligible error = %v", err)
	}
	acct := UnitAccount{ID: "acct-101", UnitID: "unit-101", Username: "PROP001-DEP101", CredentialVersion: 1}
	closedAt := t0
	closedStay := Stay{ID: "s1", AccountID: acct.ID, StartVersion: 1, OccupantName: "Sam", MoveInDate: "2026-12-16", MoveOutDate: "2026-12-16", StartedAt: t0, ClosedAt: &closedAt}
	if err := DeviceEligible(DeviceLink{ID: "d1", AccountID: acct.ID, StayID: "s1", LinkedAt: t0}, acct, closedStay, t0); !errors.Is(err, ErrDeviceIneligible) {
		t.Fatalf("DeviceEligible closed stay error = %v", err)
	}
	openStay := Stay{ID: "s1", AccountID: acct.ID, StartVersion: 1, OccupantName: "Sam", MoveInDate: "2026-12-16", StartedAt: t0.Add(time.Hour)}
	unitSess, err := NewUnitSession("u1", []byte("t"), []byte("c"), UnitScope{UnitID: acct.UnitID, AccountID: acct.ID, StayID: openStay.ID}, "d1", 1, t0)
	if err != nil {
		t.Fatal(err)
	}
	if err := unitSess.CheckUnitAccess(acct, openStay, DeviceLink{ID: "d1", AccountID: acct.ID, StayID: openStay.ID, LinkedAt: openStay.StartedAt}, t0); !errors.Is(err, ErrStayMismatch) {
		t.Fatalf("CheckUnitAccess future stay error = %v", err)
	}
}

func TestOwnerChallengeDeadlineAnchoredToInitialVerification(t *testing.T) {
	t0 := time.Date(2026, 12, 16, 9, 0, 0, 0, time.UTC)
	attemptExpires := t0.Add(AttemptWindow) // 09:05:00
	resUntil := t0.Add(AttemptWindow)       // 09:05:00

	att, err := NewSignInAttempt("att-anchor", []byte("binding"), RoleAdministrator, t0, attemptExpires)
	if err != nil {
		t.Fatal(err)
	}
	reserved, err := att.ReserveToken([]byte("digest"), resUntil)
	if err != nil {
		t.Fatal(err)
	}

	tVerify := t0.Add(10 * time.Second)            // 09:00:10
	anchoredDeadline := tVerify.Add(AttemptWindow) // 09:05:10
	verified, err := reserved.Verify(tVerify)
	if err != nil {
		t.Fatal(err)
	}

	tChallenge := t0.Add(2 * time.Minute)            // 09:02:00 (distinct from tVerify)
	extendedDeadline := tChallenge.Add(AttemptWindow) // 09:07:00 — must NOT be allowed

	// Opening the challenge later must NOT extend the deadline past tVerify + 5m.
	if got, err := verified.StartChallenge("admin-1", 2, extendedDeadline, tChallenge); !errors.Is(err, ErrInvalidAttempt) || got.ID != "" {
		t.Fatalf("challenge extended past initial verification: got=%+v err=%v, want zero and %v", got, err, ErrInvalidAttempt)
	}

	// One nanosecond past the anchored deadline must also fail.
	if got, err := verified.StartChallenge("admin-1", 2, anchoredDeadline.Add(time.Nanosecond), tChallenge); !errors.Is(err, ErrInvalidAttempt) || got.ID != "" {
		t.Fatalf("challenge 1ns past anchored deadline: got=%+v err=%v, want zero and %v", got, err, ErrInvalidAttempt)
	}

	// Anchored deadline tVerify + 5m succeeds without altering the widget reservation.
	challenge, err := verified.StartChallenge("admin-1", 2, anchoredDeadline, tChallenge)
	if err != nil {
		t.Fatalf("challenge at anchored deadline failed: %v", err)
	}
	if !challenge.ExpiresAt.Equal(anchoredDeadline) {
		t.Fatalf("challenge ExpiresAt = %v, want %v", challenge.ExpiresAt, anchoredDeadline)
	}
	if challenge.ReservedUntil == nil || !challenge.ReservedUntil.Equal(resUntil) {
		t.Fatalf("widget reservation changed: got %v, want %v", challenge.ReservedUntil, resUntil)
	}

	// Exact anchored deadline is rejected; one nanosecond before succeeds.
	if _, err := challenge.CompleteSuccess(anchoredDeadline); !errors.Is(err, ErrAttemptExpired) {
		t.Fatalf("complete at exact anchored deadline error = %v, want %v", err, ErrAttemptExpired)
	}
	done, err := challenge.CompleteSuccess(anchoredDeadline.Add(-time.Nanosecond))
	if err != nil || done.State != AttemptSuccess {
		t.Fatalf("complete 1ns before anchored deadline: state=%v err=%v", done.State, err)
	}
	if done.ReservedUntil == nil || !done.ReservedUntil.Equal(resUntil) {
		t.Fatalf("widget reservation changed on completion: got %v, want %v", done.ReservedUntil, resUntil)
	}
}
