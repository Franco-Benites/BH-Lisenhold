# Feature specification — Shared water bill preview

**Feature** `001-shared-water` · **Created** 2026-12-16 · **Status** Draft

As the property owner, I want to choose which units share a water bill for a period so that I can check what each unit owes when occupancy changes.

## Clarifications

### Session 2026-12-16

- Q: Must the private management panel be accessible outside the local network? → A: Yes, the owner will access it over the internet.
- Q: Who can use the management panel? → A: Only the owner, through the single administrator account. The [unit access specification](../002-identity-access/spec.md) governs occupant access separately.

## User scenarios and testing

### US1 — Split one bill equally (P1)

Given a property with four participating apartments and a bill of 120.00, when I preview the split, I see four shares of 30.00 and a total of 120.00.

### US2 — Change the participating units (P1)

Given the same bill, when I change the selection, the preview uses the selected units. The number of units in the building does not fix the divisor.

| Example | Units on the property | Selected units | Bill | Each share | Total assigned |
| --- | --- | --- | ---: | ---: | ---: |
| A | A, B, C, D | A, B, C, D | 120.00 | 30.00 | 120.00 |
| B | A, B, C, D, E | A, B, C, D, E | 120.00 | 24.00 | 120.00 |
| C | A, B, C, D, E | B, E | 120.00 | 60.00 | 120.00 |

### Edge cases

An empty selection cannot produce a split. List a selected unit once even if more than one person lives there. Do not silently discard a remaining cent.

## Functional requirements

- **FR-001** — Let the administrator identify the property, billing period, total and participating units for a preview.
- **FR-002** — Calculate one equal share per distinct selected unit. Exclude all other units.
- **FR-003** — When the selection changes, replace the preview and show the participant count, each amount and the reconciled total.
- **FR-004** — Require at least one participant before calculating. A preview creates no payment or posted charge.
- **FR-005** — Reserve the shared bill preview for the administrator. Unit accounts and public visitors cannot open the preview or obtain its contents through a direct request.

## Success criteria

- **SC-001** — The preview matches every row in the examples, including the identities of the recipients.
- **SC-002** — Changing from B to C leaves only units B and E, each with 60.00. No amount carries over to A, C or D.
- **SC-003** — Clearing the selection removes the previous allocation and requests a participant.
- **SC-004** — The administrator can preview the split for B and E over the internet. A visitor and the person signed in to unit B cannot open that preview or retrieve any of its contents, even though B is a participant.

## Scope and open decisions

This first draft covers full periods and amounts divisible exactly into the smallest currency unit. The values are fictional. The administrator selects participants manually. A final billing policy still needs decisions on partial periods and on who receives a remaining cent. Electricity, individual statements for occupants, notifications and ledger entries are outside this preview.
