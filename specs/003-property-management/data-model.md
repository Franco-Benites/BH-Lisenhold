# Data model — Property and mini-apartment management

**Phase 1** · [Plan](plan.md) · [Administrator contract](contracts/admin.md) · [Catalog contract](contracts/catalog.md)

The names below describe proposed PostgreSQL relations. They are not migrations.
One installation serves one owner. Use generated UUIDs for durable entity IDs,
UTC instants for event times and text for display values. The unit number, label,
sign-in username and public listing ID serve different purposes.

## Ownership and relationships

| Parent | Related records | Invariant |
| --- | --- | --- |
| Property | Zero or more rental units | Each unit belongs to one property. A property can be saved before adding its first unit. |
| Unit | One 002 account and successive stays | Registration creates the unit and its account. Only the password step can start a stay. A vacant unit has no active stay. |
| Tag | One or more ordered versions | The original wording is revision 1. |
| Unit | Many selected tags | Each selection references one exact version of its tag. |
| Unit | Private media and one stable listing identity | Each publication selects one or more photos, any videos and up to one tour. |
| Listing | Many revisions, one public revision | A QR link resolves only the current published revision. |

## Private records

| Relation | Identity and fields | Enforcement |
| --- | --- | --- |
| `property_code_counter` | Singleton for the owner's portfolio, `last_number` | Initialize to zero. Increment only in the property creation transaction. |
| `properties` | `id`, `property_code`, `name`, `latitude`, `longitude`, `street_address`, `district`, `province`, `department`, optional `reference` and `facade_asset_id` | Stable, unique `property_code`. Nonblank name and four address fields. Both coordinates required as one pin, latitude −90 to 90 and longitude −180 to 180. Preserve the supplied decimal coordinates without rounding or recentering. |
| `rental_units` | `id`, `property_id`, `unit_number`, `name`, `bedroom_count` | Foreign key to property. Unique `(property_id, unit_number)`. Store the manually assigned integer without resequencing. A supplied bedroom count is a nonnegative integer. |
| `tags` | `id`, `kind` (predefined or custom) | One reusable identity across the owner's properties. Seed predefined identities once. |
| `tag_versions` | `tag_id`, `revision`, `wording`, `created_at` | Primary key `(tag_id, revision)`. Nonblank immutable text, positive sequence. Only custom tags gain revisions. |
| `unit_tags` | `unit_id`, `tag_id`, `revision` | Primary key `(unit_id, tag_id)`. Foreign keys to unit and `tag_versions(tag_id, revision)`. Removing an assignment never deletes a tag. |

Index foreign keys used for lookups where a unique key does not already provide
the leading columns. Count units from `rental_units` before joining tags or stays.
Use the owner-entered name when present. Proposed display fallback for an unnamed
unit is its number. An unknown bedroom count stays absent rather than becoming zero.

### Property registration

