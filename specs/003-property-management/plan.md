# Implementation plan — Property and mini-apartment management

**Feature** `003-property-management` · **Date** 2026-12-16 · **Status** Proposed
**Git branch at planning time** `codex/shared-water` · **Spec Kit feature key** `003-property-management`
**Input** [Feature specification](spec.md) · [Constitution v4.0.0](../../.specify/memory/constitution.md)

## Summary

Build a private property registry and a public, read-only catalog in the same
application. The owner registers a mini-apartment without media, assigns its
fixed number and chooses its name, features and tag versions. A separate
publication action selects the fields visitors may see and requires one photo.
A completed interactive 3D tour can take the main gallery position later
without changing the QR destination. A published listing displays a live
rental label derived from the unit's current occupancy.

The [current backend](../../backend/internal/water/application/preview.go) implements
the shared water preview. The 002 identity adapter, database adapters, public API,
frontend and tour viewer are planned dependencies. This document describes design
and validation. It does not claim they already run.

## Technical context

| Area | Proposed baseline |
| --- | --- |
| Language and platform | Go 1.22 module baseline, React 19 with TypeScript and Vite, PostgreSQL 17 baseline. Use a supported toolchain and lock compatible patch releases during implementation. |
| Application | One Go HTTP service, one same-origin PWA. Distinct administrator and visitor routes. Unit access remains with 002. |
| Dependencies | Standard Go HTTP, pgx, OpenStreetMap data, Leaflet, a Nominatim reverse lookup adapter and Three.js with GLTFLoader. [Decisions and alternatives](research.md). |
| Storage | Relational records with constrained tag revisions. Bounded JSONB public projection. Private persistent media volume behind a port. [Data model](data-model.md). |
| Testing | Go table-driven domain and use-case tests, HTTP handler tests, isolated PostgreSQL integration tests, Vitest, Playwright and phone checks. [Validation guide](quickstart.md). |
| Target | Mobile and desktop browsers, installed PWA, QR entry without installation. WebGL 2 for the interactive viewer. Keep ordinary media usable if it fails. |
| Scale | One owner, multiple properties and independently managed units. Four units at Casa Norte and one at Casa Sur form a test fixture, not a capacity limit. |
| Performance goals | No model or video-body request on initial listing load. Load the viewer on activation. One explicit lookup per completed pin move. Read one published projection and its selected assets without fetching private histories. Verify with request traces. |
| Constraints | Synthetic fixtures only. No anonymous write paths, automatic publication, external map calls in tests, in-app 3D reconstruction, pricing, billing changes or new access roles. |

## Constitution check

The pre-design review checked the proposed boundaries against all six principles.
The post-design review concerns the documents. Runtime proof belongs to implementation.

| Principle | Before research | After design and required evidence |
| --- | --- | --- |
| I. One owner | One portfolio, stable unit identity | Scoped unique number and durable ID. Reopen cases and cross-property duplicates in US1. |
| II. Private operations | 002 supplies the administrator and unit boundaries | Authorize each private request. Public snapshots and direct media checks exclude unselected fields, accounts and stays. Test US2 and US3 plus the 002 regression suite. |
| III. Hexagonal architecture | Go owns rules and defines ports | Pure domain, application-owned interfaces and inward dependencies. HTTP, PostgreSQL, geocoding and media are replaceable adapters. |
| IV. Explainable charges | No allocation changes | Read-only registry bridge to 001. No fees from tags or occupancy edits. Partial periods and residual cents remain unresolved in 001. |
| V. Examples first | Use the 41 scenarios in the five stories | Record a failing deterministic case for each rule before implementing it. Check outputs and persisted side effects, then refactor. |
| VI. PWA | QR opens a browser route without sign-in | Test mobile browser and installed PWA for the same selection, access denial and interactive path. |

No constitutional exception is required. The real 002 implementation is required
for integrated account and handover validation. Its absence cannot be bypassed by
trusting an account ID from the client.

## Project structure

### Documentation

| Artifact | Purpose |
| --- | --- |
| [spec.md](spec.md) | Business rules, examples and measurable outcomes |
| [research.md](research.md) | Phase 0 decisions, alternatives and references |
| [data-model.md](data-model.md) | Phase 1 ownership, constraints and transitions |
| [contracts/admin.md](contracts/admin.md) | Private operations and publication commands |
| [contracts/catalog.md](contracts/catalog.md) | Anonymous reads, asset protection and 3D navigation |
| [quickstart.md](quickstart.md) | Existing checks and planned acceptance runs |

### Source layout

Only `backend/go.mod` and the water packages below are present today.
The other paths are proposed locations for the implementation phase.

