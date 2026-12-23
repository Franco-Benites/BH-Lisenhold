# Administrator HTTP contract

**Proposed** · [Data model](../data-model.md) · [Public reads](catalog.md)

All paths below are relative to `/api/v1/admin`. Use JSON with snake_case fields
unless a row specifies multipart data. IDs are opaque strings. Examples use
fictional identifiers. Require a valid [002 administrator session](../../002-identity-access/spec.md)
before looking up any requested record, including media and map requests.
Use its same-origin session and CSRF protections for writes. A missing session
returns 401, a unit account returns 403. Disable caching of private responses.
Never return passwords, tokens or storage paths in portfolio records or logs.

## Property and unit operations

| Method and path | Request | Success |
| --- | --- | --- |
| `POST /locations/reverse` | `pin` with decimal `latitude` and `longitude` | 200 with available `street_address`, `district`, `province`, `department` and `missing_fields`. No property writes. |
| `POST /properties` | Name, pin, all four address strings, optional `reference` | 201 with property ID, `property_code` and confirmed values. |
| `GET /properties` | None | 200 with property IDs, codes, names and distinct unit counts, including properties with a count of zero. |
| `GET /properties/{property_id}` | None | 200 with property details including `property_code` and only this property's units, numbers and names. Return an empty unit list before the first registration. |
| `PATCH /properties/{property_id}` | Only `name`, a required nonblank string | 200 with the unchanged `property_id` and `property_code` and the saved `name`. |
| `PUT /properties/{property_id}/facade` | `asset_id` of a ready photo owned by this property | 200 with the selected façade. Upload after initial registration when needed. |
| `POST /properties/{property_id}/units` | `unit_number`, optional `name` and `bedroom_count` | 201 with unit ID, property ID, fixed number, unit name and stable username. No media or password required. |
| `GET /units/{unit_id}` | None | 200 with the selected unit, generated `username`, bedroom count, assigned tag revisions and private media summaries. |
| `PATCH /units/{unit_id}` | Only `name` and/or `bedroom_count` | 200 with saved fields. Reject number, property, account or occupancy edits. |
| `GET /units/{unit_id}/history` | None | 200 with the unit ID and ordered periods supplied by 002, including dates and authorized record references. No active stay for a vacant unit. |

Property creation assigns the next `property_code` automatically, beginning
with `PROP001`. Reject a supplied code with 422 `invalid_selection`. No
property edit can replace the code. Return it in private property responses.

`POST /properties` succeeds without unit data. It creates no unit, unit
account, stay or listing. The administrator can later use
`POST /properties/{property_id}/units` with the saved property ID. The
first successful unit registration changes the count from zero to one
and keeps the original property ID and code.

To rename Casa Norte, send `{"name":"Residencial Norte"}` to
`PATCH /properties/{property_id}`. Authorize the administrator before looking
up the property. Return 404 if it does not exist. Return 422 `required_fields`
for a missing, null or blank name and 422 `invalid_selection` for a non-string
value other than null or for extra fields, including `property_code`.
Reject the entire edit on failure, even when the supplied name is valid.

Only the private property name changes. Preserve the code counter, location,
façade, units, accounts and histories. A preview that selects the property
name now displays “Residencial Norte”. An older preview that included
“Casa Norte” requires a fresh review on confirmation (409 `stale_preview`).
Only explicit confirmation updates the selected listing at its existing QR.

Unit registration uses the property identified by the route. The server
generates `username` from its stored code and the submitted `unit_number`.
For `PROP001` and 4, return `PROP001-DEP04`. Reject attempts to override
the code or username in the unit request.

Placing the pin or finishing a drag starts one lookup. Send only coordinates
and lookup options to the configured Nominatim service. Never replace the
selected pin with a returned feature's coordinates. Ignore late results and
preserve manual edits made while waiting. A partial match returns 200 with
the missing fields listed. A successful lookup with no match leaves all
four fields available for manual entry. On 503 keep the pin and allow manual
completion. Treat zero-valued coordinates as present. Typing or saving an
address makes no additional lookup.
If an optional façade fails after registration, show that the property was saved
and offer to retry the photo against the same property.

## Tags and assignment

| Method and path | Request | Success |
| --- | --- | --- |
| `GET /tags` | None | 200 with predefined and custom choices, each with `tag_id`, `kind`, `revision` and `wording`. |
| `POST /tags` | `wording` | 201 with a new custom tag at revision 1, initially unassigned. |
| `POST /tags/{tag_id}/versions` | `wording`, `expected_revision` | 201 with the next revision of a custom tag. |
| `GET /tags/{tag_id}/versions` | None | 200 with the ordered wording history, oldest first. |
| `PUT /units/{unit_id}/tags/{tag_id}` | Explicit `revision` | 200 with this unit's selection. Repeating it creates no duplicate. |
| `DELETE /units/{unit_id}/tags/{tag_id}` | None | 204 removes this assignment only. |

A missing or mismatched revision is invalid. Renaming has no effect on existing
assignments or published listings. A custom version history never leaves this area.

## Occupancy

The unit creation and editing requests accept no password, occupant name or
assignment. The `name` field identifies the mini-apartment. After a 201 response
the owner can finish or use the [002 password step](../../002-identity-access/spec.md).
Offer that same step later on the saved unit. Until assignment the administrator
can set the first password but cannot reveal, copy or resend one. Keep this
information out of public responses. Accept an incoming name only in the
password step for a vacant unit. A blank name keeps that unit vacant.

