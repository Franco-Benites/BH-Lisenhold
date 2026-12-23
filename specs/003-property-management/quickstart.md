# Validation guide — Property and mini-apartment management

[Plan](plan.md) · [Acceptance examples](spec.md) · [Admin HTTP](contracts/admin.md) · [Public catalog](contracts/catalog.md)

## Run now from the repository root

Use PowerShell, Python 3.11+ and Go compatible with [backend/go.mod](../../backend/go.mod).
These commands validate planning artifact discovery and the existing water preview.
They do not start a property service.

```powershell
python .specify/scripts/python/check_prerequisites.py --json --require-spec
Push-Location -LiteralPath backend
try {
    go test -count=1 -run '^TestPreviewBill$' ./internal/water/application
    go test -count=1 ./...
} finally {
    Pop-Location
}
```

Expect `FEATURE_DIR` to end in `specs/003-property-management`. The document
list should include research, data model, contracts and quickstart. Both Go
packages in the current water feature should pass. If another feature resolves,
inspect the checkout-local feature pointer and any shell override before proceeding.

## Implementation validation target

The following interfaces are **planned**. The current checkout has no portfolio
server, frontend or production identity adapter. Future implementation must
provide these commands and fixtures before claiming end-to-end coverage.

Use an isolated test database, a disposable private media volume, local tile and
geocoder fixtures, and synthetic 002 accounts. Never reuse an owner's database.
Integration tests must refuse a non-test database. Use the frontend toolchain
declared by the future lockfile. Run the service and PWA on one test origin using
the test runner's local server setup. Use HTTPS for physical device checks.

```powershell
Push-Location -LiteralPath backend
try {
    go test -count=1 ./internal/portfolio/... ./internal/catalog/... ./internal/media/...
    go test -count=1 -tags=integration ./...
    go test -count=1 ./...
} finally {
    Pop-Location
}
Push-Location -LiteralPath frontend
try {
    npm ci
    npm run test:unit
    npm run test:e2e
} finally {
    Pop-Location
}
```

The planned integration runner initializes the isolated schema and fixtures
and reports missing prerequisites explicitly. The planned browser runner starts
the API and PWA with the same test profile and resets fixtures between scenarios.
A skipped test or a simulated identity provider cannot establish production access
control. Repeat the authorization and handover checks with the real 002 adapter
against isolated state before release.

## Acceptance walkthrough

Use the exact values and independent starting states in the [five stories](spec.md).
The same number at two properties always refers to two different unit IDs.
Keep pin fixtures synthetic. Use two simple fictional GLB interiors with distinct
entrance and bedroom views, a connected living area and a return path.

