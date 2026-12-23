<!--
Sync Impact Report
Version 3.1.0 → 4.0.0
Revised principle II (Public listings and private administration) and Verification.
Replacing an occupied unit's password requires an explicit end of stay.
Starting the next stay is a separate action after the unit becomes vacant.
No sections added or removed. No deferred placeholders. The constitution remains a draft.
-->
# Sistema de Arrendamiento Constitution

## Core Principles

### I. One owner's portfolio

Each installation manages one owner's properties. A rentable unit can be an entire house,
an apartment, a studio or a room. Keep its identity stable as occupants and leases change.
Group history by unit and distinguish each period of occupancy within that history.

### II. Public listings and private administration

A QR code directs visitors to a read-only catalog. Public responses expose only listing fields intentionally selected for publication. Tenant identities, lease terms, payment history, meter readings and internal documents stay private. Use fictional records in tests, examples and screenshots.

The current scope includes one administrator account for the owner and accounts for
rentable units. Only the administrator manages the portfolio and can review a unit's
complete history across occupancies. Any future collaborator access requires a separate
decision about what that person can see and do.

Registration reserves a unique username for each rentable unit. The administrator
can set its first password immediately or later. Until then, the unit is vacant,
sign-in is unavailable and there is no password to reveal, copy or resend.
The unit area is limited to the current stay. Occupants cannot make payments or
manage the property. Decide separately which records they may view, including
any balances and partial payments for their stay.
The backend must enforce these boundaries on every private request.

Registering a unit establishes its identity. Unit details alone never create a stay.
For a vacant unit, the administrator may set or replace the password with a
new occupant's name to begin a stay. A blank name leaves the unit vacant.
Never carry a previous name into that action.

For an occupied unit, the administrator must explicitly select “Finalizar alquiler”
to change the password. Confirming that action closes the current stay, changes
the password, ends the unit's sessions and unlinks its devices together. It leaves
the unit vacant. The same action cannot assign a successor. Preserve the unit's
username, earlier records and the interval without an occupant. A later move-in
requires a separate action on the vacant unit.

Publishing a listing includes its live rental status. Derive that status from the
presence of an active stay. A successful change updates the status on an existing
listing without a separate publication step. Never publish a private unit or other
pending edits as a side effect. Only the status is public, never the stay details.

Once assigned, store each unit's current password encrypted. Only the signed-in
administrator can reveal or copy it for the selected unit. Check access before releasing
the password. This capability excludes the administrator's own password and all previous
unit passwords. Keep passwords out of activity records and notification content.

For a forgotten password, the administrator verifies the current occupant and manually
resends the existing unit password through WhatsApp. Resending it preserves the current
stay, rental status and existing device links. Viewing, copying or resending a
password cannot start or end a stay.

Only the administrator can review a unit's sign-in history. Record the time, source
IP address and outcome of each attempt. Exclude passwords and access codes. A shared
network address cannot establish who used the account.

### III. Hexagonal architecture

Keep business rules in Go domain code. Application use cases coordinate those rules and define the ports they need. Inbound adapters translate requests into calls to the use cases. Outbound adapters implement ports for storage or external services. Dependencies point inward.

React presents the public catalog and private management views. Go owns the authoritative calculations. PostgreSQL stores persistent records through an outbound adapter. Domain tests must run without a browser, HTTP server or database.

### IV. Explainable charges

Specifications for a charge identify the period, inputs, participants and calculation. Distinguish measured consumption from shared amounts. Use exact monetary arithmetic and explicitly specify how residual amounts are assigned before posting charges. Keep an issued breakdown reproducible even if later occupancy changes.

### V. Examples before implementation

Describe observable behavior and acceptance examples in a feature specification. Flag open decisions that affect the outcome. Derive the plan and tasks from the specification. For deterministic rules, demonstrate a failing test first, implement the rule, then refactor with the test passing.

### VI. Progressive web app

Deliver every user-facing area as part of the progressive web app (PWA). This includes
the public catalog, the private management panel and the unit area. A visitor
must be able to follow a QR link in a browser without installing the app. Each area must
respect the same access rules in the browser and when launched as an installed app.

## Verification

Test business rules through their public entry points. For a change that crosses an adapter, verify the mapping at that boundary. Changes to the catalog must check which fields visitors can see. Record what was actually verified, including any missing proof.

Test a visitor, the administrator and two unit accounts. Verify isolation between units
and between successive occupancies of the same unit, including direct requests. After a
password change, verify that all previously linked devices lose access to that unit,
other units remain unaffected and the administrator can still review earlier records.
Register and reopen a unit without setting a password. Verify that it retains
its username, has no stay and grants no sign-in or password retrieval. Set the
first password later and verify the unit and account identities persist.
Test first assignment and password replacement on a vacant unit with and without
a name. For an occupied unit, reject replacement without explicit closure and
reject an attempt to assign a successor in the same operation. Verify zero
active stays during maintenance and one only after a separate move-in.
Check that only the status changes on a published listing, that a private unit
stays private and that failed changes leave credentials, stays and status intact.
Verify that the occupant can sign out and sign in again using the resent password
without requesting help a second time. Confirm that the stay and linked devices are
unchanged and that separate sign-ins from the same address remain distinguishable.
Verify that only the administrator can retrieve the selected unit's current password,
including through direct requests. Check that the stored value is encrypted and that
neither sign-in records nor the unit history contain the password.

## Governance

Review each plan against these principles. When a project decision changes, update the relevant principle, affected specifications and checks together. Use a major version for incompatible changes, a minor version for new principles and a patch version for clarifications.

**Version**: 4.0.0 | **Drafted**: 2026-12-16 | **Last Amended**: 2026-12-16