For an occupied unit, the owner must explicitly select “Finalizar alquiler”
in the 002 password step. Reject implicit closure and any request to combine
closure with an incoming name or move-in date. Verify that the selected stay
is still current. A successful closure leaves zero active stays until a
separate move-in. A rejected request leaves the account and stay unchanged.

On selecting “Finalizar alquiler”, prefill `move_out_date` with today's local
date. Accept the actual date in `YYYY-MM-DD` form, from the current stay's
move-in date through today. Return the saved date only in the administrator's
stay history. Invalid dates leave the password, access, stay and listing intact.

For a named occupant, the 002 password step proposes today's local date
and accepts `move_in_date` in `YYYY-MM-DD` form through today. If the unit
has a previous stay, use its latest confirmed departure as the inclusive
lower bound. Allow the same date only in a separate request after closure.
Check this on the server, including for direct requests. Reject earlier
dates without changing the password, sessions, linked devices, stays or listing.
Clearing the name also clears the proposed date. Return the saved date in
the administrator's unit history. Exclude it from property and unit edits,
public responses and publication selections.

Unit details expose read-only `occupancy_status` as `occupied` (“Ocupado”) or
`vacant` (“Libre”). A confirmed password action updates occupancy and the label
on existing listings in the same operation. No follow-up listing request is
required. Reject direct attempts to edit occupancy through the unit form.

## Private media

Upload via `POST /properties/{property_id}/media` for a façade photo or
`POST /units/{unit_id}/media` for a unit photo, video or tour. Send multipart
`kind` and `file`. A tour also carries `navigation` describing its entrance,
views and connected paths. Both the model and navigation come from
[tour preparation](../plan.md#from-the-owners-footage-to-a-tour). A gallery
video is a separate asset. Uploading a tour never publishes its source footage.

- Initial supported inputs are JPEG/PNG photos, browser-playable MP4 video and
  self-contained GLB. Treat these formats as adapter choices. Inspect content and
  reject external scene references, invalid navigation and mismatched file types.
- Return 201 with `asset_id`, `kind` and `state` once ready. Synchronous validation
  keeps staging private. Return 413 for the configured size ceiling, 415 for an
  unsupported format and 422 for unusable content. Never make failed files selectable.
- `GET /media/{asset_id}` is an authenticated preview of ready content. An asset
  can be ready and still private. It has no public link until selected for publication.

## Preview and publication

`POST /units/{unit_id}/listing/preview` resolves a selection without writing a listing.
`PUT /units/{unit_id}/listing` publishes the same selection with the returned
`preview_token`. The token binds the target, current publication revision, selected
values and media identities. Compare it with the newly resolved values within the
transaction. It grants no access on its own.

Example selection for a district-only location and a unit photograph.

```json
{
  "property_fields": ["district"],
  "unit_fields": ["name", "bedroom_count"],
  "tag_ids": ["bike"],
  "gallery": ["photo-living-area"]
}
```

- Property selections can include `name`, `street_address`, `district`, `province`,
  `department`, `reference`, `pin` and `facade`. Selecting the pin uses its exact
  coordinates. Unit selections are `name`, `unit_number` and `bedroom_count`.
  Keep property and unit namespaces separate. Reject unknown selectors.
- Resolve only assigned tags and ready media belonging to this unit or its
  selected property façade. A selected façade is a single photo wherever
  referenced. Require at least one selected photo on every publication.
- Preview returns 200 with the proposed public representation, its token and any
  publication blockers. The owner can preview an incomplete selection.
- After administrator authorization, check the route's `unit_id` with
  [002](../../002-identity-access/spec.md), even before first publication.
  The preview neither requires nor allocates a `public_id`. Return read-only
  `rental_status` as `rented` (“Alquilado”) for an active stay or `vacant`
  (“Libre”) otherwise. Omit occupant details and stay dates. If 002 cannot
  determine occupancy, return 503 `identity_unavailable` without a preview token.
- Explain that the label follows committed occupancy changes automatically.
  Reject a client-supplied status with 422 `invalid_selection`. Exclude the
  live label from the preview token and stored revision. Confirming an older
  preview cannot overwrite a more recent occupancy change.
- Display the proposed listing privately. Saving or dismissing the preview
  must never submit the publication request. Send it only when the owner
  explicitly confirms the reviewed version. On `stale_preview`, show a fresh
  preview and require confirmation again. Never retry with new values silently.
- First publish returns 201. Replacement returns 200 with the same `public_id`
  and new revision. With a selected tour it leads the gallery. Without one, the
  gallery contains only the remaining selected items. No automatic publication.

## Errors

Errors use `{"code":"photo_required","fields":["gallery"]}`. Codes are stable,
while the interface supplies localized explanations. Never echo credentials,
provider payloads or internal exception details.

| Status | Examples | Effect |
| --- | --- | --- |
| 400 / 404 | Malformed request or missing resource after authorization | No writes. |
| 409 | `unit_number_taken`, `stale_tag_revision`, `stale_preview` | Identify the conflict and refresh the affected form. Preserve existing records. |
| 422 | `required_fields`, `invalid_pin`, `fixed_unit_number`, `invalid_selection`, `photo_required` | Identify affected fields. Preserve private edits and the last successful publication. |
| 503 | `lookup_unavailable`, `identity_unavailable`, `storage_unavailable` | Offer manual address entry for a failed lookup. Roll back an incomplete unit/account operation. Keep failed uploads private. |
