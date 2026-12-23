# Implementation plan — Administrator and rental unit access

**Feature** `002-identity-access` · **Date** 2026-12-16 · **Status** Proposed · Phase 1 design complete
**Git branch** `codex/shared-water` · **Spec Kit feature key** `002-identity-access`
**Input** [Feature specification](spec.md) · [Constitution v4.0.0](../../.specify/memory/constitution.md)

## Summary

One owner manages the portfolio. Each rentable unit has a stable account.
A session for that account is bound to one stay. The owner can recover the
current unit password, close a stay and admit the next occupant in a separate
step. Each operation preserves the unit's history.

Identity and access belongs in the same Go service and PostgreSQL database
as the [003 registry and catalog](../003-property-management/plan.md).
Keep visitor, administrator and unit experiences in one same-origin PWA.
The existing [water preview](../../backend/internal/water/application/preview.go)
remains private to the administrator. All identity behavior below is proposed.

## Technical context

| Area | Baseline |
| --- | --- |
| Runtime and project type | Go HTTP service and React 19 PWA with TypeScript and Vite. Respect the [Go 1.22 module baseline](../../backend/go.mod) and select a supported compatible toolchain when implementing. |
| Storage | PostgreSQL 17 baseline with pgx, consistent with 003. Share a transaction for unit registration and account provisioning. |
| Dependencies | Cloudflare Turnstile Free for both sign-in forms only. Authenticator app with time-based one-time passwords (TOTP). Tailwind UI and Font Awesome for shared UI. |
| Target and scale | One owner per installation, multiple units, successive stays and several devices per unit. Browser and installed PWA on mobile and desktop. Fixture counts do not limit capacity. |
| Verification | Go domain and application tests, HTTP adapter tests, isolated PostgreSQL checks, Vitest, Playwright and real-device checks with fictional records. |
| Observable goals | Reject revoked sessions on the next private request. Expire each idle administrator session at 60 minutes. Reopen a unit session after 120 days in the specified scenario. Keep Turnstile off the path for existing sessions and QR reads. |
| Constraints | No new roles, tenant payments, financial visibility decisions, administrator password reset, automatic WhatsApp delivery or additional Cloudflare products. |

## Constitution check

The initial review and the Phase 1 design review found no exception to
[version 4.0.0](../../.specify/memory/constitution.md). The last column
records the design evidence. Runtime verification of 002 remains pending.

