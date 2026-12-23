# Feature Specification — Property and mini-apartment management

**Feature** `003-property-management` · **Created** 2026-12-16 · **Status** Draft

The owner records each property's details once, finds its mini-apartments and
follows their histories as occupants change. The owner can reuse selected details
in the public catalog. Private registration requires no media. Publishing a listing
requires at least one photo. Videos and the interactive 3D tour are optional for
publication. Once published, the tour takes the main spot in the gallery, with
photos and videos alongside it. This first version covers mini-apartments only.

## Clarifications

### Session 2026-12-16

- Q: How do properties and rental units relate when the owner rents out only part of a house? → A: The house is one property. Four mini-apartments rented separately within it are four rental units.
- Q: Should the owner also register personal spaces? → A: Focus on mini-apartments for now. Defer individual rooms and personal-use spaces.
- Q: How does the owner identify the four mini-apartments? → A: The owner currently uses numbers 1 through 4 and wants to choose a custom name for each mini-apartment.
- Q: Should the number stay visible when the owner chooses a custom name? → A: Yes. Each mini-apartment keeps its fixed number alongside its editable name.
- Q: Who assigns each mini-apartment's number? → A: The administrator enters it manually when registering the unit. Each property has its own numbering.
- Q: Can two mini-apartments have the same number? → A: The number must be unique within a property, even if the names differ. Another property can use the same number.
- Q: What information should the owner record for a property? → A: Save its name and a map pin that fills in the address, district, province and department. The owner can add a location reference and a façade photo. Reuse selected details in the catalog. The owner also wants an interactive 360° tour of the mini-apartment based on a 3D model.
- Q: Do mini-apartments at the same property share their layout and tags? → A: Each mini-apartment has its own bedroom count, spaces, furnishing and service tags. Changes to one unit leave the others unchanged.
- Q: Can the administrator create and reuse tags alongside the predefined ones? → A: Yes. The administrator can create a custom tag once and select it for any mini-apartment in the portfolio. Each unit keeps its own selection.
- Q: Should renaming a custom tag change every mini-apartment that uses it? → A: No. Save the new wording as another version of the same tag. Keep earlier versions in the history and preserve the version selected for each mini-apartment.
- Q: What is required to register a property? → A: The name, map pin and all four address fields (street address, district, province and department) are required. The location reference and façade photo are optional.
- Q: Can the administrator correct or complete the address returned by the map? → A: Yes. The administrator can edit any of the four address fields while keeping the pin exactly where they placed it.
- Q: Should visitors see the exact or approximate property location in the catalog? → A: When the owner publishes the location, visitors see the exact pin saved for the property.
- Q: Must the catalog support interactive 3D tours? → A: Yes. Visitors must be able to move between spaces in a mini-apartment's 3D model and look around in 360°.
- Q: What media are required to register and publish a mini-apartment? → A: The owner can register it privately without photos, videos or a 3D tour. Publishing requires at least one photo. Videos and the tour can be added later. A published tour leads the gallery, with photos and videos in secondary positions.
- Q: What does the owner provide for a 3D tour? → A: The owner provides walkthrough videos for assisted preparation of the model and navigation outside the catalog. The owner does not have to build the model. Source footage stays private unless separately selected as a gallery video.
- Q: What camera will the owner use? → A: The owner records the walkthrough with a standard phone camera. The visitor can look around in 360° inside the finished model without the owner needing a 360° camera.
- Q: Does the tour need to reproduce exact dimensions? → A: The tour is a visual guide to the layout. Approximate proportions are sufficient. The owner does not need to supply measurements.
- Q: How do visitors explore a mini-apartment? → A: Visitors select connected viewpoints to move between rooms. They can look around in 360° at every viewpoint.
- Q: When should changes to a published mini-apartment appear in the catalog? → A: The administrator reviews and confirms changes to listing content. The occupancy label updates automatically.
- Q: What happens to a published listing when the mini-apartment is rented? → A: The listing stays visible in the catalog with the label “Alquilado”.
- Q: How is the rental status set? → A: For a vacant unit, entering a name in the password step starts a stay and displays “Ocupado” internally and “Alquilado” on a published listing. A blank name keeps the unit vacant.
- Q: Does registering a mini-apartment assign an occupant? → A: No. The unit details identify the space. Only the password step can start a stay, even if the first password is set during registration. Viewing or copying a forgotten password preserves the current stay.
- Q: Can the owner finish registration before setting a password? → A: Yes. The mini-apartment keeps its username and shows “Libre”. The owner can assign its first password later from the same unit.
- Q: How is the username assigned? → A: The system combines the property code with the fixed mini-apartment number. For example, number 4 at PROP001 receives `PROP001-DEP04` automatically.
- Q: Who assigns the property code? → A: The system assigns consecutive codes automatically when properties are registered, starting with `PROP001`, `PROP002` and `PROP003`.
- Q: How does the owner record an occupant's move-in date? → A: When assigning a password with an occupant name, the date defaults to today. The owner can change it to the actual earlier move-in date.
- Q: What happens when a tenant moves out? → A: During the occupied unit's password change, the owner explicitly selects “Finalizar alquiler”. The unit has no occupant during maintenance. The next move-in is a separate action.
- Q: Does maintenance require a separate catalog status? → A: No. The listing shows “Libre” throughout the vacancy, including maintenance. The owner does not need to mark the unit ready.
- Q: How does the owner record the move-out date? → A: Choosing “Finalizar alquiler” fills in today's date. The owner can replace it with the actual earlier departure date before confirming.
- Q: Which map should the owner use to fill in a property's address? → A: Use OpenStreetMap. Placing the pin or finishing a move fills in the available address fields. The owner can edit the text without moving the pin.
- Q: Can the next occupant move in on the previous occupant's departure date? → A: Yes, once the previous stay has ended. Start the new stay in a separate password change. Reject dates before the last departure.
- Q: What changes when the administrator renames a property? → A: Only its private name changes. Keep its code, units, accounts and histories. Each listing that shows the property name keeps the last published name until the administrator reviews and confirms its update.
- Q: Can the administrator register a property before adding its first mini-apartment? → A: Yes. Save the property with zero mini-apartments and add them later to that same property.