```text
backend/
  go.mod
  cmd/server/                       composition root and configuration
  internal/
    water/{application,domain}/     existing preview and UnitRegistry port
    portfolio/{application,domain}/ properties, unit identity, layout, tag versions
    catalog/{application,domain}/   selection, publication and public reads
    media/{application,domain}/     file eligibility and tour navigation
    adapters/
      http/{admin,public}/          separate request and response types
      postgres/                     transactions, registry, selected projections
      identity/                     bridge to 002
      geocoding/                    provider mapping
      storage/                      private files and validated derivatives
  migrations/                       forward schema changes and integrity checks
frontend/
  src/{admin,catalog,viewer}/        owner forms, public gallery, lazy 3D viewer
  src/{api,pwa}/                     typed clients, manifest and cache policy
  tests/e2e/                        browser, direct-request and QR scenarios
```

### Boundaries and delivery order

1. **Registry and identity seam.** Start with the property and unit domain and
   deterministic in-memory ports. The PostgreSQL adapter implements the existing
   `UnitRegistry.UnitIDs(ctx, propertyID)` interface. Reserve the unit number and
   provision its account in one transaction. Keep tenant input out of the
   registry. Delegate the first password and subsequent changes to 002.
   The [identity specification](../002-identity-access/spec.md)
   owns the sign-in and handover semantics. Use an isolated fake only for early tests.
2. **Property and unit editing.** Connect the pin lookup, optional façade, editable
   address, layout and versioned assignments. Enforce every invariant through
   exported Go use cases and database constraints before exposing private forms.
3. **Publication and media.** Validate private assets and show the administrator
   the selected fields and media as visitors will see them. Keep the current
   revision live during editing and review. On explicit confirmation, recheck
   the preview and required photo, then replace the revision atomically under
   the same public ID. Combine that revision with the current rental status
   on each read. Check the visitor and both unit accounts against management
   and direct asset routes.
4. **Tour and PWA.** Exercise the prepared model early with a synthetic phone
   walkthrough. Integrate interactive room movement, gallery ordering and QR
   routing. Finish with browser, installed-app and 001/002 regression checks.

### OpenStreetMap and address lookup

