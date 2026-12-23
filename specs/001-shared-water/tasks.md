# Tasks — Shared water bill preview

[Specification](spec.md) · [Plan](plan.md) · In progress

## US1 — Equal shares

- [X] T001 [US1] Write failing Go tests for example A, an empty selection and a repeated unit in `backend/internal/water/domain` (FR-002, FR-004).
- [X] T002 [US1] Implement the exact equal-share rule in that package. Surface any unallocated remainder without assigning it to a unit (FR-002).
- [X] T003 [US1] Test and implement the preview use case and unit lookup port in `backend/internal/water/application`. Use a fake registry and reject units from another property (FR-001, FR-004).

## US2 — Changes in participation

- [X] T004 [US2] Add examples B and C to the Go tests. Verify the exact recipients and unchanged total after changing the selection (FR-002, FR-003).
- [ ] T005 [US2] Once the private API and unit registry exist, test and connect the inbound HTTP and outbound PostgreSQL adapters in `backend/internal/water/adapters`. Require an administrator session for every preview request (FR-001, FR-004, FR-005).
- [ ] T006 [US2] Test and implement the React preview in `frontend/src/features/water`. Cover B to C and clearing the selection (FR-003, FR-004).
- [ ] T007 [US2] Verify SC-001 to SC-004 with fictional records over the internet. Test the administrator, a participating unit account and a public visitor in the browser, installed PWA and direct requests. Confirm no posted charges, payments or public catalog changes.