## User Scenarios & Testing

### User Story 1 — Register and find a mini-apartment (Priority P1)

The administrator selects a property and enters the number of each mini-apartment
when registering it. Each unit shows its fixed number alongside an editable name.
The unit details keep the name of the space separate from the occupant's
name, which belongs to the password step.

**Why this priority** — The owner needs to select the right space even when two
properties use the same unit numbers and names.

**Independent test** — At Casa Norte (`PROP001`), use “1 — Jardín”, “2 — Patio”,
“3 — Balcón” and “4 — Terraza”. At Casa Sur (`PROP002`), use “1 — Jardín”.

1. **Given** an empty portfolio, **when** the administrator registers Casa Norte
   without adding a mini-apartment, **then** the portfolio shows Casa Norte
   with code `PROP001` and zero units. The administrator can leave and reopen
   the property later. Adding “4 — Terraza” then creates the first unit and
   its account with username `PROP001-DEP04`, even without a password.
   Adding 2, 1 and 3 in that order leaves the original number 4 unchanged.
   Reopening Casa Norte shows all four number and name pairs, each with its own account.
2. **Given** those four units, **when** the administrator registers Casa Sur and
   assigns 1 to its first unit, **then** Casa Sur shows only its own “1 — Jardín”.
   Casa Norte still shows its original four units.
3. **Given** both units shown as “1 — Jardín”, **when** the administrator
   opens each one, **then** Casa Norte shows `PROP001-DEP01` and Casa Sur
   shows `PROP002-DEP01`. Each has a separate account and history.
4. **Given** an active stay and an earlier stay in “2 — Patio” at Casa Norte,
   **when** the administrator changes the name to “Vista al patio” and reopens
   Casa Norte, **then** the unit appears as “2 — Vista al patio”. Its username,
   current stay and earlier records are unchanged. The other three units keep
   their numbers and names.
5. **Given** “1 — Jardín” at Casa Norte, **when** the administrator tries to add
   “1 — Mirador” there, **then** the administrator sees that number 1 is already
   in use at Casa Norte. No new unit or account is created. The original unit,
   its account and its history remain unchanged.
6. **Given** an empty Casa Norte, **when** the administrator saves Jardín
   without a password and sets Patio's first password with a blank occupant
   name, **then** both appear as “Libre”. Reopening Jardín shows its original
   number, name and username. Setting its first password later with the name
   “Alex” makes only Jardín “Ocupado”. Each unit retains one account. Neither
   unit is published.