| Principle | Before research | After design |
| --- | --- | --- |
| I. One owner | Keep unit identity independent of occupants. | [Account and stay keys](data-model.md#ownership-and-keys) preserve a single owner, one account per unit, ordered periods and vacancy. |
| II. Public and private boundaries | Authorize each private request in Go. Keep listings public and restrict credential disclosure to the owner. | [Role and session checks](contracts/authentication.md#request-protection), [disclosure rules](contracts/unit-access.md#reveal-copy-and-help) and the [public projection](contracts/property-management.md#occupancy-and-publication) separate credentials, stays and published fields. |
| III. Hexagonal architecture | Domain rules in Go, application-owned ports, external adapters. | The [registration boundary](contracts/property-management.md#registration) keeps driver types in adapters. Domain rules use an injected clock and require no server, browser or database. |
| IV. Explainable charges | Preserve issued history and [001](../001-shared-water/spec.md). | [Dated transitions](data-model.md#credential-and-stay-transitions) preserve earlier records. Partial periods, residual cents and occupant balance visibility remain outside this design. |
| V. Examples first | Start from the five stories and 46 scenarios. | The [walkthrough](quickstart.md#acceptance-walkthrough) covers the five stories. For implementation, observe a failing test for each deterministic rule, pass it and then refactor. |
| VI. PWA | QR access must work without installation. | [PWA lifecycle](contracts/authentication.md#activity-and-pwa-lifecycle) and [cross-boundary checks](quickstart.md#cross-boundary-checks) cover browser and installed use, restoration, offline revocation and private caches. |

## Phase 0 decisions

The [research record](research.md) explains the tradeoffs and sources.
The defaults below are proposed implementation choices. The business rules
and acceptance examples remain in the [specification](spec.md).

### Sign-in and access

1. Render the same visible Turnstile widget on both sign-in forms. Go
   verifies the response once per admitted attempt. An outage interrupts
   new sign-ins only. Do not call Turnstile for private navigation or QR
   reads. Assign an attempt ID and resolve the unit before applying the
   [sign-in limits](contracts/authentication.md#sign-in-limits). Record one
   terminal event for each resolved unit attempt, including early denials.
   Only admitted attempts proceed to external verification.
2. Verify the submitted password using Argon2id. Use uniform denial for
   unknown credentials. For a unit with a matching password and no
   active stay, return only the vacancy outcome defined in FR-012.
   A unit with no password cannot reach that outcome.
3. For the owner, verify the authenticator code or one unused recovery
   code before creating a session. Keep initial setup and replacement
   separate from sign-in. A confirmed replacement retires the old factor
   and all old codes, and issues exactly ten new codes. The
   [recovery sequence](research.md#recovery-and-replacement) defines
   what survives cancellation and interrupted delivery.
4. For a unit, recheck the credential and stay under the account lock
   before creating a session and linking a device. On a concurrent
   closure, either the session precedes closure and is revoked by it,
   or the stale sign-in fails. Record separate outcomes for two clients
   behind one IP.
5. Authenticate before resource lookup. Enforce role and stay in the
   use case even for direct requests. Match the [003 admin contract](../003-property-management/contracts/admin.md)
   on same-origin writes, CSRF protection, 401 for a missing or expired
   session and 403 for a unit calling an administrator operation.

Apply independent password and owner factor limits across challenges and
a shared source limit across both forms and factor submissions. Keep
counters in PostgreSQL. Enforce the policy in Go even during a provider
outage. A rate limit returns 429 with a retry delay. A full or timed-out
Argon2id work queue returns 503. Neither consumes a factor, counts as a
credential failure or revokes existing sessions.

### Sessions, devices and credentials

| Action | Effect | What stays intact |
| --- | --- | --- |
| Occupant signs out | Revoke that session. | Other devices and the stay. |
| Owner signs out a device or all devices of unit 101 | Revoke sessions in the selected scope. Reject further requests even after an offline period. | Credential, stay, status, administrator and unit 102. |
| Owner reveals or copies the current unit password | Check the owner and selected unit, then decrypt the current value for that action. | All credentials, sessions, links and stay dates. |
| Owner manually resends a password | The help link opens WhatsApp with no secrets. The owner verifies the occupant and sends the existing password manually. | No automatic delivery, move-in or rotation. |
| Owner changes a unit password | Reject any value previously assigned to that unit. Retain only the outgoing verifier for reuse checks and save the new encrypted value and verifier atomically. Revoke all sessions and unlink devices for that unit. | Unit ID, username, earlier history and other units. |
| Owner reaches 60 minutes of inactivity | End only that administrator session, conceal private content and require both factors again. | Other sessions, including those of active tenants. |

Only the current credential can authenticate or be revealed. Compare a
proposed replacement against the current and all retired Argon2id verifiers
for that account outside the transaction. Recheck the credential version
under lock before committing. Do not read retired verifiers on sign-in.

Unit sessions have no server age or inactivity cutoff. Request a 400-day
client cookie renewed on valid use. Check 120 days of inactivity and
renewal on day 399 followed by access on day 401 in both clients. When a
cookie expires or is lost, require a fresh sign-in without revoking the
server record. A username or device link cannot substitute for the cookie.

### Coordination with 003

| Boundary | Responsibility |
| --- | --- |
| Registration | 003 passes a unit ID, property code and fixed number. 002 creates the account and stable username in the caller's transaction. For example, unit 4 at PROP001 receives `PROP001-DEP04`. An unset password has no credential record. |
| Stay and credential commands | Only 002 can assign credentials, start or close stays, revoke access and unlink devices. Use the current stay ID and credential version to reject stale commands. The [003 occupancy rules](../003-property-management/contracts/admin.md#occupancy) govern the shared UI. |
| Administrator reads | Resolve a selected unit by its private ID. Give 003 ordered stay dates, authorized record references and current occupancy. Portfolio payloads exclude passwords, factor data and session secrets. |
| Catalog reads | 003 resolves only a published public ID. Its approved snapshot gets the live status from 002. Expose `rented` or `vacant` only. A missing status lookup returns 503. A Turnstile outage alone cannot cause that lookup to fail. |

Use `America/Lima` for occupancy calendar dates and actual server instants
for access changes and audit records. Accept departures from move-in through
today. A move-in may fall between the last departure and today, inclusive.
For a first stay, reject future dates. Preserve the gap between stays.

**Example.** On December 16 the owner records Alex's December 12 departure
from occupied unit 101 using “Finalizar alquiler”. In one transaction close
that stay, replace the credential, revoke sessions and unlink devices.
Access ends on December 16 at confirmation. The listing becomes “Libre”
if published. A separate password action can start Sam's stay on December
12. Begin with an empty name. A blank name creates no stay. A confirmed
named move-in makes an existing listing “Alquilado” without exposing names,
publishing drafts or changing charges. The private label is “Ocupado”.
An invalid date or failed transaction leaves the previous state intact.

If a password confirmation reply is lost, block further changes until both
authorized access and history establish the committed state. Never replay
the command automatically. US2 tests use a history double. US3 repeats the
check with the real 002 reader. The integrated check uses the existing 003
history route once available. The double cannot establish integration.

### Shared interface and configuration

Use one React sign-in form with administrator and unit variants, shared
validation, Turnstile, failure and retry states. Keep the second-factor
step exclusive to the owner. Keep account actions, history and device
controls out of visitor views. Never use a visual route guard as the sole
access check.

Wrap Tailwind UI patterns in shared accessible form, button, dialog and
feedback components. Define variants for intent, size, disabled and pending
states. Manage focus and announce errors without exposing credentials.
Centralize color, spacing, typography, focus and state tokens. Map semantic
icon names to Font Awesome in one registry. Keep secrets out of frontend
configuration. Share typed API settings and site keys through one public
configuration module. The Go composition root owns trusted origins, time
zone, provider credentials, encryption key references and timeout defaults.
Load the [rate limits](contracts/authentication.md#sign-in-limits) and
[Argon2id capacity settings](research.md#password-work-capacity) once
in Go. Inject the clock and one shared work limiter per server process.
Keep the configured bounds and provider secrets out of public settings.

## Phase 1 design

The Phase 0 review checked the specification, research and 003 integration
against the constitution. No unresolved decision blocked design. Two
distinctions carry through all documents. Session validity on the server
is independent of cookie retention. A failed occupancy lookup is independent
of a failed Turnstile check.

| Artifact | Responsibility |
| --- | --- |
| [Data model](data-model.md) | Ownership, protected fields, validation, transitions, locking and failure outcomes. |
| [Authentication contract](contracts/authentication.md) | Sign-in, Turnstile, sessions, authenticator enrollment, replacement and recovery. |
| [Unit access contract](contracts/unit-access.md) | Credential and stay commands, disclosure, manual help, devices, audit and occupant views. |
| [Property Management ports](contracts/property-management.md) | Shared provisioning, administrator access, owner history and live public status. |
| [Validation guide](quickstart.md) | Checks available today, future test prerequisites and expected results for each scenario. |

### Owner activation and recovery storage

The [owner migration](../../backend/migrations/002_01_owner.sql) uses deferred
foreign keys so a transaction can write the owner, current authenticator and
recovery codes in separate statements. At commit, the active generation must
have slot 1. Each slot requires the next slot in the same set, with slot 10
pointing back to 1. Uniqueness per owner, generation and slot prevents a
second set. Mark spent codes with `used_at` so the set remains complete.

Initial enrollment uses a reserved owner UUID and generation zero before an
administrator exists. A pending replacement references the current factor.
On cancellation, expiry or confirmation, the writer must clear the pending
seed in the same statement as the state change. The database limits the
window to five minutes. The application checks the clock, verifies the
proof and performs the transition. Time passing alone does not update a row.

### Unit account and credential storage

The [unit account migration](../../backend/migrations/002_02_unit_accounts.sql)
reserves a unique username and a stable account for each registered unit.
The username must contain at least one non-whitespace character. On
PostgreSQL 17 with UTF-8, the check uses `pg_catalog.pg_c_utf8` for Unicode
whitespace classification only. It leaves the stored value and uniqueness
comparison unchanged.

Version zero maps to a null foreign key so registration creates no placeholder
credential. Deferred foreign keys in both directions require every positive
version to match exactly one current credential at commit, regardless of
which row the caller writes first.

An account starts at zero or, when provisioned with its first credential,
at one. Each increment must have a matching credential when constraints
are checked. With deferred checks, commit each assignment before advancing
again. This prevents gaps that could admit an invented retired verifier.

Current and retired verifiers must each contain a non-whitespace character.
Both checks use the same Unicode classification as the username and preserve
the exact verifier for reuse checks.

On replacement the caller updates the account version, replaces the current
verifier and encrypted envelope, and archives the outgoing verifier in one
transaction. With deferred checks the archive may be written before or after
the replacement. The assignment instant must be finite and strictly later than
the previous one, even for two assignments on the same calendar day.
Deferred triggers check the archive against the outgoing row and compare
the new credential with the old one for both updates and delete/insert pairs.
The append-only archive contains only the account ID, version and verifier.
T033 defines the protected values. T061 and T065 own reuse checks and the
transaction that also changes occupancy and access.

### Stays and device links

The [stay migration](../../backend/migrations/002_03_stays.sql) stores
occupancy dates in the Lima calendar and confirmation instants separately.
The start version orders stays per account, even for a same-day handover.
A partial unique index allows one open stay per account. A generated key
references the current credential version while the stay is open. At closure
the reference switches to the corresponding retired verifier. Deferred
checks allow the account, archive and stay to change in one transaction.

Each device link references the account and stay together. A partial unique
index allows one active link per handle in a stay. An additional deferred
reference to the open stay requires unlinking before the closure commits.
The original stay and link IDs remain available for history. Signing out
does not unlink a device. Session authorization is a separate check.

An unlink may occur at or before closure. Deferred triggers check both
the closing stay and newly recorded unlink times, including links inserted
with an end time. Either write may come first. If the stay is still open
when an unlink is checked, PostgreSQL writes a new version of the stay row
without changing its values. A concurrent closer using an older repeatable
read snapshot must then retry instead of missing the unlink.

The domain checks the sequence across stays and the device timestamps
against the stay interval. T061 and T065 own confirmation dates, separate
commands and the locked transition across records.

### Access persistence

The [access migration](../../backend/migrations/002_04_access.sql) keeps
attempts separate from sessions. Admission reserves the widget digest across
both roles for five minutes on the database clock. Changing attempt state
does not restart that window. T036 must clear expired reservations before
reuse and skip live reservations when deleting attempts. It serializes
admission and failure accounting using the indexed IP samples, opaque
subject and stage samples, and fixed block deadlines.

Unit sessions reference a device within its account and stay, and the
credential version that started that stay. A deferred key requires a live
link until revocation commits. Multiple sessions can share that link.
The token digest and CSRF binding are fixed for the lifetime of each
session. Renewing a unit cookie extends its browser lifetime only. A new
binding requires a new session. Only owner sessions track deliberate
activity. A replacement proof binds
to its owner session and issue time. Issuance and consumption check the
current factor generation and revocation under shared row locks. Keep each
proof until expiry so early cleanup cannot reopen its unique session slot.
T037 and the login use cases own proof of successful two-factor authentication.

Unit events retain unique attempt IDs without a foreign key to short-lived
attempts. Account and stay references remain enforced. T039 writes each
terminal outcome, including early denials. Separate descending time and ID
indexes serve account-wide and stay-filtered history.

### Verification coverage

| Scope | Requirements | Planned acceptance evidence |
| --- | --- | --- |
| Access and isolation | FR-001–004, FR-015–017, FR-019 | SC-001, SC-014–017, SC-020. QR access, private requests, unit separation, cookie renewal and loss, account and IP limits, overload, exact idle boundary, provider failure and retry. |
| Credential and stay changes | FR-005–008, FR-012–013 | SC-002–004, SC-008–012, SC-018. Provisioning rollback, per-unit reuse, lost confirmation, date boundaries, vacancy, handover, stale writes, listing privacy and existing history. |
| Help and password disclosure | FR-009, FR-011 | SC-006–007. Explicit administrator access, encrypted storage, manual resend and a second successful sign-in without assistance. |
| Audit and device control | FR-010, FR-014, FR-019 | SC-005, SC-013, SC-020. Shared IP, failed and throttled attempts, offline devices, selective and complete revocation. |
| Administrator recovery | FR-002, FR-018 | SC-015, SC-019. Ten codes, concurrent reuse, replacement, cancellation, stale confirmation and lost response. |

Go tests cover the water preview, [server configuration](quickstart.md#t012-server-configuration)
and [identity references and application ports](quickstart.md#t013-identity-references-and-application-ports).
On PostgreSQL 17, the [runner tests](quickstart.md#t014-postgresql-runner-and-transaction-binding)
check isolation and transactions. The [owner migration tests](quickstart.md#t015-owner-and-factor-migration)
check activation, enrollment and replacement, including the last accepted
TOTP step after rollback and commit. The [unit account tests](quickstart.md#t016-unit-accounts-and-credentials)
check registration, version agreement and verifier retention using the
isolated registry key.

Full schema, HTTP and PWA verification remains pending. Record registration
through the real 003 registry separately from tests using the isolated fixture.

## Project structure

The proposed implementation layout follows 003. Only the water preview and
its Go module exist in the current backend.

```text
backend/
  cmd/server/                        composition and configuration
  internal/
    identity/{domain,application}/   accounts, stays, credentials, access and ports
    adapters/
      http/{admin,unit,public}/      role-specific routes and request checks
      postgres/                      transaction scope and persistence
      identity/                      bridge used by 003
      security/                      credentials and authenticator verification
      turnstile/                     sign-in verification
  migrations/                        shared migration sequence
frontend/
  src/{admin,unit,catalog}/          separate navigation and views
  src/{api,pwa}/                     typed clients and caching policy
  src/shared/{ui,icons,theme,config}/ reusable components, variants and settings
  tests/e2e/                         browser and direct-request scenarios
```
