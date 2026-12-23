# Research — Property and mini-apartment management

**Phase 0** · 2026-12-16 · [Specification](spec.md) · [Plan](plan.md)

These are design decisions for a single owner. They require no external account,
paid service or deployment during planning.

## 1. Share a transaction with identity

**Decision.** Use one Go service and one PostgreSQL database. Keep portfolio,
catalog, media and identity responsibilities separate. The [Go module](../../backend/go.mod)
declares Go 1.22. Use standard HTTP routing and pgx in the PostgreSQL adapter.

**Rationale.** [001](../../backend/internal/water/application/preview.go) already
depends on a small registry interface. [002](../002-identity-access/spec.md) owns
credentials and stays. Registration creates the unit and account together.
The administrator can defer the first password without creating a temporary
credential or blocking registration. Only the password step collects the
occupant's name. Saving a password and
the resulting occupancy together prevents a partial change of access.
The real identity adapter is a production dependency.
See [PostgreSQL transactions](https://www.postgresql.org/docs/current/tutorial-transactions.html).

**Alternative.** Separate services would introduce recovery for partially created
accounts and units across process boundaries. Local ports and one transaction
satisfy the current need.

## 2. Preserve the wording selected by a unit

**Decision.** Keep a stable tag, append a version on each custom rename and store
the exact version in the assignment. Enforce one assignment per `(unit_id, tag_id)`
and a composite foreign key to the chosen version.

**Rationale.** SC-013 requires two versions to remain usable simultaneously. Keep
tag wording dependent on the tag and revision, the address on its property and
feature selections on the unit. Use JSONB for the bounded public projection.
See [constraints](https://www.postgresql.org/docs/current/ddl-constraints.html)
and [JSON types](https://www.postgresql.org/docs/current/datatype-json.html).

**Alternatives.** A generic audit log explains changes but cannot determine which
wording a unit must display without an assignment. A second database adds a
consistency boundary. A global audit system and price history are outside 003.

## 3. Keep the selected pin authoritative

**Decision.** Use OpenStreetMap data for both the map and address lookup.
[Leaflet](https://leafletjs.com/reference.html) displays tiles, and the Go
adapter queries Nominatim once per placement or completed pin move. Use local
tiles and synthetic responses in tests. For deployment, plan for privately
operated regional tiles and a Nominatim instance with no automatic public
fallback. Keep [OpenStreetMap attribution](https://www.openstreetmap.org/copyright)
visible on every map.

**Rationale.** [Reverse lookup](https://nominatim.org/release-docs/latest/api/Reverse/)
can return the closest mapped object. Keep the original coordinates. Request
`geocodejson` and map validated components to street, district, province and
department. Verify the Peruvian administrative levels on representative fixtures.
Leave ambiguous fields blank and editable. Never substitute a city for a province
based on position alone. A failed lookup still allows manual completion.

**Alternatives.** Private hosting requires storage, compute and data updates.
A hosted provider would need suitable privacy, retention and pricing terms.
The [public Nominatim policy](https://operations.osmfoundation.org/policies/nominatim/)
prohibits search autocomplete and asks clients to withhold confidential data.
The [public tile service](https://operations.osmfoundation.org/policies/tiles/)
has its own usage limits. Pin-based address completion needs no requests per
keystroke and does not depend on either public service.

## 4. Publish a selected representation

**Decision.** Resolve the administrator's selections from one property and unit
at publication. Store only the approved public fields and media references in a
revision. Switch the listing's current revision atomically, preserving its QR URL.
A later private edit is visible in the next preview. Republishing changes the
approved content. The rental label alone follows the presence of an active
stay as described in the [occupancy rules](plan.md#occupancy-and-public-status).
Deriving it on read avoids a second editable state that can drift from the
unit's occupancy. A change of occupant never republishes pending edits.

**Rationale.** An exact pin can be public while a reference, credentials and
earlier stays stay private. Authorize direct asset requests against the current
publication, too. See [OWASP authorization guidance](https://cheatsheetseries.owasp.org/cheatsheets/Authorization_Cheat_Sheet.html).

**Alternatives.** Filtering a private record in React would leak data in the
response. A separate catalog database needs synchronization. A small publication
snapshot trades some storage for predictable visibility and safe retries.

## 5. Separate incoming media and public delivery

**Decision.** Use a private persistent volume outside the web root behind a
storage interface. Stage by opaque keys, inspect actual content, bound decoded
resource use, strip metadata from derivatives and expose only validated media.
Read [OWASP file upload guidance](https://cheatsheetseries.owasp.org/cheatsheets/File_Upload_Cheat_Sheet.html).

**Rationale.** Uploading a private asset cannot make a public URL work. A durable
local volume is sufficient for a single-server deployment. Back it up together
with the media inventory and test recovery before storing real records.

**Alternative.** Private object storage can replace the volume for multi-host
deployments. It adds provisioning and cost. Public bucket URLs would bypass
the listing's selection check.

## 6. Deliver an interactive tour in a phone browser

**Decision.** Use the owner's videos as private inputs to the
[assisted preparation workflow](plan.md#from-the-owners-footage-to-a-tour).
Deliver a self-contained GLB and named viewpoints connected by walkable paths.
Use [Three.js GLTFLoader](https://threejs.org/docs/pages/GLTFLoader.html)
and its [WebGL renderer](https://threejs.org/docs/pages/WebGLRenderer.html).
Move the camera through the scene between chosen locations. Support touch,
pointer and keyboard navigation and a full turn at each viewpoint.

**Rationale.** The owner can provide footage without authoring a scene. The
[COLMAP capture guidance](https://colmap.github.io/tutorial.html) explains why
overlapping views taken from different positions matter. A recording from one
fixed point can leave depth and room connections uncertain. Review coverage
before choosing reconstruction or assisted modeling for a particular unit.
The [project overview](../../README.md) defers automated reconstruction in the app.
If rendering fails, keep photos and videos usable and offer retry. A fallback
image cannot satisfy the interaction test.

**Alternatives.** A video or a single panorama cannot demonstrate independent room
navigation. A hosted viewer would introduce another authorization boundary.

## 7. Keep the first visit lightweight

**Decision.** Build a React and TypeScript PWA with Vite, a web app manifest
and a service worker limited to versioned static application assets. Load maps and
the 3D viewer on demand. See [MDN installation guidance](https://developer.mozilla.org/en-US/docs/Web/Progressive_web_apps/Guides/Making_PWAs_installable).

**Rationale.** A QR link must open without installation. Keep listing data, media
and private responses out of persistent application caches to avoid showing an
old selection or a previous stay on a shared device.

**Alternative.** A native-only app obstructs QR access. Precaching the gallery
would download large files the visitor might never open.