7. **Given** a first password and the occupant name “Alex”, **when** saving the
   first stay fails, **then** the saved unit and username remain available.
   Neither that password nor the stay takes effect.
   A successful retry creates exactly one active stay and no ended stays.
8. **Given** a separate empty portfolio, **when** the administrator registers
   Casa Norte, Casa Sur and Casa Este in that order, **then** the system assigns
   `PROP001`, `PROP002` and `PROP003` respectively without any code entry.
   Registering unit 4 at Casa Norte creates `PROP001-DEP04`. After renaming
   Casa Norte to “Residencial Norte”, the administrator reopens the same
   property and finds unit 4 with its original account and history.

### User Story 2 — Follow a unit across stays (Priority P1)

The administrator can find the same unit before and after a change of occupant.

**Why this priority** — The owner needs the history of the space even when it is vacant.

**Independent test** — At Casa Norte, use “1 — Jardín” with a current stay
and “2 — Patio” with a past stay and no current occupant.

1. **Given** vacant unit 2, **when** the administrator opens it, **then** the
   previous stay and its dates are visible and there is no current occupant.
2. **Given** unit 1 has a stay that began on 2026-12-01, **when** the
   administrator selects “Finalizar alquiler” on 2026-12-16, corrects the
   suggested date to 2026-12-12 and confirms the [002 password change](../002-identity-access/spec.md),
   **then** Jardín's history shows the departure on 2026-12-12. The unit
   retains its username and shows “Libre” on confirmation. A separate move-in
   on 2026-12-20 preserves the vacant interval. Unit 2 is unchanged.
3. **Given** two vacant units with no previous stays on 2026-12-16, **when**
   the administrator assigns a password and a name to each, **then** both
   move-in dates default to 2026-12-16. The administrator keeps that date
   for Jardín and enters 2026-12-05 for Patio before confirming. Reopening
   the private histories shows the selected date for each unit.
4. **Given** the administrator confirmed Alex's departure from Jardín on
   2026-12-12 and the unit is vacant, **when** the administrator enters
   2026-12-11 for Sam's move-in, **then** the system rejects the date and
   keeps Jardín “Libre”. In a separate password change after closure, the
   administrator can confirm 2026-12-12 for Sam. Reopening Jardín shows
   Alex's departure and Sam's arrival on that date as two distinct stays.

### User Story 3 — Explore a public listing while keeping management private (Priority P1)

The owner can register a unit privately and choose what to publish. Visitors can
explore the selected mini-apartment in 3D without access to private records.

**Why this priority** — A public listing and a private unit record serve different audiences.

**Independent test** — Use the administrator, a visitor, two unit accounts and
fictional 3D models of Jardín and Patio. Give Patio two photos and two videos.
Repeat in a browser and in the installed app.

1. **Given** a new unit with no photos, videos or 3D tour, **when** the administrator
   saves and reopens it, **then** it is available in the private portfolio and the
   public catalog remains unchanged.
2. **Given** a visitor or either unit account, **when** they directly request the
   private portfolio or try to add or rename a unit, **then** they receive no private
   portfolio information and no record is added or renamed.
3. **Given** a listing for which the administrator selected only the façade photo
   and district from the property record, **when** a visitor opens that listing
   or requests its public details directly, **then** those two values match the
   saved record. The street address, exact pin, location reference and all other
   unselected property fields remain private.
4. **Given** the administrator publishes the map location for the property at
   pin C in Story 4 after correcting its address, **when** a visitor opens the
   listing without signing in, **then** the map shows the exact saved pin C.
   The address correction does not move the public pin. The listing and direct
   requests for its public details omit all unselected fields.
5. **Given** a published 3D tour of Jardín at Casa Norte prepared from phone
   video alone, **when** a visitor scans the listing's QR code on a phone,
   **then** they can open the tour in a browser without signing in or installing
   the app. Starting at the entrance, they select the living area, then the
   bedroom and return through the living area to the entrance. At every stop
   they can turn 360° without leaving the selected viewpoint.
6. **Given** Jardín's tour is public and Patio's tour is private, **when** a visitor
   explores Jardín or requests Patio's tour directly, **then** only Jardín's tour
   is accessible. Neither request reveals private rental records.
7. **Given** Patio's tour is unfinished, **when** the administrator publishes Patio
   with two photos and two videos, **then** the listing goes live. Visitors can
   open each photo and play each video. The gallery shows no empty tour space
   or link to the unfinished tour.