Use OpenStreetMap data for the owner map, the optional published map and
address suggestions. Render maps with Leaflet and keep the linked credit
[© OpenStreetMap contributors](https://www.openstreetmap.org/copyright)
visible in the browser and installed PWA.

On pin placement or drag end, send one authenticated
[address lookup](contracts/admin.md) to the Go service. The adapter calls
Nominatim with the chosen coordinates and maps only the fields it can identify
for Peru. A nearby result supplies editable text. It never moves the pin.
Keep manual completion available when the lookup is partial or unavailable.
Typing, saving, reopening and viewing a listing trigger no reverse lookup.

The [reference deployment](research.md#3-keep-the-selected-pin-authoritative)
uses privately served regional tiles and Nominatim. Configure these sources
independently. Do not send private pins to public fallback services. The public
map uses the exact saved pin only when the owner has published it.

### Property codes

At property registration, validate the required fields, then allocate the next
portfolio number and insert the property in one transaction. Format the number
in Go as `PROP` followed by at least three decimal digits. The first code is
`PROP001` and `PROP999` is followed by `PROP1000`. Return the code on successful
commit. Renaming a property or creating a unit never advances the counter.

Complete property registration independently of unit registration. Show
properties with zero units in the portfolio and let the administrator add
the first unit from the saved property later. Only unit registration invokes
the 002 account provisioner. A failed first unit registration leaves the
previously saved property and its code available for retry.

For [property renames](contracts/admin.md#property-and-unit-operations),
authorize the administrator, resolve the property by its immutable ID and
reuse the registration rule for a nonblank name. Update only that name.
Keep account provisioning and publication outside the rename operation.
When a listing selects the property name, resolve it again at confirmation.
A changed name invalidates that preview. Each published revision retains
its approved wording until the owner confirms a fresh preview for that listing.

### Unit usernames

During registration, 003 resolves the selected property's unique, stable code
and passes it with the fixed unit number and unit ID to 002. The account
provisioner generates the username once. Append `-DEP` followed by the number
padded to a minimum of two decimal digits. For example, property `PROP001`
and unit 4 yield `PROP001-DEP04`. Unit 101 yields `PROP001-DEP101`.
Use the unit ID for internal links. An edit to a display name never regenerates
the username.

### Occupancy and public status

Commit the space and its unit account before the optional
[002 password step](../002-identity-access/spec.md). The owner can finish
registration immediately and return to the same unit later. Until assignment,
show “Libre” and offer to set the first password. Keep credential setup private.
The absence of a password has no effect on the photo requirement for publication.

For a vacant unit, offer the occupant option on first password assignment or
replacement. Start the incoming name field empty. Show the resulting state
before confirming the password. Trim surrounding whitespace. A blank name
means “Libre” and a name starts one stay. Never create an unnamed stay.

When a nonblank name is entered, prefill the move-in date using the portfolio's
local calendar. Use `America/Lima` as the working time zone for this installation.
Use an injectable clock for the default and server-side date validation.
Preserve a manually selected earlier date through confirmation. Clear the
draft date if the name is cleared. Store the date with the new stay under 002.
The actual credential change, device revocation and audit times remain tied
to confirmation. An earlier move-in does not change issued charges.

For an occupied unit, present “Finalizar alquiler” as an unselected action.
Selecting it suggests today's date using the same `America/Lima` clock as
move-in. The owner may enter an earlier departure before confirming. Accept
dates from the start of the current stay through today, inclusive. Save the
confirmed date with the stay. The catalog changes to “Libre” and prior access
ends at confirmation. Preserve actual audit timestamps and issued charges.

Omit incoming name and move-in fields. The 002 operation checks the current
stay at confirmation. Reject a missing selection, a stale stay or any combined
move-out and move-in before making changes. Close only the selected stay,
replace the password, revoke old sessions and unlink devices atomically.
Cancellation or failure leaves all prior state intact. Viewing, copying or
resending the existing password bypasses the move-out operation.

During maintenance there is no active stay. In a separate password action
for a named occupant, 002 rechecks vacancy and the unit's latest confirmed
departure before saving the new password and stay together. Accept dates
from that departure through today, inclusive. For the first stay, only the
upper bound applies. Reject an invalid date before changing access or occupancy.

Closure must complete first even when the two calendar dates match.
Keep the stays distinct and preserve any intervening vacant days. Access
changes follow the order of confirmations, even for backdated arrivals.

| Before | Confirmed password action | Resulting active stays | Private label | Existing public listing |
| --- | --- | ---: | --- | --- |
| First password | Blank | 0 | Libre | Libre |
| First password | Alex | 1 new | Ocupado | Alquilado |
| Vacant | Blank | 0 | Libre | Libre |
| Vacant | Alex | 1 new | Ocupado | Alquilado |
| Occupied | Finalizar alquiler | 0 | Libre | Libre |
| Occupied | Missing closure or attempted successor | 1 unchanged | Ocupado | Alquilado |

Both the administrator preview and the public listing use one Go domain rule.
An active stay in 002 means `rented` (“Alquilado”). Its absence means `vacant`
(“Libre”), including during maintenance. The two reads have different scopes.

- **Administrator preview.** After authorization, use the selected `unit_id`
  to ask 002 whether a stay is active. This works before the first publication
  and on later previews. Previewing never creates a listing or a public ID.
- **Public listing.** Resolve only a published `public_id`. Read its confirmed
  revision and restricted occupancy projection in one database snapshot.

If occupancy is unavailable, return 503. The first successful read after a
change reflects the committed status. Keep the vacancy visible in private
history after the next move-in. Keep unpublished units and pending edits private.

### From the owner's footage to a tour

The owner records a mini-apartment with a standard phone camera in video mode.
The 360° view comes from the virtual camera in the finished model. Preparation
takes place outside the application with assistance from the agent.

For recording, walk slowly through each doorway. Keep the same features in
view from several positions and show each doorway from both sides. Avoid
filming personal documents and people.

1. Inspect the footage locally. Check room coverage, overlapping views through
   doorways, image clarity and visibility of private details. Keep real footage and
   derived frames outside the repository, test fixtures and public gallery.
2. Extract useful frames and model the visible layout in Blender using
   approximate proportions. No measurements are required. If a doorway or
   room connection is unclear, identify the missing view for a follow-up shot.
   Do not invent unseen rooms or present estimated dimensions as measured facts.
3. Prepare a self-contained GLB and navigation data in one coordinate frame.
   Place named viewpoints in the rooms and connect them along the routes
   visible in the footage. Selecting a connected point moves the camera along
   its path. Looking around rotates the camera in place. In the private preview,
   check a full 360° turn at every point, each transition and the route back to
   the entrance. Confirm the owner recognizes the rooms and their relative
   positions. Exact scale is outside the scope.
4. Use the [private media contract](contracts/admin.md) for the finished tour.
   Publication remains an explicit owner action. Incomplete coverage leaves the
   tour pending and does not block a listing with a selected photo.

### Coverage for task generation

| Work area | Requirements | Success criteria |
| --- | --- | --- |
| Registry, accounts and stays | FR-001, FR-002, FR-003, FR-004, FR-006, FR-007, FR-008, FR-021, FR-023, FR-024 | SC-001, SC-002, SC-003, SC-005, SC-006, SC-007, SC-022, SC-024, SC-025 |
| Private access and selective publication | FR-005, FR-011, FR-019, FR-020 | SC-004, SC-009, SC-016, SC-020, SC-021 |
| Pin and property details | FR-009, FR-010, FR-022 | SC-008, SC-014, SC-015, SC-023 |
| Layout and reusable tags | FR-012, FR-013, FR-014, FR-015 | SC-010, SC-011, SC-012, SC-013 |
| Gallery and 3D navigation | FR-016, FR-017, FR-018 | SC-017, SC-018, SC-019 |

## Planning handoff

The owner supplies video. GLB is the proposed output of tour preparation.
The owner reviews and confirms listing content. Rental status follows occupancy automatically.
OpenStreetMap is the chosen map data source. Private hosting is the proposed
deployment. No infrastructure has been provisioned or purchased.

Next, use `$speckit-tasks` against this feature directory, then `$speckit-analyze`
before implementation. Keep the 002 integration dependency explicit and start
with the registry tests. The task list is a separate output.
