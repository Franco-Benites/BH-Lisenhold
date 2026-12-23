# Feature Specification — Administrator and rental unit access

**Feature** `002-identity-access` · **Created** 2026-12-16 · **Status** Draft

The owner manages the portfolio through one administrator account. Each rentable unit
has one stable username. When a different person moves in, the owner reuses that username
and preserves the unit's history. The unit account is for access to the current stay.
Occupants cannot make payments through the app. Which records they can view is a
separate product decision.

See the [project constitution](../../.specify/memory/constitution.md) and the
[administrator's shared water preview](../001-shared-water/spec.md).

## Clarifications

### Session 2026-12-16

- Q: How does the administrator sign in? → A: The owner enters an email address and password, then completes a second factor.
- Q: Which accounts are needed? → A: One administrator account and one account per rentable unit. Each unit keeps its username. Devices are unlinked when the unit password changes.
- Q: Does changing a unit's password always start a new occupancy? → A: No. Only a vacant unit can start a stay when the administrator enters the incoming occupant's name.
- Q: How does a current occupant regain access after forgetting the password? → A: The administrator verifies the occupant and resends the current unit password through WhatsApp. It works for subsequent sign-ins until the administrator changes it.
- Q: Where can the administrator retrieve the password for a resend? → A: The current password is stored encrypted. Only the administrator can reveal and copy it from the selected unit's private panel for manual delivery through WhatsApp.
- Q: Where does the administrator assign the first occupant? → A: In the first password step, even when it is part of registration. The unit details do not collect the occupant's name. A blank name means there is no occupant.
- Q: Is a password required to register a unit? → A: No. The administrator can save the unit and set its first password later using the same account.
- Q: Who chooses a mini-apartment's username? → A: The system combines the property code and the fixed mini-apartment number at registration. Unit 4 at PROP001 receives `PROP001-DEP04`.
- Q: Which move-in date is recorded when assigning a password to a named occupant? → A: Default to today. The administrator can enter the actual earlier date before confirming the password.
- Q: How does the administrator change the password after an occupant leaves? → A: On an occupied unit, explicitly select “Finalizar alquiler” and confirm the new password. This ends the stay and leaves the unit vacant during maintenance. A later move-in is separate.
- Q: Which date ends the stay? → A: Selecting “Finalizar alquiler” defaults the move-out date to today. The administrator can enter the actual earlier departure before confirming.
- Q: Can the next occupant move in on the previous occupant's departure date? → A: Yes, once the previous stay has ended. Start the new stay in a separate password change. Reject dates before the last departure.
- Q: Can someone sign in to a vacant unit with its current password? → A: No. Deny sign-in and show the message in FR-012 until a stay starts.
- Q: How will the owner recover a forgotten administrator password? → A: The owner will handle recovery outside the app.
- Q: Which devices can the administrator sign out during a stay? → A: One selected device or all devices for the unit, without ending the stay or changing its password.
- Q: How long does a unit session remain active? → A: Until the occupant signs out, the administrator ends that session from the panel, or the stay ends. Inactivity does not end the session.
- Q: When does an inactive administrator session end? → A: After one hour of inactivity. Signing in again requires both factors.
- Q: Where should the anti-bot check appear? → A: Only on the administrator and unit sign-in forms. Visitors can open the public catalog directly.
- Q: What happens if the anti-bot service is unavailable? → A: Block new sign-ins until verification works again. Keep the catalog available and let existing sessions follow their normal access and expiry rules.
- Q: Which second factor does the administrator use? → A: A time-based, one-time code from an authenticator app.
- Q: How can the owner sign in after losing the authenticator? → A: At setup, the owner receives 10 single-use recovery codes. With the correct email and password, the owner can use one code to sign in and replace the lost authenticator.
- Q: What happens to the recovery codes when the owner replaces the authenticator? → A: Confirming the replacement automatically invalidates every previous recovery code and issues 10 new single-use codes.
- Q: May the owner assign a password previously used by the same unit? → A: Never. This applies across all stays and vacancies for that unit. A password used only by another unit does not count.

## User Scenarios & Testing

### User Story 1 — Open the right area (Priority P1)

Visitors open public listings from a QR code. The administrator manages every unit.
Occupants use the username of the unit they rent.

**Why this priority** — People need to reach their own information without seeing someone else's records.

**Independent test** — Use the owner, a signed-out visitor and two occupied units,
`PROP001-DEP101` and `PROP001-DEP102`. Repeat in a browser and the installed app.

1. **Given** a signed-out visitor, **when** they scan a public QR code, **then** they can
   view the published listing without signing in or seeing any private information.
2. **Given** the owner has set up an authenticator app, **when** they pass
   the anti-bot check, enter their email and password and submit a valid
   code from the app, **then** they can manage both units and review their
   complete histories.
3. **Given** an active stay in 101, **when** the occupant passes the anti-bot
   check and signs in with the unit username and password, **then** they
   see their unit identifier and any optional greeting without a second
   factor. They cannot make payments or manage the property.
4. **Given** the same person, **when** they open a link to 102, a prior occupancy of 101
   or the management panel, **then** those records remain private and unchanged.
5. **Given** an incorrect password or a signed-out session, **when** a person requests
   private information, **then** they must sign in successfully before receiving it.
6. **Given** an occupant signed in to 101, **when** they close the browser
   or installed app and reopen it on the same device after 120 days of
   inactivity, **then** they can access the same active stay without signing
   in again if the client retained its sign-in proof, the stay is active
   and the session has not been revoked.
   If they then sign out and reopen the app, they must sign in again.
7. **Given** the owner chooses the authenticator app, passes the anti-bot
   check and enters the correct administrator email and password, **when**
   they omit the code or submit an incorrect, expired or previously accepted code,
   **then** no administrator session starts. A direct request for a unit's
   password returns no password.
8. **Given** the owner signs in at 09:00 and opens unit 101 at 09:40,
   **when** the panel refreshes automatically but the owner takes no further
   action, **then** the session is still active at 10:39:59 and ends at 10:40.
   Private details disappear. The owner must complete both factors again.
   Occupants signed in to 101 and 102 keep their sessions.
9. **Given** a visitor who passes the anti-bot check but has no session,
   **when** they open a public listing and then request a unit history or the
   management panel directly, **then** only the published listing is visible.
10. **Given** valid credentials for the owner or unit 101, **when** a sign-in
    request skips or fails the anti-bot check, even through a direct request,
    **then** no session starts and no device is linked.
11. **Given** the owner and unit 101 are signed in and the anti-bot service
    becomes unavailable, **when** the owner and the occupant of 102 try to
    sign in on other devices, **then** both see a temporary outage notice
    and can retry. Neither gains a new session. The owner and 101 retain
    their existing access under the normal session rules, and visitors can
    still open a public listing by QR code. Once verification resumes, both
    new sign-ins can succeed after the usual checks.
12. **Given** the owner is setting up the authenticator for the first time,
    **when** setup succeeds, **then** the owner receives 10 distinct
    recovery codes to store safely.
13. **Given** the owner has lost the authenticator, **when** they pass the
    anti-bot check, enter the correct email and password and supply one
    unused recovery code, **then** they can sign in and set up a replacement.
    Once the owner confirms the replacement, the new authenticator works
    and the previous one stops working. The owner receives 10 new recovery
    codes automatically. None of the nine unused codes from the first set
    works. A new recovery code works once.
14. **Given** the owner has used one recovery code to sign in, **when**
    they try to sign in again with that code or an invalid code, **then**
    no new session starts. An unused code also fails to grant access if
    the password is missing or incorrect or the anti-bot check fails.
15. **Given** the owner signed in with one of the original 10 recovery codes,
    **when** replacement is cancelled or fails before confirmation, **then**
    the existing authenticator and the nine unused codes remain valid.
    The code used to sign in stays spent and no new set is issued.
16. **Given** the owner has submitted three incorrect authenticator codes
    and two invalid recovery codes within 15 minutes across fresh sign-ins,
    **when** the owner tries an unused recovery code during the next
    15 minutes, **then** access is temporarily denied with a retry time.
    The code stays unused. Retrying does not extend the wait. A fresh
    sign-in at the deadline can succeed. Existing sessions stay usable.

### User Story 2 — End a stay and admit the next occupant separately (Priority P1)

For an occupied unit, the administrator changes the password by explicitly
ending the current stay. The unit remains vacant while maintenance takes place.
Later, the administrator can start a new stay under the same unit username.
The [catalog](../003-property-management/spec.md) reflects the committed
occupancy for published units.

**Why this priority** — Previous devices must lose access even if they were left signed in.

**Independent test** — Sign in to 101 from a phone and a laptop. Keep 102 signed in on a third device.

1. **Given** those three devices and an active stay since 2026-12-01, **when**
   the administrator selects “Finalizar alquiler” for unit 101 on 2026-12-16
   and accepts the default date, **then** confirming the new password ends
   the stay on 2026-12-16 and starts no replacement stay.
   Both devices for 101 are unlinked and their previous sessions no longer work.
   The device for 102 remains signed in.
2. **Given** the ended stay, **when** someone tries the old password, **then**
   sign-in fails. No unit credential grants access to the ended stay.
3. **Given** a device that was offline during the change, **when** it reconnects,
   **then** its previous session cannot retrieve new records or receive new unit notifications.
4. **Given** occupied unit 101, **when** a password change omits the explicit
   end of stay or includes a successor in the same request, **then** the
   operation is rejected, including through a direct request. The password,
   current stay, sessions, linked devices and public status stay unchanged.
5. **Given** vacant unit 101, **when** the administrator changes its password
   with the name blank, **then** the password changes and the unit remains
   “Libre” with no additional stay or change to past dates.
6. **Given** vacant unit 101, **when** the administrator changes its password
   and enters “Sam”, **then** one stay starts for Sam and the unit becomes
   “Ocupado”. Sam signs in with the unit username and new password.
7. **Given** an occupied unit, **when** the administrator cancels the change
   or the change fails, **then** the password, active stay, linked devices,
   sessions and rental status remain unchanged.
8. **Given** units 101 and 102, **when** the administrator defers the password
   for 101 and sets the first password for 102 with a blank name, **then**
   both are vacant. Reopening 101 shows its original username and the option
   to set the first password. Sign-in fails for 101 and even the administrator
   cannot retrieve a password for it. After the administrator sets its first
   password with the name “Alex”, Alex can sign in with the same username.
   Only 101 has an active stay. Neither account has an ended stay.
9. **Given** two vacant units on 2026-12-16, **when** the administrator sets
   the first password for 101 with the name “Alex” and replaces the password
   for 102 with the name “Sam”, **then** both move-in dates default to
   2026-12-16. The administrator accepts the default for Alex and selects
   2026-12-05 for Sam. Both credentials take effect only upon confirmation.
10. **Given** a stay that began on 2026-12-01, **when** the administrator
    selects “Finalizar alquiler” on 2026-12-16, changes the suggested date to
    2026-12-12 and confirms, **then** the stay ends on 2026-12-12 in the
    private history. The password change and device revocation take effect
    on 2026-12-16. Earlier sign-in records keep their original timestamps.
11. **Given** Alex's stay in unit 101 ended on 2026-12-12, **when** the
    administrator attempts to start Sam's stay on 2026-12-11, **then** the
    change is rejected and the unit remains vacant. Correcting the date to
    2026-12-12 and confirming a separate password change starts Sam's stay.
    Alex's devices remain unlinked and Sam cannot see Alex's records.
12. **Given** a vacant unit with a password set without an occupant name or
    at the end of a stay, **when** someone enters the unit username and
    current password, **then** sign-in fails with the message in FR-012.
    No session starts and no device is linked.
13. **Given** a stay that began on 2026-12-01 and a local date of 2026-12-16,
    **when** the administrator attempts to close it with a departure on
    2026-11-30 or 2026-12-17, **then** both attempts fail without changing
    the stay, credentials, sessions, device links or listing. A departure
    on 2026-12-01 is valid.
14. **Given** Alex used password A for 101 and the owner set B at departure,
    **when** the owner proposes A again for Sam, **then** 101 stays vacant
    with B and no new stay. A previously unused C starts Sam's stay on
    confirmation. A still fails for 101. Its use on 101 alone does not
    prevent assigning A to 102.
15. **Given** the owner confirms departure for 101 and the server saves it,
    **when** the reply is lost and the owner reconnects, **then** the app
    checks current access and stay history before allowing another change.
    It shows one closed stay and a vacant unit without repeating the change.

### User Story 3 — Assign a new occupant and keep the unit history (Priority P1)

The administrator can review records across all stays in a unit. A new occupant starts
with a separate view, even when the username stays the same.

**Why this priority** — Reusing the unit account must keep the previous occupant's records private.

**Independent test** — Start with an active stay for Alex in 101, an earlier payment
and a private message. End Alex's stay using Story 2, scenario 1. Leave the unit
vacant for several days, then start Sam's stay using Story 2, scenario 6.

1. **Given** Sam's new stay, **when** the new occupant signs in, **then** the unit username
   is unchanged and the previous name, payment and message are unavailable to them.
2. **Given** both stays, **when** the administrator opens the history for 101, **then**
   both periods are distinguishable and the original payment, date and message are intact.
3. **Given** Alex occupies 101, **when** the administrator opens the password
   replacement step, **then** the only occupancy action is “Finalizar alquiler”.
   After closure, a separate password step for the vacant unit starts with a
   blank name. Sam's greeting never includes Alex's name.

### User Story 4 — Review access by unit (Priority P1)

The administrator can review sign-ins by unit and occupancy, including the source IP address.
If an occupant loses a phone, the administrator can sign it out from the unit's
private panel without interrupting the stay.

**Why this priority** — The owner needs a history of access without requiring personal accounts.

**Independent test** — Sign in to 101 on a phone and a laptop sharing an IP
address. Keep 102 signed in on a third device. Start each scenario independently.

1. **Given** two devices sharing an IP address, **when** both sign in to 101, **then**
   the administrator sees two dated events for 101. The shared address does not merge them.
2. **Given** a failed sign-in to 101, **when** the administrator reviews the history,
   **then** the failure is distinguishable from a successful sign-in. No password is visible.
3. **Given** a handover, **when** the administrator checks earlier events, **then** they
   remain associated with the previous stay. Neither unit account can open the audit history.
4. **Given** the phone is offline, **when** the administrator signs out only
   the phone for 101, **then** its previous session fails on the first private
   request after reconnection. The laptop retains access to 101.
5. **Given** both devices are signed in to 101, **when** the administrator
   signs out all devices for 101, **then** neither session can open the
   unit area. The occupant can sign in again with the same password and
   return to the same stay.
6. **Given** a visitor or a unit account, **when** they directly request
   either administrator action, **then** access is denied and all sessions
   remain unchanged.
7. **Given** five wrong passwords for 101 within 15 minutes, **when** a
   sixth request arrives during the penalty, **then** the owner sees five
   incorrect-password events and one distinct rate-limit event for 101.
   A valid sign-in to 102 from the same address still works below the
   shared address limit.

### User Story 5 — Recover access during the same stay (Priority P1)

A current occupant can ask the administrator for the unit password through WhatsApp.

**Why this priority** — The occupant needs to sign in again later without contacting
the administrator every time.

**Independent test** — Give units 101 and 102 different fictional passwords. Start with
an active stay in 101, a linked phone, a signed-out browser and the administrator's panel.
Simulate the exchange without sending a real message.

1. **Given** the signed-out browser, **when** the occupant selects help on the sign-in
   page, **then** WhatsApp opens a conversation with the administrator. The request
   contains no password and grants no access by itself.
2. **Given** the signed-in administrator has verified the current occupant of 101,
   **when** the administrator opens 101, **then** its password is hidden by default.
   Choosing "Show" reveals only the current password for 101. Choosing "Copy" copies
   that same password without sending a message.
3. **Given** the administrator manually sends the copied password through WhatsApp,
   **when** the occupant signs in, signs out and signs in again, **then** the same
   password works both times. The stay, its start date and the phone's session remain unchanged.
4. **Given** a visitor, a signed-out administrator or either unit account, **when** they
   try to reveal or copy any unit password, including their own, **then** the system
   returns no password, even through a direct request.
5. **Given** a handover occurred after the request, **when** the administrator opens 101
   again, **then** only its replacement password is available. The previous occupant
   receives no new credential and their old password fails.

### Edge Cases

- Two apartments with the same number in different buildings require distinct usernames.
- An entire house rented as one unit has one account. A room rented independently has its own account.
- A vacant unit retains its history. No former occupant can use an ended occupancy for access.
- A shared unit sign-in identifies the unit and occupancy. It cannot establish which individual used a device.
- A help request is not proof that the requester is the current occupant. It must not disclose the password or grant access on its own.

## Requirements

### Functional Requirements

- **FR-001** — Keep the public catalog viewable without signing in. A listing link grants no private access.
- **FR-002** — Give the owner one administrator account with full portfolio
  access. Require two-factor authentication (2FA) for every administrator
  sign-in. Verify the email address and password, then require a time-based
  one-time code from the owner's authenticator app or a recovery code under
  FR-018. Accept each code only once. Verify both factors before opening
  the session or allowing any administrator action.
  Only the administrator requires 2FA. Administrator password recovery
  remains outside the scope of this feature.
- **FR-003** — Give each rentable unit a unique username at registration.
  For mini-apartments, generate it automatically from the property code and
  fixed unit number using the [003 naming rule](../003-property-management/spec.md#functional-requirements).
  Keep it unchanged across renames, password assignments and handovers.
  Allow the administrator to set the first password immediately or later.
  Occupants do not need a personal account or email address. Allow sign-out
  from the current session.
- **FR-004** — Limit a unit account to its active occupancy. Exclude payment processing, other units, prior stays and management functions, including through direct links. This feature does not decide which financial details an occupant may view.
- **FR-005** — Reject any password ever assigned to the same unit, including
  the current one and those used while vacant. This rule has no expiry and
  applies independently to each unit. Rejection leaves all state intact.
  On a successful change, invalidate the old password, end every session
  for that unit and unlink its devices from future notifications. Leave
  other units and the administrator signed in.
- **FR-006** — For an occupied unit, require the administrator to select
  “Finalizar alquiler” explicitly. Default the departure to today's date
  in the portfolio's time zone. Accept dates from the current stay's move-in
  date through today, inclusive, as defined in the
  [003 occupancy contract](../003-property-management/contracts/admin.md#occupancy).
  Reject dates outside that range before changing any records. Confirmation
  must replace the password under FR-011, apply FR-005 and close only the
  current stay with the selected date in one operation.
  Leave zero active stays. Reject a missing selection, a blank name used
  as implicit closure, or a simultaneous move-in. Cancellation, rejection
  or failure preserves the previous password, access and stay.
  If confirmation is uncertain, reload authorized access and stay history.
  Keep further changes disabled until the result is clear. Never resubmit
  automatically.
- **FR-007** — Retain dated occupancy periods, payments and other historical records for the administrator, grouped by unit. A change of password or occupant must not erase that history.
- **FR-008** — Offer the occupant option only in a vacant unit's password step.
  A nonblank name
  starts exactly one stay for that person. An empty or whitespace-only name
  leaves zero active stays. Show the resulting state before confirmation.
  Never prefill an earlier occupant's name. Keep each name with its own stay
  and use the unit username for sign-in.
- **FR-009** — Open a WhatsApp conversation from the unit sign-in help button without including credentials. After verifying the current occupant, the administrator manually sends the password obtained under FR-011. Viewing, copying and resending must not change the password, start a new stay or disconnect linked devices.
- **FR-010** — Record one outcome for each sign-in attempt attributable
  to a unit, including attempts rejected by a limit before credentials
  are checked. Keep the time, source IP address and applicable stay, if
  any. Only the administrator can review these events by unit and stay.
  Keep passwords and access codes out of history. An IP address describes
  the connection and cannot establish who used the account.
- **FR-011** — Store the current password for each unit encrypted. Keep it hidden by default. Only the signed-in administrator can reveal or copy the selected unit's current password on demand. Exclude previous passwords and the administrator's own password from this feature. Never include passwords in activity history or automatic notifications.
- **FR-012** — [Unit registration](../003-property-management/spec.md) may
  finish without a password. Until the first assignment, allow no sign-in,
  password retrieval, copying or resend. Keep the same unit and account on
  later assignment. Apply FR-008 and save the password and resulting occupancy
  together. A unit account requires an active stay to sign in or access
  occupancy records. While the unit is vacant, deny sign-in without starting
  a session or linking a device. Show “Ves al inquilino? No? ok, chau” only
  when the supplied username and password match the vacant unit's current
  credentials.
- **FR-013** — When setting or replacing a vacant unit's password with an occupant name,
  default the move-in date to today in the portfolio's time zone. Accept
  earlier dates and reject future dates. If the unit has a previous stay,
  its most recent departure is the earliest allowed date. A same-day
  arrival requires a separate confirmation after closure.
  Reject dates before that departure without changing the password, stays, sessions,
  devices or rental status. A blank name creates no stay or move-in date.
  Record the accepted date on the new stay. Access begins at confirmation
  and earlier sign-in records keep their timestamps.
- **FR-014** — Only the signed-in administrator can remotely sign out devices
  from a unit's private panel. List signed-in devices separately even when
  they share an IP address. End the selected unit's sessions on one chosen
  device or on all its devices. Reject further private requests using those
  sessions, including after an offline device reconnects. Preserve the
  password, active stay, rental status and all sessions outside the selection.
- **FR-015** — Keep a unit session active regardless of its age or inactivity,
  including across browser or installed app restarts. End it only when the
  occupant signs out of that session, the administrator selects it for
  remote sign-out under FR-014, or the stay ends under FR-006. Ending the
  stay invalidates all of the unit's sessions at confirmation.
  If the client loses its sign-in proof, require a fresh sign-in on that
  client without expiring the session on the server.
- **FR-016** — End each administrator session after 60 consecutive minutes of
  inactivity. Count from successful sign-in or the last deliberate action by
  the administrator in that session, whichever is later. Automatic refreshes
  do not reset the hour. At expiry, hide private content and reject further
  private requests using that session. Require a new sign-in under FR-002.
  Leave unit sessions unchanged.
- **FR-017** — Show an anti-bot check only on the administrator and unit
  sign-in forms. Require successful verification for every new sign-in,
  including direct requests. Passing the check grants no privileges and
  cannot satisfy the administrator's second factor. If verification is
  unavailable, block new sign-ins, explain the temporary interruption and
  offer a retry. Keep public listings and existing sessions independent of
  this check. Enforce account, stay, expiry and revocation rules on every
  private request, including during an outage.
- **FR-018** — Give the owner 10 distinct single-use recovery codes at
  initial authenticator setup. If the owner loses access to the app, allow
  one unused recovery code in place of the authenticator code. Require
  the same anti-bot check, email and password. Consume the recovery code
  on successful sign-in. Confirm the replacement in one operation that
  activates the new authenticator, invalidates the previous authenticator
  and all previous recovery codes, and automatically issues 10 new,
  distinct single-use codes. A cancelled or failed replacement preserves
  the existing authenticator and the remaining unused codes.
  Recovery codes cannot reset the administrator's password.
- **FR-019** — Temporarily limit new sign-ins by account and source address.
  Count password failures separately for each account. Share one additional
  failure limit across the owner's authenticator and recovery codes, even
  across fresh attempts. Show when to retry. Blocked requests cannot extend
  the penalty, spend a recovery code or end existing sessions. A service
  outage does not count as a wrong password or factor. Keep the public
  catalog available.

### Key Entities

| Term | Meaning |
| --- | --- |
| Administrator | The owner with full access to the portfolio. |
| Administrator session | Access granted after both factors succeed, with inactivity measured separately for each session. |
| Recovery code | A single-use backup for the administrator's authenticator code. |
| Rental unit | An independently rented room, apartment, studio or house. |
| Unit account | A stable username associated with one rental unit. |
| Occupancy | One period for a named occupant of a unit, with a start and an optional end. |
| Unit session | Access granted by a successful unit sign-in on a device for the current stay. |
| Linked device | A device associated with a unit for the current occupancy. |
| Unit history | The administrator's chronological view of occupancies and their records. |
| Sign-in event | One access attempt with its time, unit, applicable occupancy, source IP address and outcome. |

## Success Criteria

### Measurable Outcomes

- **SC-001** — All acceptance scenarios across the five stories yield the same results in a browser and the installed app. No private data crosses unit or occupancy boundaries.
- **SC-002** — Ending the stay for 101 closes exactly one stay, creates zero
  new stays and leaves zero previously linked devices connected to 101. The
  third device keeps access to 102. The former password fails. In Story 2,
  scenarios 1 and 10, reopening the histories shows 2026-12-16 and 2026-12-12
  respectively. Both changes revoke access at confirmation on 2026-12-16.
- **SC-003** — After the handover, the administrator can distinguish both stays and verify the earlier records. The new occupant sees zero records from the earlier stay.
- **SC-004** — In Story 3, scenario 3, the incoming name starts blank. The new occupant sees zero references to Alex and signs in with the unchanged unit username.
- **SC-005** — Two successful sign-ins and one failed attempt for 101 produce three distinct events with the correct outcomes, even from one IP address. Only the administrator can review them, including after a handover.
  In Story 4, scenario 7, six submissions produce exactly six events for
  101, including one rate-limit outcome. The blocked attempt creates no
  session or device link. The sign-in to 102 has its own event.
- **SC-006** — One WhatsApp exchange enables two successful sign-ins separated by sign-out, with no new occupancy and no forced sign-out of the already linked phone. The password stops working at the next password change, including a move-out.
- **SC-007** — For two units with different passwords, the administrator can reveal and copy the correct value for each. After a handover, only the replacement is retrievable for that unit. Neither unit account, a visitor nor a signed-out administrator can retrieve any password. Stored unit passwords are encrypted and zero passwords appear in the activity history, automatic notifications or initial help request.
- **SC-008** — In Story 2, scenarios 4 and 7, rejected, cancelled and failed
  changes leave all prior state intact. Scenario 5 keeps zero active stays.
  The separate move-in in scenario 6 creates exactly one new stay.
  In scenarios 14–15, reusing any earlier password creates zero stays or
  credential changes. Losing a successful departure response results in
  one closure, one password change and zero automatic resubmissions.
- **SC-009** — In Story 2, scenario 8, before first assignment 101 has zero
  successful sign-ins and no retrievable password, including by direct request.
  After assignment both accounts keep their usernames. There is one active
  stay and zero ended stays across both units.
- **SC-010** — Reopening the two stays in Story 2, scenario 9 shows 2026-12-16
  for Alex and 2026-12-05 for Sam. Both password assignments occurred on
  2026-12-16. Resending either password preserves both move-in dates.
- **SC-011** — In Story 2, scenario 11, the rejected attempt leaves zero
  active stays. The password set at closure remains unchanged and cannot
  grant access while the unit is vacant. After correction,
  exactly one stay has ended and one is active. Both boundary dates are
  2026-12-12. Sam has access to zero records from Alex's stay.
- **SC-012** — In Story 2, scenario 12, both vacancy cases produce the
  exact message in FR-012, zero new sessions and zero new device links.
  The old password in scenario 2 never triggers this message.
- **SC-013** — In Story 4, scenarios 4 and 5, exactly one and zero of the
  two original sessions for 101 retain access, respectively. The administrator
  and 102 stay signed in. Unit 101 keeps its password, the same active stay
  and its occupied status. In scenario 6, zero sessions end.
- **SC-014** — In Story 1, scenario 6, reopening after 120 inactive days
  requires zero additional sign-ins in both the browser and the installed app.
  After occupant sign-out, administrator sign-out of the device (Story 4,
  scenarios 4–5) or stay closure (Story 2, scenario 1), the previous session
  grants access to zero private records, starting with the next request.
  With proof renewed before its original expiry, the same session still
  works after that date. Loss or expiry of local proof grants zero access
  without fresh authentication and causes zero server-side revocations.
- **SC-015** — In Story 1, scenarios 2 and 7, successful verification of both
  factors grants access to both units. When using the authenticator app,
  a missing, incorrect, expired or reused code creates zero administrator
  sessions and reveals zero passwords.
- **SC-016** — In Story 1, scenario 8, access lasts through 59 minutes and
  59 seconds of inactivity. At 60 minutes the panel displays no private
  details, the expired session authorizes zero direct requests and both
  unit sessions remain active. Access resumes only after both factors succeed.
- **SC-017** — In Story 1, scenarios 1–3 and 9–11, both sign-in forms show
  the anti-bot check. Unit sign-in requires no second factor. Missing,
  failed or unavailable verification creates zero sessions and zero device
  links. During an outage, the administrator session still expires after
  60 minutes of inactivity and unit 101 stays signed in. Visitors can open
  the listing without an account or anti-bot check and receive zero private
  records. After recovery, both valid sign-in attempts succeed on retry.
- **SC-018** — In Story 2, scenarios 1 and 13, both boundary dates are valid.
  The two out-of-range attempts end zero stays, change zero passwords,
  revoke zero sessions or device links and leave the listing unchanged.
- **SC-019** — In Story 1, scenarios 12–15, initial setup and each confirmed
  replacement issue exactly 10 distinct, fresh recovery codes. Each code
  can authorize at most one sign-in.
  Invalid or reused codes, missing or incorrect passwords and failed
  anti-bot checks grant zero sessions. After replacement, zero previous
  recovery codes work and only the new authenticator is valid. In scenario
  15, exactly nine original codes and zero new codes remain usable.
- **SC-020** — Under the default limits, five wrong passwords for one account
  or five combined second-factor failures within 15 minutes prevent further
  checks of that kind for 15 minutes from the fifth failure (Stories 1.16
  and 4.7). The first eligible retry at the deadline is allowed. In a
  separate test below the account limits, one address can submit 60 sign-in
  or factor requests in a rolling minute. The 61st waits until capacity
  returns. The source limit leaves other addresses and existing sessions unaffected.

## Assumptions

- Cloudflare Turnstile on the free plan is the only Cloudflare service in
  scope. It supplies the sign-in check in FR-017.
- WhatsApp is a manual contact channel for sign-in help. Notification delivery is
  outside the sign-in flow.
- The owner and unit accounts are the current scope. A later specification can define
  whether occupants see their own outstanding balance and partial payments, and which
  information the owner or future collaborators can access. This draft grants no
  additional access to financial records.
- All examples use fictional data. The unit registry must distinguish independently rented spaces.