8. **Given** Patio's listing is already public, **when** the administrator publishes
   its completed tour, **then** visitors opening the same listing see the interactive
   tour in the main gallery area. The two photos and two videos remain available
   as four separate secondary items. Jardín's gallery stays unchanged.
9. **Given** a privately registered unit with no photo selected for its listing,
   **when** the administrator tries to publish it, **then** the system requests at
   least one photo. The unit remains saved privately and absent from the catalog.
   The same rule applies if a video or a completed 3D tour is available.
10. **Given** the same unit, **when** the administrator selects exactly one photo
    and publishes without a video or tour, **then** the listing appears in the
    catalog and a visitor can open the selected photo.
11. **Given** a published listing named “Patio” with one photo, **when** the
    administrator saves the name “Vista al patio” and previews a replacement
    photo, **then** the preview shows the new name and photo. Visitors opening
    the same QR still see “Patio” and the original photo. Only after the
    administrator confirms publication do both changes appear together at
    that QR.
12. **Given** Jardín and Patio are published and vacant, **when** the administrator
    changes Jardín's password and enters “Alex” as the occupant,
    **then** Jardín shows “Ocupado” privately and “Alquilado” at the same QR
    without another confirmation. Its photo and tour remain available. Patio
    still shows “Libre”. Visitors see no occupant identity or rental details.
13. **Given** rented Jardín with a replacement photo awaiting publication,
    **when** the administrator selects “Finalizar alquiler” and confirms a new
    password, **then** the stay ends and Jardín has no occupant. The same QR
    still shows the previously published photo and tour. The replacement stays
    private until the administrator reviews and confirms it.
14. **Given** rented Jardín and vacant Patio, **when** an administrator tries to
    assign Sam while ending Jardín's current stay, **then** the request fails
    and Jardín remains “Alquilado”. After explicit closure, Jardín shows “Libre”
    throughout maintenance. The owner later assigns Sam in a separate password
    action. Jardín then shows “Alquilado” again. Patio stays “Libre”.

### User Story 4 — Record a property's location and façade (Priority P1)

The administrator names the property and places a pin on a map. They can also
add directions in their own words and select a photo of the building's façade.

**Why this priority** — The owner can prepare listings for several mini-apartments
without retyping their shared address or choosing the same façade photo each time.

**Independent test** — Use Casa Norte, a fictional façade photo and three fictional
map results. For pin C, the map reports the wrong street number and omits the district.

| Pin | Street address | District | Province | Department |
| --- | --- | --- | --- | --- |
| A | Calle del Alba 12 | Prado Azul | Valle Claro | Sierra Norte |
| B | Pasaje del Sol 48 | Río Verde | Monte Alto | Costa Sur |
| C | Calle del Lago 16 | Missing | Valle Claro | Sierra Norte |

1. **Given** the administrator enters Casa Norte and places pin A, **when** the
   location is identified, **then** the four address fields fill in with row A
   without the administrator having to type an address.
2. **Given** pin A was misplaced, **when** the administrator moves it to B,
   **then** all four fields show row B, with no values left from row A.
3. **Given** pin B, **when** the administrator enters “Frente al parque” as the
   location reference, selects the façade photo, saves and reopens Casa Norte,
   **then** the name, pin, four address fields, reference and photo are preserved.
4. **Given** two mini-apartments at Casa Norte, **when** the administrator prepares
   their listings, **then** the same saved property details are available for
   selection in both without re-entry. Neither listing is published by this action.
5. **Given** a property name, pin A and all four fields from row A, **when** the
   administrator saves without a location reference or façade photo, **then**
   the property is registered with its name and complete location. Either optional
   field can also be supplied on its own.
6. **Given** a new property with any required field missing, **when** the
   administrator tries to save, **then** the missing fields are identified and
   no property is registered. For example, if the pin returns no district, a
   reference and a façade photo cannot substitute for the missing district.
7. **Given** the administrator enters Casa Norte and places pin C, **when** they
   correct the street address to “Calle del Lago 18” and fill in “Prado Azul” as
   the district, **then** the pin stays at C throughout both edits. After saving
   and reopening the property, the pin is still at C, both edits are visible and
   the province and department still match row C.

### User Story 5 — Describe each mini-apartment separately (Priority P1)

