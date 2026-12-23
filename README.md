# BH-Lisenhold

A property owner manages rentals privately and shares selected listings through a public catalog. Each installation serves one owner's portfolio.

**Project status** — the Go backend can preview a shared water bill using a read-only unit registry. The tests supply fictional properties. The private API, PostgreSQL adapter and React interface are pending.

## Try the water bill examples

From the repository root, run the examples and the full test suite with Go 1.22 or later. These tests use only the standard library.

```sh
cd backend
go test -v -run '^TestPreviewBill$' ./internal/water/application
go test ./...
```

For a bill of 120.00, selecting four units assigns 30.00 each. Selecting five changes that to 24.00 each. Selecting only B and E assigns 60.00 to each of those two units.

The [preview use case](backend/internal/water/application/preview.go) checks membership before calling the [allocation rule](backend/internal/water/domain/split.go). Pass a full-period label and amounts in integer minor units. Duplicate unit IDs count once. If the amount cannot be divided exactly, the preview returns the unallocated remainder as an error without issuing shares. No charges or payments are recorded.

## Product scope

| Area | Intended behavior |
| --- | --- |
| Public catalog | A sign's QR code opens a listing or collection. Visitors can view rooms, apartments and houses for rent or sale and contact the owner. |
| Private management | One administrator manages the portfolio and reviews each unit's history across occupancies, including leases, deposits, payments and handovers. |
| Unit access | Each unit has its own username. Passwords for units are stored encrypted. Only the administrator can view and copy the current password for manual delivery through WhatsApp. Occupants cannot make payments. Whether they can view their own balances or partial payments remains open. |
| Shared utilities | Select participants for each water bill. For electricity, distinguish individual consumption, the main meter difference, public lighting and other bill items. |

The catalog is for viewing. Contract management, charges, payments and tenant records stay private.

Properties receive consecutive codes automatically, starting at `PROP001`.
Registration generates a stable username from the property code and the
mini-apartment number. Unit 4 at `PROP001` receives `PROP001-DEP04`. The owner
can set the first password immediately or later. Until then, the unit is vacant
and sign-in is unavailable. On a vacant unit, entering a name when setting or
replacing the password starts a stay. A blank name leaves the unit vacant.

To change an occupied unit's password, the owner selects “Finalizar alquiler”.
This ends the stay and revokes access. The unit stays vacant during maintenance.
The next occupant moves in through a separate password action. Viewing or
copying the current password for a resend preserves the stay.

Published listings automatically show “Alquilado” for an active stay and “Libre”
otherwise. Confirming a move-out or a later move-in updates that label.
Other listing edits still require publication.

The [property specification](specs/003-property-management/spec.md) allows private registration of a mini-apartment without any media. Publishing a listing requires at least one photo. Videos and a 3D tour are optional. Once published, the interactive tour takes the main spot in the gallery. Visitors can move between rooms, look around in 360° and open individual photos and videos.

The owner provides walkthrough videos for [assisted tour preparation](specs/003-property-management/plan.md#from-the-owners-footage-to-a-tour) outside the app. The owner can review the resulting model before publication. Automated reconstruction inside the app, paint previews and estimates, and push notifications are future work.

## Start with a specification

Read the [project constitution](.specify/memory/constitution.md) for the hexagonal architecture and the use of React, Go and PostgreSQL. The [access specification](specs/002-identity-access/spec.md) covers unit sign-in, device unlinking and changes of occupant. The administrator's [water allocation examples](specs/001-shared-water/spec.md) have a [technical plan](specs/001-shared-water/plan.md) and [open tasks](specs/001-shared-water/tasks.md).

For a new feature, describe the user outcome and measurable examples first. Resolve open business rules, then plan, break down the work and test the behavior. The Markdown files work without an AI assistant.

### Local tooling

BH-Lisenhold uses the [MIT license](LICENSE). The bundled [GitHub Spec Kit](https://github.com/github/spec-kit) 1.4.0 files in `.specify/` and `.agents/skills/speckit-*/` have their own [MIT notice](.specify/LICENSE).

In Codex, use `$speckit-specify` for a new feature or `$speckit-clarify` on the current draft. Continue with `$speckit-plan`, `$speckit-tasks` and `$speckit-analyze`. See [project instructions](AGENTS.md) for the full workflow.

To check that the first feature resolves in a fresh checkout, run this from the repository root in PowerShell with Python 3.11 or later.

```powershell
$env:SPECIFY_FEATURE_DIRECTORY = 'specs/001-shared-water'
python .specify/scripts/python/check_prerequisites.py --json --require-tasks --include-tasks
```

The command checks artifact discovery, not business correctness. The active feature pointer in `.specify/feature.json` is local to each checkout. Keep real bills, leases, contact information and credentials out of version control.