Use a single counter row for this one-owner installation. Increment it with
`UPDATE … RETURNING last_number` and insert the property with its
[formatted code](plan.md#property-codes) in the same transaction. A rollback
also rolls back the increment. Enforce a unique, non-null `property_code`.
Keep the UUID as the internal key. The code is read-only after registration.

Include properties without matching `rental_units` rows in portfolio reads.
Their unit count is zero. Adding the first unit later uses the existing
property UUID and code and leaves the property counter unchanged.

A rename updates only `properties.name` for the selected UUID. Preserve
`property_code_counter.last_number`, all unit and account links, and all
history. Published names come from `listing_revisions.public_fields`.
Renaming the property leaves those revisions and their public IDs intact.

### Unit registration and handover

1. Authorize the owner. Resolve the property and validate the proposed unit.
2. Within one transaction insert the unit and ask the [002](../002-identity-access/spec.md)
   provisioner to create a unique account for its immutable ID. Use the stored
   property code and fixed unit number to [generate the username](plan.md#unit-usernames).
   Enforce uniqueness on the account username in 002. Commit the unit and
   username without a credential or stay. The unit record contains
   no occupant name, password or editable occupancy flag.
3. A number conflict, account failure or failed commit leaves no new unit
   or account. Map the named number constraint to the number-conflict response.
   Never use a prior read for uniqueness enforcement.
4. The optional first password step runs against the same account after
   registration, immediately or later. Model an unset password as the absence
   of a credential. Never generate a default or store an empty password.
   Derive password availability separately from occupancy. A unit can be
   vacant with or without a password.
5. Rename and layout edits only touch the selected unit's descriptive fields.
   Read dated stays through the identity history port. Only 002 changes the
   password, ends sessions, unlinks devices or starts a stay. The password
   operation stores a nonblank name on the incoming stay only. Never copy a
   previous name, the unit name or the username into this field.

The existing [water registry](../../backend/internal/water/application/preview.go)
returns these stable unit IDs as strings for the requested property, once each,
including vacant units. The administrator still selects participants manually.

### Tag version example

Use symbolic keys for this synthetic example. The actual unit ID survives renames.

| `tag_id` | `revision` | `wording` |
| --- | ---: | --- |
| bike | 1 | Espacio para bicicletas |
| bike | 2 | Espacio cubierto para bicicletas |

| `unit_id` | `tag_id` | `revision` | Visible wording |
| --- | --- | ---: | --- |
| norte-1 | bike | 1 | Espacio para bicicletas |
| sur-1 | bike | 1 | Espacio para bicicletas |
| norte-3 | bike | 2 | Espacio cubierto para bicicletas |

Visible wording is a lookup result. Serialize custom renames on the tag row,
check the expected revision and append the next one. A stale edit returns a
conflict. Existing selections do not follow the latest version. An explicit
selection change affects only the target unit. Never derive billing from tags.

## Media and publication

| Relation | Fields | Rules |
| --- | --- | --- |
| `media_assets` | `id`, exactly one of `property_id` or `unit_id`, `kind`, `state`, private `storage_key`, `content_type`, `byte_size`, `digest` | Kinds are photo, video and tour. A property asset is a façade photo. All other assets belong to a specific unit. Check ownership on every selection. |
| `tour_views` | `asset_id`, `view_key`, `label`, camera position and orientation, entry flag | One entrance per ready tour. All views belong to that tour. |
| `tour_paths` | `asset_id`, `from_view`, `to_view`, ordered camera positions | Both endpoints reference views in the same tour. Validate finite positions and a reachable return path before marking ready. |
| `listings` | `id`, unique `unit_id`, unique opaque `public_id`, `published_revision` | Allocate on first successful publication. Stable public ID for subsequent publications. |
| `listing_revisions` | `listing_id`, `revision`, `published_at`, `public_fields` (JSONB) | Primary key `(listing_id, revision)`. Store an allowlisted rendering of explicitly approved values, including selected tag wording. |
| `listing_media` | `listing_id`, `revision`, `position`, `asset_id`, `public_media_id` | Reference a listing revision and a ready asset. Unique position and asset per revision. Public media IDs never expose storage paths. |

The listing's composite reference to its published revision must resolve by commit.
Use a deferred foreign key for the initial insert. Enforce same-property façade
ownership and same-unit media ownership in the publication transaction. The
application validates a nonempty set of distinct ready photos and at most one tour.
The optional property façade remains separate from the gallery unless selected.

Reserve `rental_status` for a value derived at read time. Exclude it from
`listing_revisions.public_fields`, editable selections and feature tags.

- **Private preview by `unit_id`.** After administrator authorization, the 002
  current-state port returns only whether the selected unit has an active stay.
  This read requires no row in `listings` or `listing_revisions`.
- **Public read by `public_id`.** The persistence adapter exposes only the
  published listing ID and whether its unit has an active stay. Read this
  projection with the current revision in one database snapshot.

Neither path exposes private stay rows to the catalog. A failed read must
never be interpreted as a vacancy.

### State transitions

- **Location.** Moving the pin creates a new lookup generation. Clear prior
  suggestions. Apply only the current generation and preserve fields typed since
  that lookup began. A correction changes text only. Save the confirmed values.
- **Media.** Staged → ready after validated private storage, or staged → rejected.
  Never publish staged or rejected files. Replacement creates a new asset.
  Clean up abandoned staging objects after failed writes. Preserve media referenced
  by a live publication.
- **Listing.** Private unit → preview → published revision 1 → published revision 2
  under the same public ID. Preview is a read. Lock the unit for publication,
  compare the preview token with freshly resolved selected values, validate all
  media, write the new revision and atomically advance the pointer. A stale or
  invalid attempt preserves the prior publication, or leaves the unit private.
  No files are copied during this transaction.
- **Occupancy.** Only a vacant unit can start a stay with a named occupant.
  An occupied unit requires explicit closure of its current stay in 002.
  Save its end independently of the next move-in. Replace the password and
  revoke old access in the same operation. Insert no successor on closure.
  A separate move-in preserves the previous end date and any intervening
  vacant days. Two successive stays can share a boundary date.
  A unit can have at most one active stay.
  Keep the username, published revision and media unchanged. No occupancy
  change creates a listing or copies pending edits into the catalog.
- **Move-in date.** The 002 stay owns `move_in_date` as a calendar date.
  Default it to the portfolio's local day. Require `move_in_date <= local_today`.
  If the unit has a prior stay, require `last_move_out_date <= move_in_date`.
  Use the most recent confirmed departure for this unit. Equality requires
  a separate move-in after closure. Reject invalid dates before any change.
  Keep access events as UTC instants recorded when they happen. Never derive
  the stay date from a password timestamp on read or copy the date into the
  public revision. A blank name produces no new stay or date.
- **Move-out date.** The same stay owns `move_out_date`. Leave it unset
  until closure. Default to the local day and persist the date confirmed by
  the administrator. Require `move_in_date <= move_out_date` for a closed stay.
  Store the actual confirmation timestamp separately from the departure date.
  A later move-in cannot change that date or erase any intervening vacancy.
- **Public reads.** Resolve the current revision first, including for direct media,
  video ranges and tour scenes. Expose only the derived status, selected fields
  and approved derivatives. The public catalog cannot query accounts, historical revisions or
  private storage. Previously downloaded content cannot be recalled.

Time-series pricing, deleting units, archived listing retrieval and new access
roles are outside this feature. Preserve prior records under the existing rules.