The administrator records the layout, furnishing and included services for each
mini-apartment, even when several units share an address.

**Why this priority** — A prospective occupant needs to know what the rent covers.

**Independent test** — Use two unfurnished mini-apartments at Casa Norte.

| Mini-apartment | Bedrooms | Other spaces | Internet |
| --- | ---: | --- | --- |
| 1 — Jardín | 2 | Combined living and dining area, bathroom, laundry area | Included |
| 2 — Patio | 1 | Bathroom | Paid separately by the occupant |

1. **Given** both units, **when** the administrator saves the details above and
   reopens each unit, **then** each matches its own row. Both are unfurnished.
   Only Jardín has the “Internet included” tag.
2. **Given** the owner adds a laundry area to Patio, **when** the administrator
   records it for Patio, **then** Patio still has one bedroom and no included
   internet. Jardín keeps its original layout and tags.
3. **Given** internet is now included at Patio, **when** the administrator adds
   “Internet included” to Patio, **then** both units show it. Removing it from
   Patio leaves it on Jardín. Both layouts and furnishing details stay unchanged.
4. **Given** the two original rows, **when** the administrator prepares both listings
   and selects each unit's layout and included services, **then** Jardín's listing
   shows two bedrooms, a laundry area and included internet. Patio's listing shows
   one bedroom and a bathroom with no claim of laundry or included internet.
5. **Given** the predefined “Laundry area” tag, **when** the administrator creates
   “Espacio para bicicletas” and selects both tags for Jardín at Casa Norte,
   **then** both appear on Jardín. Patio keeps its original selection.
6. **Given** that custom tag, **when** the administrator opens a mini-apartment at
   Casa Sur, **then** the tag is available without retyping it and starts unselected.
   After the administrator selects it there and removes it from Jardín at Casa Norte,
   the Casa Sur unit keeps the tag. It remains available for reuse at Casa Norte.
7. **Given** two mini-apartments use “Espacio para bicicletas” and one listing
   publishes that tag, **when** the administrator changes the wording to
   “Espacio cubierto para bicicletas”, **then** the administrator can review both
   versions in order. Both units and the published listing keep the original wording.
8. **Given** both versions exist, **when** the administrator selects the new version
   for a third mini-apartment, **then** only that unit shows the new wording.
   Preparing listings for the first two units still shows the original wording.

### Edge Cases

- Two occupants sharing a mini-apartment still occupy one rental unit.
- Mini-apartments sharing a street address retain separate accounts and histories.
- Moving out leaves the unit and its earlier records available to the administrator.
- If the administrator leaves a preview, changes a reviewed value or attempts
  to publish an invalid selection, visitors keep seeing the last confirmed
  listing. Changed selections or values require a fresh review.
- If two listings show “Casa Norte” and the administrator renames the property
  to “Residencial Norte”, both keep showing “Casa Norte”. Confirming the new
  name for one listing changes only that listing. A listing that omits the
  property name continues to omit it.
- If the map cannot fill in an address field, identify it and allow manual entry.
  Never present values from an earlier pin as the new location.

## Requirements

### Functional Requirements

- **FR-001** — Let the administrator manage multiple properties, each with
  zero or more mini-apartments. Allow the administrator to save a property
  with just the details required by FR-009. Keep it visible with a count of zero
  until the administrator adds the first unit. Adding units later preserves
  the property, its code and the property count. Show only the selected
  property's units when the administrator reopens it.
- **FR-002** — Show each mini-apartment's fixed number alongside its name in the
  administrator's property view. Units with the same number and name at different
  properties must remain separate.
- **FR-003** — Count each mini-apartment once, whether vacant or occupied by one
  or more people. Associate each with its own unit account under 002. Generate
  the username automatically at registration using the property code, `-DEP`
  and the fixed number written with at least two digits. Keep the full number
  for units such as 101. Changing a property or unit name never changes access.
- **FR-004** — Preserve the unit, username and dated occupancy history through
  vacancies and handovers. Keep records for other units unchanged.
- **FR-005** — Restrict private portfolio management to the administrator, including
  direct requests. Registering a property or unit must never publish a listing.
- **FR-006** — Let the administrator set and change each mini-apartment's name
  independently. The number remains fixed once assigned. Renaming a unit preserves
  its account, current occupancy and history.
- **FR-007** — Let the administrator assign the unit number manually within the
  selected property at registration. Keep the number entered regardless of registration
  order.
