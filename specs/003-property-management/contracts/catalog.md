# Public catalog and tour contract

**Proposed** · [Publication commands](admin.md) · [Data model](../data-model.md)

A listing QR opens `/l/{public_id}` in the React PWA. The browser resolves the
same listing with or without installation. The public route requires no account,
carries no private credentials and never reuses the administrator's serializer.

## Read operations

| Request | Observable result |
| --- | --- |
| `GET /api/v1/catalog/listings/{public_id}` | 200 for the current published revision. Return the live rental status alongside the approved property fields, unit fields, tag wording and gallery. |
| `GET /api/v1/catalog/listings/{public_id}/media/{media_id}` | 200 for the selected asset's safe derivative. Support valid video range requests with 206 and the same access check. |
| `GET /api/v1/catalog/listings/{public_id}/media/{media_id}/navigation` | 200 only for a selected tour. Return entry key, named views and connected camera paths for that tour. |

A nonexistent listing, a private asset, a stale media URL, an asset borrowed
from another listing and an unpublished tour all produce 404 with the same
`{"code":"not_found"}` body. Apply membership checks before sending headers,
bytes, range responses or navigation data. Reject writes on public routes.
Do not expose raw files, local paths or listing-revision enumeration.

Example response for the [administrator selection](admin.md). The example
identifiers are synthetic. Optional unselected fields are absent.

```json
{
  "public_id": "sample-patio",
  "property": { "district": "Prado Azul" },
  "unit": { "name": "Patio", "bedroom_count": 1 },
  "rental_status": "rented",
  "tags": ["Espacio para bicicletas"],
  "gallery": [
    {
      "kind": "photo",
      "url": "/api/v1/catalog/listings/sample-patio/media/public-photo-1"
    }
  ]
}
```

The example omits the pin, full address, reference and tag history. Private IDs,
the property code and the unit username stay out of public responses.
The public wording comes from the exact assigned version. Selecting
`pin` adds only `property.pin.latitude` and `property.pin.longitude`. Selecting
the façade exposes its photo through the gallery and its role as the façade.
Selecting a point can reveal the property's exact location even if the textual
address is omitted. Show the actual public preview before confirmation.

When the pin is published, render it at its saved coordinates on the
OpenStreetMap map with visible [attribution](https://www.openstreetmap.org/copyright).
Show only the published address fields. Never request a reverse lookup in
the visitor view. When the pin is private, omit the map and any tile requests
that would disclose the property location.

## Visitor behavior

- Display “Alquilado” for `rental_status` equal to `rented` and “Libre” for
  `vacant`. These are the only two values. Maintenance remains `vacant`.
  Every successful listing response includes this read-only field.
  Serve the latest committed status alongside the last confirmed content.
  Keep the listing visible and its QR and gallery usable in both states.
  Return 503 if the status cannot be determined. Never default to “Libre”.
- Render selected names and tags as text. Never include account credentials,
  stay details, payment history, documents, audit data or unselected fields in
  responses, embedded page data, image metadata or tour assets.
- Show each selected photograph and video separately. Keep a usable gallery
  while a tour is absent or loading. Do not show a tour button without a
  published tour. Do not fetch private media to decide what is available.
- A published tour is the first and most prominent gallery item. Its entry has
  `kind` set to `tour`, a scene `url` and a `navigation_url` under that same
  listing. Load the model on activation, then open at the designated entrance.
- Each view has a key, accessible name, three-dimensional camera position and
  orientation. A path connects two keys with ordered positions in scene coordinates.
  The prepared model and navigation share one coordinate frame. These
  coordinates position the viewer and do not establish real room dimensions.
  Validate reachability from the entrance and back during ingestion.
- Present connected viewpoints as selectable points with accessible labels.
  Tapping, clicking or activating a point with the keyboard moves the camera
  along its path to the destination. Allow a return route to the entrance.
  At every point, dragging, swiping or using the rotation controls allows a
  full 360° horizontal turn without changing position. Preserve a single public
  URL across subsequent publications. No headset, sign-in or install is required.
- If the viewer cannot initialize, display an accessible error, offer retry and
  keep the available photos and videos usable. This recovery state does not count
  as a successful tour in SC-017.

## Publication boundary

Resolve the active revision on every public request. Use `Cache-Control: no-store`
for listing and protected media responses in the first implementation. Cache only
the versioned application shell. Remove private in-memory state on sign-out.
On a revision change, an old media URL may return 404. Refresh the listing once
and use only the new selection. Never fall back to a private URL.
