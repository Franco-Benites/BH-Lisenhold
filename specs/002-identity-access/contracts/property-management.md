# Identity ports for Property Management

**Proposed** · [002 plan](../plan.md) · [003 plan](../../003-property-management/plan.md) · [003 data model](../../003-property-management/data-model.md)

These are in-process boundaries within one Go service. Each consumer defines
its required port. The identity adapter translates those calls into 002 use
cases. The PostgreSQL adapter supplies repositories sharing the transaction
or read snapshot. Keep HTTP requests, SQL connections and driver types outside
the domain. No additional externally callable provisioning route is needed.

## Registration

The [003 creation operation](../../003-property-management/contracts/admin.md#property-and-unit-operations)
remains `POST /api/v1/admin/properties/{property_id}/units`.

1. Authorize the administrator. Resolve the actual property and its stable
   code, validate the fixed number and insert the unit in 003.
2. Call **ProvisionUnitAccount** with the new `unit_id`, stored
   `property_code` and fixed `unit_number` in the same transaction.
   Allocate the stable account once. Concatenate the code, `-DEP` and
   the decimal number padded to at least two digits. For `PROP001`, 4
   yields `PROP001-DEP04` and 101 yields `PROP001-DEP101`.
3. Return the account reference internally and the generated `username`
   to the registry. Commit both records before 003 returns 201. A failed
   insert, duplicate, identity outage or rollback leaves neither a partial
   unit nor an orphan account. Return the existing 003 error shape.
4. Open the [002 password step](unit-access.md#password-step) after commit
   if the owner continues. Skipping or failing this separate action leaves
   the registered unit available to reopen. Never provision another account
   on rename, deferred assignment or a retry of that step.

Use only persisted registry values. Reject attempts to inject a username,
password, occupant, date or writable occupancy through the registry. Internal
links always use `unit_id`. Neither the display name nor the public listing
identifier can select an identity account for mutation.

## Private reads and authorization

| Consumer operation | Input | Authorized output |
| --- | --- | --- |
| **RequireAdministrator** | Session proof and, for writes, the validated origin and CSRF context | Owner principal and session reference scoped to this request. Reject unauthenticated requests with 401 and unit principals with 403 before lookup. |
| **ReadUnitAccess** | Administrator and `unit_id` | Stable username and `occupancy_status` for 003. The 002 access view adds password availability and the concurrency fields for its own form. |
| **ReadUnitHistory** | Administrator and `unit_id` | Ordered stays with `stay_id`, `occupant_name`, `move_in_date` and nullable `move_out_date`. The authorized history can join record references by unit and stay. No current stay during vacancy. |
| **ResolveCurrentStay** | Verified unit session | Only the session's own account and active stay. Internal scope for new private reads. This operation grants no financial permissions. |

003 owns `GET /api/v1/admin/units/{unit_id}/history`. Keep same-day stays
distinct and preserve periods without an occupant. Return saved dates only
in administrator history. The [002 event list](unit-access.md#devices-and-audit)
uses the same stay IDs. Do not merge sign-in evidence, payment records or
messages into a public payload. Keep all portfolio reads free of passwords,
factor material and session secrets.

Use the same authorization boundary for 003 private media, map requests,
preview and publication, and for the [001 administrator preview](../../001-shared-water/spec.md).
A selected participant in a water bill gains no access to the preview.
Identity neither computes charges nor selects water participants.

## Occupancy and publication

**ReadOccupancy** returns only whether a resolved unit has an open stay.
Provide the lookup in the caller's read snapshot. Registration guarantees
that an account exists. Treat a missing account or failed identity lookup
as unavailable, never as a vacancy.

| Confirmed identity state | Administrator `occupancy_status` | Listing `rental_status` |
| --- | --- | --- |
| No open stay, with or without a password | `vacant` (“Libre”) | `vacant` (“Libre”) |
| Exactly one open stay | `occupied` (“Ocupado”) | `rented` (“Alquilado”) |

- **Administrator preview.** After authorization resolve the selected
  `unit_id`, including an unpublished unit. An unavailable status gives 503
  `identity_unavailable` without a preview token or new public ID.
- **Visitor.** Only 003 resolves a published `public_id` for the
  [catalog](../../003-property-management/contracts/catalog.md). Fetch the
  approved revision and restricted occupancy projection together. The
  anonymous projection receives the public status alone from identity.
  An unavailable status gives 503. An unpublished unit remains private.
- **After a change.** The first successful read after commit shows the new
  status. A failed operation changes nothing. A password action cannot
  publish a unit, reveal names or dates, approve edits, replace media or
  change a QR destination. A Turnstile outage alone never participates
  in this lookup.

## Failure and conflict mapping

Pass the expected stay and credential version through 002 commands.
A rejected mutation preserves credentials, links, sessions, occupancy and
the public projection. Use the [002 error contract](unit-access.md#additional-failures)
for the password step and the existing [003 contract](../../003-property-management/contracts/admin.md)
for registration, histories and publication. If a commit outcome is unknown,
read the authoritative state before any retry. Never infer success from an
optimistic label in the PWA.