- **FR-008** — Require a unique unit number within each property. If the selected
  property already has that number, identify the conflict and reject the registration
  even if the proposed name differs. Allow the same number at another property.
- **FR-009** — Require the property name, map pin, street address, district,
  province and department to register a property. Identify any missing required
  fields and prevent registration until all six are present. The location
  reference and façade photo are independently optional.
- **FR-010** — When the administrator places the pin or finishes moving it,
  automatically fill the street address, district, province and department
  using the available OpenStreetMap data. Allow manual entry if no match is
  found. Let the administrator correct or complete any of these fields without
  moving the pin or changing the other fields. Preserve the selected coordinates
  and the final address values when the property is saved and reopened.
  Keep the optional location reference separate.
- **FR-011** — Let the administrator reuse saved property details for listings of
  its mini-apartments without entering them again. Expose only fields deliberately
  selected for publication. When the map location is selected, show visitors
  the exact coordinates of the saved property pin. Saving the property alone
  publishes nothing.
- **FR-012** — Let the administrator set each mini-apartment's bedroom count and
  select its own tags for spaces, furnishing and included services. Support a combined
  living and dining area, bathroom, laundry area, unfurnished rental and internet
  included. Adding or removing a tag preserves the bedroom count. Changes to one
  unit leave all other units and the shared property details unchanged.
- **FR-013** — When preparing a listing, use only the selected mini-apartment's
  layout and tags alongside the shared property details permitted by FR-011.
- **FR-014** — Offer predefined tags and let the administrator create custom tags.
  Make both kinds available across all properties. Creating a tag makes it available
  for selection without assigning it to other units. Removing it from one unit
  leaves the tag available and preserves every other unit's selection.
- **FR-015** — When the administrator renames a custom tag, preserve its previous
  wording and add the new version to the tag's history. Let the administrator
  review the versions in order. Each mini-apartment retains its assigned version
  across edits. Use that version when preparing a listing. Renaming the tag alone
  must never change an existing listing or expose the version history to visitors.
- **FR-016** — The public catalog must support interactive 3D tours tied to individual
  mini-apartments. Visitors move between rooms by selecting connected viewpoints.
  At each viewpoint they can look around in 360° without changing position.
  The tour must show how the rooms connect. Proportions may
  be approximate and the owner need not supply measurements. Only tours the
  administrator selects for publication may be viewed publicly, including
  through direct requests.
- **FR-017** — Allow private registration without any media. Require at least one
  photo selected for the listing before publication. If none is selected, request
  a photo and keep the unit private. Videos and a 3D tour are optional and do not
  replace the required photo. Allow the administrator to publish the tour later on
  the same listing. Until then, omit the tour area and link.
- **FR-018** — Give each mini-apartment its own gallery with space for multiple
  photos and videos. Show the published 3D tour as the main item and each selected
  photo or video as a separate secondary item that visitors can open individually.
- **FR-019** — Let the administrator privately review listing content before
  confirming publication. Saving edits or opening a preview must leave public
  content unchanged. Publish the reviewed fields and media together after
  explicit confirmation. Keep the same link and QR code. The only automatic
  field is the occupancy label in FR-020. Apply this review to each listing
  separately when a shared property name changes.
- **FR-020** — Derive occupancy from the active stay managed by
  [002](../002-identity-access/spec.md). With an active stay, show “Ocupado”
  privately and “Alquilado” publicly. Otherwise show “Libre” in both views,
  including during maintenance. No manual readiness update is required.
  A confirmed move-out or move-in updates the label without a separate
  publication action. Keep published units visible
  and private units private. Exclude tenant identity, occupancy dates, lease
  terms and payments. Never publish other pending edits with the label.
- **FR-021** — Allow registration to finish without a password. Retain the
  mini-apartment under its property with its own username and show “Libre”.
  Let the administrator set the first password immediately or later from
  the same unit. The property and unit forms do not assign tenants. Offer
  the incoming name only for a vacant unit in the 002 password step. A name
  starts a stay. A blank name keeps the unit vacant. Viewing, copying or
  resending the current password preserves the current stay.
- **FR-022** — Automatically assign each property the next unique code in the
  portfolio when registration succeeds. Start at `PROP001` and increment by
  one per property. Let the administrator rename a property with a nonblank
  name. A rename changes only that property's name and preserves its identity,
  code, units, accounts, usernames and histories. Neither a rename nor adding
  a mini-apartment consumes a property code or changes existing unit numbers.