| Check | Actions and expected result | Coverage |
| --- | --- | --- |
| Property codes | Register Casa Norte, Casa Sur and Casa Este in an empty portfolio. Verify `PROP001`, `PROP002` and `PROP003` in order. Add unit 4 to Norte, rename Casa Norte to “Residencial Norte” and reopen it. Expect the same property ID, `PROP001`, unit 4, `PROP001-DEP04`, account and history. The next property receives `PROP004`. | US1 · SC-023 |
| Property without units | Start with an empty portfolio. Save Casa Norte with the six required details and leave the form. Reopen `PROP001` and verify one property, an empty unit list and zero unit accounts, stays or listings. Add “4 — Terraza” later. Verify the same property ID and code, one unit and one account named `PROP001-DEP04`. | US1 · SC-001, SC-006 |
| Registration | Continue with units 2, 1 and 3 at Casa Norte. Register Casa Sur (`PROP002`) and add unit 1 there. Verify the five generated usernames in SC-006 without entering any. Retry Norte 1 and confirm only five accounts remain. Rename Norte 2 and verify its number, username and stays survive. | US1 · SC-001, SC-005, SC-006, SC-007 |
| First password | Save Jardín without a password. Set Patio's first password with a blank occupant name. Reopen both and verify “Libre” on each. Jardín keeps its username, denies sign-in and has no password to reveal, copy or resend. Set its first password later with “Alex”. Only Jardín becomes “Ocupado”. Expect two original accounts, one active stay, zero ended stays and no listings. | US1 · SC-022 |
| Occupancy | End unit 1's stay through 002. Check that old devices lose access while unit 2 and the administrator stay signed in. Verify zero active stays on unit 1 during maintenance. Start a new stay later and check the gap in the history. | US2 · SC-002, SC-003 |
| Move-in date | With a clock fixed at `2026-12-17T02:30:00Z` and the portfolio in `America/Lima`, enter names for two vacant units. Both dates default to 2026-12-16. Accept the first and set the second to 2026-12-05. Reopen both histories and verify the saved dates, unchanged access timestamps and absence of either date from the catalog. | US2 · SC-024 |
| Move-out date | At the same fixed instant, select “Finalizar alquiler” for two independent stays that began on 2026-12-01. Both default to 2026-12-16. Keep the first date and change the second to 2026-12-12. Reopen both histories and verify the selected dates. Both access revocations occur at confirmation. A later move-in on 2026-12-20 preserves the gap. | US2 · SC-003 |
| Same-day move-in | Use a fresh Jardín fixture. Close Alex's stay on 2026-12-12, then try 2026-12-11 for Sam. Expect rejection and zero active stays. Confirm 2026-12-12 in a separate password change. Reopen both stays and check that only Sam's is active. | US2 · SC-025 |
| Private access | Try management reads and writes directly as a visitor and as each unit. Expect 401 or 403 and zero changes. Publish only the selected fields, inspect the response, then publish the corrected pin and compare exact coordinates. | US3 · SC-004, SC-009, SC-016 |
| Review and confirm | Publish “Patio” with photo A. Save “Vista al patio” privately and preview photo B. Dismiss and reopen the preview. The QR and direct listing request still show “Patio” and A. Confirm the reviewed pair. Both now show “Vista al patio” and B under the same public ID. | US3 · SC-020 |
| Rental status | Run all six [password cases](plan.md#occupancy-and-public-status). For published units check the first read from each QR, the installed app and direct requests. Verify the label changes without republishing content. The gallery and public ID stay fixed. A private unit stays private. | US3 · SC-021 |
| Location | Move A to B. Deliver the A response late. Save and reopen B. Try each missing required field and each optional combination. Correct C to “Calle del Lago 18” and “Prado Azul” without moving it. | US4 · SC-008, SC-014, SC-015 |
| Features | Save both layouts and toggle Patio's internet tag. Reuse a custom tag at both properties. Remove one assignment, then test the separate rename fixture. Two old assignments keep revision 1, the third selects revision 2 and the public listing retains revision 1. | US5 · SC-010, SC-011, SC-012, SC-013 |
| Media and tour | Save a unit without media. Reject publication with zero photos, video only and tour only. Publish one photo. Test Patio with two photos and two videos, add its tour and reopen the same QR link. All four media items still work. | US3 · SC-018, SC-019 |
| Navigation | As a signed-out visitor, open Jardín from its QR. Select connected points along entrance → living area → bedroom → living area → entrance. At each stop, turn 360° and verify the viewpoint stays fixed until the next selection. Repeat in the installed PWA. A direct request for Patio's private tour yields 404. | US3 · SC-017 |

## OpenStreetMap and address check

Use the fictional pins from Story 4, local tiles and a stubbed lookup service.
In the browser and installed PWA, verify the OpenStreetMap credit is visible.
Place A and drag to B. Expect one lookup for A and one when the drag ends.
Deliver A last and verify B remains selected. For C, return coordinates for
a nearby feature. Correct the street and complete the district. Save and reopen
the property. The pin must still be C, with no extra lookup for typing or saving.

Repeat with no match and with a service failure. Complete all four required
fields manually. Publish only the district and verify no pin, map tile request
or reverse lookup on the visitor page. Then publish the pin and verify C
with visible attribution and zero visitor lookups. Inspect the request log
for unexpected calls to public services.

## Occupancy and publication check

For the same-day case, use a published unit and a Lima clock set to
2026-12-12. First attempt to assign Sam during Alex's closure and verify
rejection. Confirm the closure alone and check “Libre”. Try the earlier
arrival through the form and a direct request. Verify that the password set
at closure still works, sessions and linked devices are unchanged, and Alex's
departure and the listing remain intact. After the separate same-day move-in,
check “Ocupado” privately and “Alquilado” at the same QR. Sam cannot see Alex's
records. Check the two confirmation times and keep both dates private.

In a separate vacant unit, enter a name and an earlier move-in date. Clear
the name before confirming the password. Verify that no stay is created,
no date is retained and the unit remains “Libre”.

Start with published, vacant Jardín and Patio. Change Jardín's password and
enter “Alex”. Expect “Ocupado” privately and “Alquilado” publicly. View and
copy the current password. Simulate a resend and verify Alex's stay and linked
devices are unchanged. Preview a replacement photo for Jardín. Try a password
change without selecting “Finalizar alquiler”. Then try a direct request
combining closure with Sam's name. Both must leave Alex's stay, password,
devices, sessions and the public listing intact.

Select “Finalizar alquiler” and confirm the replacement password. Verify Alex's
devices lose access, the old password fails and no successor exists. Check
the original photo at the same QR. Throughout maintenance, verify “Libre”
on the listing and `vacant` in the response. Without a manual status update,
assign Sam in a separate password change several days later. Confirm “Alquilado”
and verify neither stay covers the intervening days. The pending photo
remains private. Change vacant Patio's password with a whitespace-only name
and verify zero new stays. No public response includes dates or tenant details.

Check that failed changes, cancellation and resending an existing password leave
the status intact. Reject manual status overrides. Simulate a failed occupancy
read and expect 503 for the listing. Repeat the session and device checks from
[002](../002-identity-access/spec.md) for both assigned and vacant outcomes.

## Tour preparation check

Use a synthetic walkthrough of a fictional interior that simulates standard
phone video without panoramic footage, depth data or reference measurements.
Trace the entrance, living area, bedroom and return path against the prepared
model. Accept approximate proportions when the rooms and their connections
match the footage. Verify the GLB opens without external dependencies, each
named view matches its room and the visitor can turn a full 360° at each
viewpoint. Withhold the doorway view in a second fixture and verify that the
missing connection is flagged for review. Inspect the listing and its public
requests for unintended source video, audio or private metadata. A model
export alone does not demonstrate SC-017.

## Failure and regression checks

- With the move-out fixture, attempt 2026-11-30 and 2026-12-17. Verify that
  neither attempt changes the password, stay, sessions or listing. Cancel an
  edited departure and check the same invariants. Confirm no move-out date
  appears in a public response.

- After `PROP001`, reject a supplied code and simulate a failed property insert.
  Save two properties concurrently. Verify they receive `PROP002` and
  `PROP003` in either order. Check the transition from `PROP999` to `PROP1000`.

- Check username formatting in isolation. Unit 4 at `PROP001` receives
  `PROP001-DEP04` and unit 101 receives `PROP001-DEP101`. Rename the property
  and confirm both usernames stay fixed. Reject a client-supplied username
  and check that the public listing omits the username and property code.
- Try `PATCH /api/v1/admin/properties/{property_id}` as a visitor and both
  unit accounts. Expect 401 and 403 respectively. As administrator, try a
  missing or blank name and a valid name together with a replacement code.
  Expect 422 and verify that no field changed. A name-only request succeeds
  with 200 and returns the original ID and code alongside the new name.
- Publish two listings with “Casa Norte” selected and one without the name.
  Preview the first listing, rename the property to “Residencial Norte” and
  confirm the old preview. Expect 409 `stale_preview` and unchanged public
  responses. Review again and confirm only the first listing. Its original
  QR now shows “Residencial Norte”. The second still shows “Casa Norte” and
  the third still omits the name. Check direct listing requests as well.

- Race two registrations for the same number. One succeeds, the other returns
  409. An account failure leaves no new unit or account. Separately simulate
  failure to save the first stay. Neither the password nor the stay takes
  effect. Verify the saved unit and username remain available. Retry the
  password step and verify exactly one active stay under the same account.
- Race custom renames based on one revision. Reject the stale write. A stale
  preview or failed publication must leave the prior public version intact.
- Try another unit's media ID, an unpublished model, a video range request,
  external GLB references and a corrupted upload. Expect no unauthorized bytes.
- Force a viewer failure. Photos and controls remain usable. Record it separately
  from a passing interactive run. Verify installation, touch navigation and the
  QR route on a physical phone as well as the automated mobile browser.
- Exercise [001](../001-shared-water/spec.md) against the real registry adapter.
  Select two units for 120.00 and expect 60.00 each. Reject an ID from another
  property. Verify no charge, payment or billing policy change.

Record the tested revision, environment, commands, pass/fail/skip counts and
remaining gaps. Use only synthetic screenshots and sanitized responses.