- **FR-023** — In the [002 password step](../002-identity-access/spec.md),
  default the move-in date to today when an occupant name is present. The
  administrator can choose today or an earlier actual date. For a unit with a prior
  stay, the earliest valid date is its most recent departure. Accept that
  same date only in a separate action after the previous stay has ended.
  Reject earlier dates without changing the password, access, history or
  rental status. Retain the chosen date in the private stay history.
  A blank name requires no move-in date and saves none.
- **FR-024** — For an occupied unit, require the owner to select “Finalizar
  alquiler” before confirming a password change. Default the move-out date
  to today and let the owner enter an earlier actual departure. On confirmation,
  save the selected date in the private history and close only the current stay.
  Preserve any vacant interval until a separate move-in. Never infer departure
  from the next arrival or close an active stay because a name was omitted.

### Key Entities

| Term | Meaning in this draft |
| --- | --- |
| Property (propiedad) | A place such as Casa Norte that the owner can register before adding any mini-apartments. |
| Property code | A consecutive, system-assigned identifier unique within the portfolio. It stays fixed and forms the first part of each unit username. |
| Property location | The pin selected by the owner and four editable address fields. The owner may add a location reference. |
| Interactive 3D tour | A navigable model of one mini-apartment in which visitors choose where to move and where to look. |
| Listing gallery | The tour, photos and videos the administrator selects for one mini-apartment's public listing. |
| Published listing | The last confirmed public details and media together with the unit's current rental status. |
| Feature tag | A reusable description of a space, furnishing or included service, predefined or created by the administrator. |
| Custom tag version | The wording of a custom tag at one point in its history. Later edits preserve that wording. |
| Tag assignment | A tag selected for one mini-apartment. For a custom tag, the selection includes the specific version used by that unit. |
| Rental unit (inmueble) | For this version, one independently rentable mini-apartment (minidepartamento) belonging to one property. Its identity persists across stays. |
| Unit number | A fixed number assigned by the administrator, unique within its property. It stays the same across name changes, vacancies and handovers. |
| Unit name | The name the administrator chooses for a mini-apartment. It is separate from the sign-in username and the name entered for an occupant in the password step. |
| Occupancy | One dated stay in a rental unit, as defined in 002. |

## Success Criteria

### Measurable Outcomes

- **SC-001** — In Story 1, reopening Casa Norte initially shows one property,
  zero units, zero unit accounts and zero listings. Adding Terraza changes
  the unit and account counts to one each while Casa Norte keeps `PROP001`.
  The owner then finds four units at Casa Norte and finally five across two
  properties. The two units shown as “1 — Jardín” have distinct accounts
  and histories.
- **SC-002** — With two occupants in unit 1 and no occupant in unit 2, the owner still
  finds exactly four units at Casa Norte, each with one account.
- **SC-003** — In Story 2, scenario 2, unit 1 has zero active stays during
  maintenance. After the later move-in, its history shows a departure on
  2026-12-12 and a new stay starting on 2026-12-20. No stay covers December 13
  through 19. Exactly one stay is active. Unit 2 retains its dates.
- **SC-004** — In both modes of Story 3, all three unauthorized users obtain zero
  private portfolio records and create or rename zero units. Registration adds zero public listings.
- **SC-005** — After the rename in Story 1, Casa Norte still has units 1 through 4.
  Only the name of unit 2 changes. The owner sees “2 — Vista al patio” once and
  finds both original stays there, with the same dates and username.
- **SC-006** — In Story 1 all five saved numbers match the administrator's entries.
  Without any username entry, Casa Norte receives `PROP001-DEP04`, `PROP001-DEP02`,
  `PROP001-DEP01` and `PROP001-DEP03` in registration order. Casa Sur receives
  `PROP002-DEP01`. Renaming Patio leaves `PROP001-DEP02` unchanged.
- **SC-007** — After the rejected duplicate in Story 1, Casa Norte still has four
  units and Casa Sur still has one. Each property has exactly one unit numbered 1.
  All five original accounts and their histories remain unchanged.
- **SC-008** — Pins A and B in Story 4 each produce four matching address fields.
  Reopening Casa Norte shows only pin B's location, the saved reference and the
  selected façade photo.
- **SC-009** — Two listings can reuse the same property details with zero repeated
  entries. In Story 3, scenario 3, the visitor receives only the façade photo
  and district from the property record, including through a direct request.
- **SC-010** — In Story 5, Jardín retains two bedrooms, its laundry area and
  included internet through all three changes to Patio. Patio keeps one bedroom
  and shows “Internet included” only while selected for that unit.
- **SC-011** — For the original rows in Story 5, both listings match their own
  bedroom counts and selected features. Neither includes a feature exclusive
  to the other mini-apartment.
- **SC-012** — In Story 5 the administrator creates “Espacio para bicicletas” once
  and uses it at two properties. After removing it from Jardín at Casa Norte,
  only the selected unit at Casa Sur retains it. Jardín keeps its predefined
  laundry tag and Patio's selection remains unchanged.
- **SC-013** — In Story 5, scenarios 7 and 8, one rename leaves two versions in
  the administrator's history. Both original assignments retain the first version
  and the third unit uses the second. The published listing still shows only the
  original wording, with no version history visible to visitors.
- **SC-014** — With all six required fields present, registration succeeds for
  all four combinations of reference and photo. Omitting each required field
  in turn blocks registration in all six cases and identifies the missing field.
- **SC-015** — In Story 4, scenario 7, the saved coordinates match the original
  pin C exactly. Reopening the property shows both manual entries and both
  untouched map values. The administrator can complete registration without
  placing the pin again.
- **SC-016** — In Story 3, scenario 4, the public map pin matches the saved
  latitude and longitude of pin C in both the browser and the installed app.
  Neither public view nor a direct request exposes any unselected field.
- **SC-017** — In both the mobile browser and installed app, a signed-out visitor
  selects the viewpoints in Story 3, scenario 5, turns 360° in place at each
  stop and returns to the entrance. The visitor can open exactly one of the
  two tours in scenario 6.
- **SC-018** — In Story 3, scenarios 7 and 8, the same listing opens before and
  after the tour is published. All four media items work at both stages. The
  gallery changes from four items and no tour link to one featured interactive
  tour and four secondary items.
- **SC-019** — In Story 3, scenarios 1, 9 and 10, the owner can reopen the same
  private unit after registration and after each rejected publication attempt.
  Zero photos result in zero public listings for that unit, including with a
  video or a tour. One photo alone allows publication of exactly one listing.
- **SC-020** — In Story 3, scenario 11, the same QR and direct listing requests
  return the original name and photo after saving and previewing. After
  confirmation both return the reviewed pair. No response mixes versions.
- **SC-021** — In Story 3, scenarios 12–14, the first read after each confirmed
  change shows the correct label in the browser, installed app and direct listing
  response. Both QR links and published galleries continue to work. No second
  publication, pending edit or private rental detail appears.
- **SC-022** — In Story 1, scenario 6, reopening the unit with no password
  shows the same username and zero stays. After the deferred assignment,
  both units retain their accounts with one active stay, zero ended stays
  and zero listings across the pair. In scenario 7 the failed attempt
  activates neither the password nor a stay. The retry creates no duplicates.
- **SC-023** — In Story 1, scenario 8, reopening the three properties shows
  `PROP001`, `PROP002` and `PROP003` in registration order. “Residencial Norte”
  appears once with code `PROP001`. Unit 4 keeps `PROP001-DEP04`, the same
  account and its original history. Casa Sur and Casa Este remain unchanged.
- **SC-024** — In Story 2, scenario 3, the two private histories show
  2026-12-16 for Jardín and 2026-12-05 for Patio. Neither date appears in
  the public catalog. Clearing the name before confirmation leaves no new
  stay or move-in date.
- **SC-025** — In Story 2, scenario 4, the rejected date leaves zero active
  stays. After the separate confirmation, Jardín has one ended stay and
  one active stay. The previous departure and new arrival both show
  2026-12-12. No full day of vacancy is required.

## Assumptions

- The [constitution](../../.specify/memory/constitution.md) limits this portfolio to
  one owner. All examples are fictional.
- Property grouping follows [001](../001-shared-water/spec.md) and rental unit
  identity follows [002](../002-identity-access/spec.md).
- The optional property façade photo and the listing's photo requirement apply
  at different stages. Registering a property or unit never publishes a photo.
- The owner still selects water bill participants manually. Service tags describe
  the offer. They create no charges and leave billing and handovers unchanged.
