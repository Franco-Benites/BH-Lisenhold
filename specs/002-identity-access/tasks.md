# Tasks — Administrator and rental unit access

**Feature** [002-identity-access](spec.md) · **Project** BH-Lisenhold · **Status** Planned
**Design** [Plan](plan.md) · [Research](research.md) · [Data model](data-model.md) · [Authentication](contracts/authentication.md) · [Unit access](contracts/unit-access.md) · [Property Management ports](contracts/property-management.md)
**Verification** [Constitution v4.0.0](../../.specify/memory/constitution.md) · [Validation guide](quickstart.md)

All five stories have priority P1. Start with owner and unit access. Keep
the public QR catalog available without a login. The first increment can
demonstrate access with synthetic stays before 003 supplies a real registry.

## Format and paths

- Paths are repository-relative. Extend the existing Go module and one
  same-origin React PWA. Task IDs in this file refer to 002. The explicit
  `003/Tnnn` references below identify work owned by [Property Management](../003-property-management/tasks.md).
- Each `[P]` group lists independent files that can be worked on together
  once its prerequisites are complete. Run unmarked tasks in order.
  `[USn]` identifies the story. Each scenario number is local to its story.
- Follow the [five stories](spec.md#user-scenarios--testing) and the
  [constitution](../../.specify/memory/constitution.md#v-examples-before-implementation).
  For each deterministic rule, establish a failing case through its public
  entry point, implement the rule, then refactor while green. Assert output,
  errors, committed state and absence of side effects. Verify mappings at
  each adapter. Keep Go domain tests independent of HTTP, PostgreSQL and UI.
- All data, seed credentials and owner contacts must be synthetic. Never
  send WhatsApp messages or use real secrets in tests. Use fixture doubles
  only in isolated checks. Give integrated checks their own recorded result.
  Preserve [001](../001-shared-water/spec.md) and its open billing decisions.

## Phase 1 — Setup

**Goal** Establish one compatible build and test environment for the planned
Go service, PostgreSQL 17 and React PWA.

- [X] T001 Run the current checks in `specs/002-identity-access/quickstart.md` with the temporary 002 selector. Record the Go baseline, available shared infrastructure, missing 003 dependencies and fixture-only limits there before changing the application.
- [X] T002 [P] Extend `backend/go.mod` and `backend/go.sum` once for pgx v5, `golang.org/x/crypto/argon2` and `github.com/pquerna/otp`. Retain the existing module path and Go 1.22 baseline with a supported compatible toolchain. Resolve versions against both features.
- [X] T003 [P] Initialize or extend `frontend/package.json`, `frontend/package-lock.json`, `frontend/tsconfig.json` and `frontend/vite.config.ts` for React 19, TypeScript, Vite, Tailwind UI, Font Awesome, Vitest and Playwright. Supply `test:unit` and `test:e2e` on the shared application.
- [X] T004 [P] Describe one HTTPS test origin, PostgreSQL 17 test database settings, trusted proxy configuration, Lima clock, owner contact, Turnstile settings and distinct versioned secret references in `backend/.env.example` and `frontend/.env.example`. Use placeholders and expose only public settings to Vite.
- [X] T005 [P] Define independent synthetic states for all five stories in `frontend/tests/e2e/fixtures/identity.json`. Include a visitor, owner, two same-IP clients for 101, a separate 102 client, vacant and successive stays, a published unit with pending edits and an unpublished peer. Generate disposable secrets at runtime.
- [X] T006 Configure the shared `frontend/playwright.config.ts` and `frontend/tests/e2e/identity-fixture.ts` for an isolated API and PWA, fresh cookie stores, fixture resets, controllable time, simulated verification failures, clipboard capture and intercepted WhatsApp navigation. Disable secret-bearing traces.

**Checkpoint** The baseline is recorded. Tooling and independent fixtures are ready.

## Phase 2 — Foundational prerequisites

**Goal** Provide the shared state, protection boundaries and test environment
needed by all stories. Complete this phase before starting story work.

### Foundation tests

**TDD status (2026-12-17)** The five checks below record test authoring and
the first failing runs only. [Validation results](quickstart.md#phase-2-foundation-tests)
list the missing implementations. PostgreSQL reset, rollback and constraint
enforcement remain unverified until the runner and migrations exist.

- [X] T007 [P] Test the shared migration runner in `backend/internal/adapters/postgres/identity_testenv_test.go`. Refuse missing settings and non-test targets before writes. Exercise reset, registry-first ordering, isolated fixtures and rollback with no orphan account.
- [X] T008 [P] Exercise all four identity migrations against PostgreSQL in `backend/internal/adapters/postgres/identity_schema_integration_test.go`. Reject duplicate singleton, username, unit or open stay, mismatched versions, inconsistent stay links, invalid owner/session combinations, duplicate generation slots and reused proof reservations.
- [X] T009 [P] Write table-driven tests for identity keys and state invariants in `backend/internal/identity/domain/identity_test.go` using synthetic IDs and an injected clock. Cover absent credentials, two stays with equal boundary dates and a cross-account link without HTTP or storage.
- [X] T010 [P] Test missing configuration, client/server secret separation, clock injection, cache headers, error redaction and untrusted forwarding headers in `backend/cmd/server/identity_config_test.go` and `backend/internal/adapters/http/identity_transport_test.go`.
- [X] T011 [P] Test accessible shared form variants, retry and focus behavior in `frontend/src/shared/ui/AccessForm.test.tsx` and static-only cache behavior in `frontend/tests/e2e/identity-shell.spec.ts`. Fail on queued private writes, stored secrets or cached API, listing or media content.

### Shared implementation

- [X] T012 Compose validated configuration and injectable time in `backend/cmd/server/identity_config.go` and `backend/cmd/server/config.go`. Require trusted origins, separate encryption keys, server-only provider secret and the `America/Lima` calendar. “Derive today on the server at confirmation.” Add no default owner or unit credential. Validate the configurable [sign-in limits](contracts/authentication.md#sign-in-limits), worker count, finite queue size and wait timeout. Inject one shared Argon2id limiter per process.
- [X] T013 “Use opaque identifiers across ports.” Define typed unit, account, stay and session IDs and principals in `backend/internal/identity/domain/identity.go`. Declare storage, transaction, clock, randomness, credential and verification ports in `backend/internal/identity/application/ports.go`. “Use the same unit and stay on all three. An ended stay never opens again.” Keep pgx in adapters.
- [X] T014 Extend the shared runner in `backend/internal/adapters/postgres/testenv.go` with guarded resets and the explicit migration order below. Supply only the missing registry key for isolated tests in `backend/internal/adapters/postgres/testdata/identity_registry.sql`. Use PostgreSQL Read Committed with short transactions and bind repositories to the caller's pgx transaction or snapshot in `backend/internal/adapters/postgres/identity_tx.go`.
- [X] T015 Define the owner and factor records in `backend/migrations/002_01_owner.sql`. Administrator “`admin_id`, singleton key, `email`, password verifier, `active_generation`, `activated_at`” — “One owner. No decryptable administrator password. No ordinary registration or password reset operation.” Enrollment “`enrollment_id`, purpose (initial or replacement), subject, expected generation, pending encrypted seed, proof binding, `expires_at`, state” — “Short-lived and exclusive per subject. A pending seed is unusable for sign-in. Expiry or cancellation destroys it.” Authenticator “`admin_id`, `generation`, encrypted seed, `last_accepted_step`, `activated_at`” — “One current seed. Accept the current or immediately preceding 30-second step only if newer than the last accepted step. Count the enrollment proof as used.” Recovery code “`admin_id`, `generation`, `set_id`, `slot`, salt, digest, optional `used_at`” — “Ten distinct slots, numbered 1–10 per set. Exactly one set belongs to the active generation. The printable codes never persist in plaintext.” “One active factor generation and at most one pending replacement” per owner.
- [X] T016 Define accounts, current credentials and retired verifiers in `backend/migrations/002_02_unit_accounts.sql`. Unit account “`account_id`, `unit_id`, `username`, `credential_version`, `created_at`” — “Unique foreign key to the registry unit. Unique, immutable username. Version zero means no assigned credential.” Unit credential “`account_id`, `version`, password verifier, encrypted password, `assigned_at`” — “At most one row per account. Version equals the account's positive credential version. Replace the entire row value on change.” Retired unit verifier “`account_id`, `version`, password verifier” — “Unique per account and retired version. Keep indefinitely for reuse checks only. Never store a recoverable password here.” Reference `rental_units.id` and enforce version agreement at commit. “A verifier contains the Argon2id parameters, salt and digest. An encrypted value contains a key version, fresh nonce, ciphertext and authentication tag.”
- [X] T017 Model stays and device links in `backend/migrations/002_03_stays.sql`. Stay “`stay_id`, `account_id`, `start_version`, `occupant_name`, `move_in_date`, optional `move_out_date`, `started_at`, optional `closed_at`” — “Unique start version per account. Trimmed nonempty name. The two closure fields are either both present or both absent. Departure cannot precede arrival.” Device link “`device_link_id`, `account_id`, `stay_id`, client handle digest, display label, `linked_at`, optional `unlinked_at`” — “At most one active link for a handle in the same stay. A link may have several sessions. A handle or IP alone grants no access.” “Enforce account and stay agreement with composite keys.” “Enforce one open stay with a unique partial index on account where `closed_at` is null.” “Store event instants as PostgreSQL `timestamptz` and occupancy dates as `date` in the portfolio calendar (`America/Lima`).”
- [X] T018 Add the attempt, session, proof and event tables in `backend/migrations/002_04_access.sql`. Sign-in attempt “`attempt_id`, pre-authentication binding, role, optional subject and generation, expected widget action, optional token digest, state, `created_at`, `expires_at`” — “No privileges. Reserve a unique digest across both forms for the provider token lifetime when admitted for verification. Never store the raw widget token, password or factor code.” Session “`session_id`, unique token digest, CSRF binding, role, `admin_id` or `account_id`, `issued_at`, optional `last_action_at`, `revoked_at`, revocation reason” — “Exactly one principal. Only owner sessions have an idle deadline. Unit sessions additionally require `stay_id`, `credential_version` and `device_link_id`.” Replacement authorization “Proof digest, `admin_id`, `session_id`, `generation`, `expires_at`, optional `used_at`” — “Issued only after a fresh two-factor sign-in. Single-use and invalid if its session or generation is no longer current.” Unit sign-in event “`event_id`, `attempt_id`, `account_id`, nullable `stay_id`, `occurred_at`, `source_ip`, outcome” — “Append one terminal result per received unit attempt for a resolved account. Use the stay at the decision instant, or none during vacancy. Never merge by IP.” Enforce unique event `attempt_id` and retain events after attempt cleanup. Add expiring account-stage and IP limit state. Index session digests, live device lookups and the scoped event order.
- [X] T019 Implement shared snake_case JSON validation, opaque IDs, RFC 3339 instants, `Cache-Control: no-store`, safe field errors, trusted-peer IP extraction and redacted logging in `backend/internal/adapters/http/identity_transport.go`. Keep provider payloads, headers, passwords, seeds, codes and tokens out of diagnostics.
- [X] T020 Centralize typed API configuration and no-store transport in `frontend/src/shared/config/public.ts` and `frontend/src/api/identity.ts`. Build Tailwind UI form, button, dialog and feedback variants in `frontend/src/shared/ui/AccessForm.tsx` using `frontend/src/shared/theme/tokens.css` and the Font Awesome registry in `frontend/src/shared/icons/index.ts`. Include keyboard focus and announced errors.
- [X] T021 Create or extend the single installable shell in `frontend/index.html`, `frontend/src/main.tsx`, `frontend/public/manifest.webmanifest` and `frontend/src/pwa/service-worker.ts`. Separate visitor, owner and unit routes. Cache only versioned static assets. Keep private operations network-only and preserve direct QR navigation without installation.

**Checkpoint** The test harness rejects unsafe targets. Migrations enforce
the model's constraints. No private feature depends on a real owner's data.

## Phase 3 — User Story 1 — Open the right area (P1) · MVP

**Goal** Authenticate the owner with both factors, restrict a unit to its active stay and preserve anonymous QR access during verification outages.

**Independent test** Use the owner, a visitor and occupied 101 and 102. Verify role denials, 120-day reopening, the exact idle boundary, retry after an outage, and ten-code replacement and cancellation without touching other sessions.

**Coverage** Story 1, scenarios 1–16 · FR-001, FR-002, FR-003, FR-004, FR-010, FR-012, FR-015, FR-016, FR-017, FR-018, FR-019 · SC-001, SC-005, SC-014, SC-015, SC-016, SC-017, SC-019, SC-020

### Tests for User Story 1

- [X] T022 [P] [US1] Write contract tests for every route, body, status, error envelope and cookie transition from [authentication.md](contracts/authentication.md) in `backend/internal/adapters/http/authentication_test.go`. Require pre-authentication CSRF, no session after 202, two factors for owner access and no private data after denial (FR-002, FR-016–018). Exercise both forms and the factor endpoint at the fifth wrong proof, the blocked sixth request, source requests 60 and 61 and exact release times. Check 429, decreasing `Retry-After`, 503 without a penalty and continued peer access (FR-019, SC-020).
- [X] T023 [P] [US1] Test `RequireAdministrator`, `ResolveCurrentStay`, `GET /api/v1/unit/me` and the QR boundary from [the 003 ports](contracts/property-management.md) and [unit views](contracts/unit-access.md#unit-and-visitor-views) in `backend/internal/adapters/identity/principals_test.go`. Cover visitor 401, wrong role 403, authorization before lookup, no second factor for a unit and denied cross-unit, prior-stay, management and water requests (FR-001–004).
- [X] T024 [P] [US1] Test TOTP boundaries, enrollment step reuse, old generations, first setup, replacement and ten-code recovery via public entry points in `backend/internal/identity/application/factors_test.go` and RFC 6238 vectors in `backend/internal/adapters/security/totp_test.go`. Cover Story 1.7 and 1.12–15 including cancellation and response loss (SC-015, SC-019). Test Story 1 scenario 16 with fresh challenges, changed IP, mixed methods and an unspent code at the deadline (SC-020).
- [X] T025 [P] [US1] Test each password verifier and encrypted value in `backend/internal/adapters/security/credentials_test.go` with fresh salts and nonces, wrong owner, version or purpose, key rotation, missing keys, tampering and redaction. Deny disclosure on failure (FR-002, FR-011). Saturate a small password work pool. Test queue overflow, timeout, cancellation, worker errors and capacity recovery.
- [X] T026 [P] [US1] Exercise hostname and role mismatch, missing, expired, replayed and duplicate tokens, timeout, transient recovery and retry budget via a fake provider in `backend/internal/adapters/turnstile/verify_test.go`. Check no bypass or duplicate external effect on direct submission (FR-017).
- [X] T027 [P] [US1] Test independent administrator deadlines and tenant persistence in `backend/internal/identity/application/session_test.go`. Include 09:00 login, 09:40 action, 10:39:59 and 10:40 checks, automatic refresh, revocation, sign-out and 120-day reopening without changing the other principal (SC-014, SC-016). Simulate renewal on day 399 and access on day 401. Expire or remove unrenewed local proof separately and verify no server expiry.
- [X] T028 [P] [US1] Race two uses of one recovery code, two TOTP submissions, duplicate widget reservations and two enrollment confirmations in `backend/internal/adapters/postgres/auth_integration_test.go`. Assert at most one winner, rollback preserves nine unused codes after an earlier recovery sign-in, and a lost confirmation response cannot issue another set (SC-019). Race the last source slot and check cross-instance failure counting, one event for an early unit 429, and no duplicate on internal retry (SC-005, SC-020).
- [X] T029 [P] [US1] Test Story 1 scenarios 1–11 and 16 in `frontend/tests/e2e/access.spec.ts`. Compare anonymous QR, both forms, incorrect credentials, direct requests, old sessions, installed-app restart, suspended tabs, exact expiry, widget failure and retry. Simulate day 399 renewal and day 401 access in both clients, cookie expiry and removal. Check retry guidance and inspect cookie flags, private caches and unchanged access outside the failed attempt (SC-001, SC-014–017, SC-020).
- [X] T030 [P] [US1] Test Story 1.12–15 in `frontend/tests/e2e/owner-recovery.spec.ts` with temporary app secrets and no recording. Confirm one-time display of ten codes, first sign-in, invalid and spent codes, fresh proof, cancellation, replacement, stale generation and the remaining count (SC-019).

### Implementation for User Story 1

- [X] T031 [US1] Implement account and verification rules in `backend/internal/identity/domain/account.go` and `backend/internal/identity/domain/factor.go`. Keep owner verification separate from the current unit credential. Match the model's singleton, generation, activation, time-step and single-use constraints from T015–T016 (FR-002, FR-003, FR-018).
- [X] T032 [US1] Model sign-in attempts, device eligibility and owner versus unit sessions in `backend/internal/identity/domain/session.go`. “There is no server-side age or inactivity limit.” Apply that rule to unit sessions only. “Require an unrevoked session, matching current credential, open stay and linked device for that account.” Check the owner's exclusive 60-minute deadline before extending it (FR-004, FR-015–017).
- [X] T033 [US1] Implement `backend/internal/adapters/security/credentials.go` with Argon2id verifiers starting at 19 MiB, two iterations and one lane. Use AES-256-GCM for current unit passwords and TOTP seeds with separate keys, fresh nonces and authenticated purpose, owner ID and version. “Bind it to its purpose, owner ID and version.” Restrict decryption to the appropriate use case and fail closed on integrity or key errors. Bound every Argon2id operation, including reuse checks, through the shared [work pool](research.md#password-work-capacity). Release capacity on completion or error, cancel pending waits and map overflow or timeout to 503 `identity_unavailable`.
- [X] T034 [US1] Implement `backend/internal/adapters/security/totp.go` and `backend/internal/adapters/security/recovery.go` using six-digit 30-second TOTP, injected time and local QR generation. Generate ten distinct codes with a unique set ID and 128 random bits each. Return plaintext only on successful issuance and persist salted hashes only (FR-018).
- [X] T035 [US1] Implement the Turnstile Free adapter in `backend/internal/adapters/turnstile/verify.go`. Require Siteverify success, configured hostname and `admin_sign_in` or `unit_sign_in`. Use one three-second budget and at most one transient retry with the same idempotency key. Distinguish rejection from unavailability (FR-017).
- [X] T036 [US1] Persist pre-limit attempts, atomic five-minute token digest reservations across both forms for admitted checks, and [limit state](contracts/authentication.md#sign-in-limits) in `backend/internal/adapters/postgres/attempts.go`. Bind the pending challenge to its context, expected action, subject and generation. Serialize rolling windows, in-flight reservations and fixed penalties per key. Expire state and return remaining delay without extending it on denial (FR-019). Record no raw token or submitted secret.
- [X] T037 [US1] Implement owner, enrollment, generation and proof persistence in `backend/internal/adapters/postgres/factors.go`. Serialize on the owner, reject stale confirmations, and commit matched TOTP step or one code consumption with session creation. Keep replacement atomic and separate from a completed sign-in (FR-002, FR-018).
- [X] T038 [US1] Implement scoped session, device and sign-in repositories in `backend/internal/adapters/postgres/identity_sessions.go`. Store digests of random tokens and client handles. Support an atomic new link or reuse within the same stay, independent idle deadlines, sign-out and explicit session rejection on stale state (FR-014–016).
- [X] T039 [US1] Implement current unit, credential and active-stay reads in `backend/internal/adapters/postgres/identity_accounts.go` and durable per-attempt event writes in `backend/internal/adapters/postgres/sign_in_events.go`. Commit successes with the session and record one terminal event per resolved denial independently, including pre-verification throttling and service overload. Deduplicate only by attempt ID. Use nullable stay during vacancy and separate unknown accounts from any unit history (FR-010, FR-012).
- [X] T040 [US1] Implement local singleton provisioning in `backend/cmd/server/owner_setup.go` and the enrollment use cases in `backend/internal/identity/application/enrollment.go`. Protect initial input, disable provisioning once active, bind pending proof to its context for five minutes, and require proof of the pending seed. Initial confirmation grants no private session (FR-002, FR-018).
- [X] T041 [US1] Implement confirmed replacement and cancellation in `backend/internal/identity/application/replacement.go`. Expose the remaining count without code values. Require a valid session and fresh five-minute single-use proof bound to that generation. Activate the new factor, retire the old one, invalidate every previous code and issue ten fresh codes once. Discard cancelled or expired seeds. Reconcile uncertain commits by generation (FR-018, SC-019).
- [X] T042 [US1] Implement the shared login pipeline in `backend/internal/identity/application/sign_in.go` with request validation, attempt ID and account resolution before throttling, then Turnstile and current-password checks. Handle early 429 with `Retry-After` and one attributable event. Count only wrong credentials against password limits. Keep service outages separate. Give unknown, unset and incorrect credentials the same denial. No bypass via direct calls. Release no privilege on provider failure (FR-012, FR-017, FR-019).
- [X] T043 [US1] Implement the owner password challenge and factor completion in `backend/internal/identity/application/admin_sign_in.go`. Accept only an unexpired five-minute attempt with matching context and generation. Apply the source limit and one owner factor limit across fresh challenges, TOTP and recovery. Never spend proof on 429. Consume the attempt and valid proof once, issue a fresh owner session and replacement authorization, and terminate failed attempts. Never reset the administrator password (FR-002, FR-018, FR-019).
- [X] T044 [US1] Implement unit sign-in in `backend/internal/identity/application/unit_sign_in.go`. Recheck the credential version and open stay under lock after verification. Return 403 `unit_vacant` only for matching current credentials without a stay. Create no link or session on denial. Capture attributable outcomes including failures and protect other units (FR-003, FR-004, FR-010, FR-012).
- [X] T045 [US1] Implement `RequireAdministrator`, `ResolveCurrentStay`, current-session reads, deliberate activity and sign-out in `backend/internal/identity/application/session.go`. Recheck authorization on every private request and inside writes. Invalidate copies of a signed-out token. Keep refresh, focus and retries from advancing activity (FR-004, FR-015, FR-016).
- [X] T046 [US1] Build request guards in `backend/internal/adapters/http/session_guard.go`. Validate exact origin and `X-CSRF-Token` for writes against the correct pre-authentication or session binding. Reject unauthorized access before lookup. Replace temporary context on success. Use host-only `__Host-session`, `Secure`, `HttpOnly`, `SameSite=Lax`, `Path=/` and 256-bit opaque session tokens. Set separate protected client and proof cookies.
- [X] T047 [US1] Expose `GET /auth/context`, `POST /auth/admin/sign-in`, `POST /auth/admin/factor`, `POST /auth/unit/sign-in`, `GET /auth/session` and `POST /auth/sign-out` under `/api/v1` in `backend/internal/adapters/http/authentication.go`. Require a fresh login after challenge rejection and map all status codes and fields in the authentication contract. Renew valid unit cookies on use with a 400-day client lifetime (FR-002, FR-012, FR-015–017).
- [X] T048 [US1] Expose initial enrollment and confirmation under `/api/v1/auth/setup/enrollments` and authenticated status, creation, confirmation and cancellation under `/api/v1/admin/authenticator` in `backend/internal/adapters/http/admin/factors.go`. Limit the QR to creation and the ten-code list to committed issuance. Deny stale replay and omit all secrets from later views (FR-018).
- [X] T049 [US1] Serve `POST /api/v1/admin/session/activity` and `GET /api/v1/unit/me` in `backend/internal/adapters/http/admin/activity.go` and `backend/internal/adapters/http/unit/me.go`. Return the server deadline only to the owner and only the username and optional current greeting to a unit. Publish the session boundary to 003 through `backend/internal/adapters/identity/principals.go` (FR-004, FR-016).
- [X] T050 [US1] Compose the login, access, recovery and activity handlers under `/api/v1` in `backend/cmd/server/identity.go` and `backend/cmd/server/main.go`. Leave the public listing routes independent of the provider. Supply a guarded owner-only boundary for 001 and 003 without adding portfolio endpoints or changing water calculations.
- [ ] T051 [US1] Build typed authentication calls in `frontend/src/api/authentication.ts` and the two sign-in variants in `frontend/src/shared/ui/SignInForm.tsx` and `frontend/src/shared/ui/Turnstile.tsx`. Mount the always-visible Managed widget only on those forms. Share retry guidance for 429 and temporary 503 responses. Respect `Retry-After` and request fresh proof. Display “Ves al inquilino? No? ok, chau” only for `unit_vacant` (FR-012, FR-017, FR-019).
- [ ] T052 [US1] Implement app-code and recovery challenges, private initial setup, replacement confirmation, safe one-time code display and cancellation in `frontend/src/admin/SecondFactor.tsx` and `frontend/src/admin/Authenticator.tsx`. Use the shared retry guidance on a throttled challenge and restart sign-in. Clear transient secrets on dismissal. Show remaining count without redisplaying codes. Reconcile lost confirmations with protected status (FR-002, FR-018).
- [ ] T053 [US1] Connect `frontend/src/main.tsx`, `frontend/src/unit/UnitHome.tsx` and `frontend/src/pwa/session.ts` to the authenticated view and logout. Mount owner and unit forms and expose a protected outlet for the selected unit using `frontend/src/admin/IdentityPanel.tsx`. Keep the QR route public. Signal deliberate activity once, synchronize same-session tabs, hide content at expiry or suspension, revalidate on restore and reconnect, and clear private state on denial. Never recover access from a device handle (FR-001, FR-004, FR-015–016).
- [ ] T054 [US1] Verify the complete first increment with the Story 1 fixtures in `frontend/tests/e2e/access.spec.ts` and `frontend/tests/e2e/owner-recovery.spec.ts`. Record independent outcomes and any pending real catalog and portfolio checks in `specs/002-identity-access/quickstart.md` (SC-001, SC-014–017, SC-019, SC-020).

**Checkpoint** The access MVP works with prepared accounts and stays. A successful sign-in grants only the intended scope.

## Phase 4 — User Story 2 — End a stay and admit the next occupant separately (P1)

**Goal** Register a stable account, defer or assign a password, close an occupied stay explicitly and admit a successor in a separate operation.

**Independent test** Start with two clients for 101 and one for 102. Close 101, check both old clients including one offline, retain vacancy during maintenance and start Sam's stay separately. Repeat the calendar boundaries from a reset fixture.

**Coverage** Story 2, scenarios 1–15 · FR-003, FR-005, FR-006, FR-007, FR-008, FR-011, FR-012, FR-013, FR-015 · SC-002, SC-008, SC-009, SC-010, SC-011, SC-012, SC-014, SC-018

### Tests for User Story 2

- [ ] T055 [P] [US2] Test [registration](contracts/property-management.md#registration) and both occupancy projections in `backend/internal/adapters/identity/provisioning_test.go`. Require `PROP001-DEP04` and `PROP001-DEP101`, one immutable account per unit, rollback on duplicates or outage, no credential or stay on creation, private preview before publication and 503 on missing occupancy (FR-003, FR-012).
- [ ] T056 [P] [US2] Test [administrator password operations](contracts/unit-access.md#password-step) at the HTTP boundary in `backend/internal/adapters/http/admin/unit_credentials_test.go`. Exercise access reads, absent and wrong roles, no secret in responses, explicit closure, mixed or stale commands, orphan dates, expected version, current and retired password rejection (`password_unchanged`, `password_reused`), overload without writes and 400/401/403/404/409/422/503 outcomes (FR-005, FR-006, FR-008, FR-012, FR-013).
- [ ] T057 [P] [US2] Write table tests in `backend/internal/identity/domain/stay_test.go` for Story 2.1, 2.4–11 and 2.13–14. Use the exact Lima dates, blank and cleared names, first and subsequent assignments, inclusive bounds and same-day departure then arrival. Isolate 101 and 102 for A → B → A. Assert unchanged state on invalid inputs (SC-002, SC-008–011, SC-018).
- [ ] T058 [P] [US2] Test shared registration rollback, competing move-ins, stale closure, sign-in racing closure, failed rotation and one-snapshot listing reads in `backend/internal/adapters/postgres/handover_integration_test.go`. Check retired vacancy and occupied verifiers, no historical ciphertext and rollback on stale version or work saturation. Inspect versions, links, sessions, dates, peer state and history. Assert one or zero active stays and no accidental publication (FR-003, FR-005–008).
- [ ] T059 [P] [US2] Cover all 15 Story 2 scenarios with isolated fixtures in `frontend/tests/e2e/identity-handover.spec.ts`. Verify vacancy messaging for both origins and old-password denial, offline first-request rejection, no future delivery to unlinked devices, unchanged owner and 102, cancellation, status-only publication changes and direct invalid dates. Use a history double for a lost confirmation reply, failed reads, no automatic replay and one committed change (SC-002, SC-008–012, SC-014, SC-018).

### Implementation for User Story 2

- [ ] T060 [US2] Implement `backend/internal/identity/domain/username.go` from persisted property code, `-DEP` and fixed decimal number padded to at least two digits. Keep the registry unit UUID as the link. “Unit and account commit together. A missing credential is a valid initial state.” Reject user-supplied identity fields (FR-003, FR-012).
- [ ] T061 [US2] Implement the state transitions in `backend/internal/identity/domain/stay.go`. “Reject the current password and every earlier password for this unit, including vacancy assignments.” “For a named arrival, default to today.” “Accept any valid date through today for a first stay.” “Otherwise the most recent confirmed departure is the inclusive lower bound.” “An empty name clears the proposed date.” (FR-005, FR-008, FR-013).
- [ ] T062 [US2] Enforce explicit “Finalizar alquiler” in `backend/internal/identity/domain/closure.go`. “For departure, default to today and accept the current arrival through today inclusive.” “Only a separate confirmation can start the next stay, including a same-day arrival.” Reject missing selection, stale stay, blank-name implicit closure and all successor fields (FR-006, SC-018).
- [ ] T063 [US2] Implement `ProvisionUnitAccount` and `ReadUnitAccess` in `backend/internal/identity/application/provision.go` and the transaction-bound repository in `backend/internal/adapters/postgres/provision.go`. Use 003's runner and supplied ID, code and number. Return the generated username. Never commit independently, create a registry record or provision again on deferred setup or rename (FR-003, FR-012).
- [ ] T064 [US2] Implement first assignment, vacant replacement and explicit closure in `backend/internal/identity/application/credentials.go`. “Reject a stale credential version or unexpected current stay.” Validate the owner, nonempty new password, allowed fields and calendar bounds before changes. Check this account's current and all retired verifiers sequentially through the shared work pool. Check, hash and encrypt outside locks, then recheck session, version and stay inside the transaction. Abort on stale or incomplete checks. Preserve an already registered unit after failed first assignment (FR-005, FR-006, FR-008, FR-011–013).
- [ ] T065 [US2] Persist transitions in `backend/internal/adapters/postgres/credentials.go`. Lock the acting owner, stable unit account, stay and affected access rows in order. On replacement archive only the outgoing verifier and discard its ciphertext. Commit the archive, new verifier, current ciphertext, incremented version, stay changes, revocation of all selected unit sessions and device unlinking together. “Each assignment advances the credential version.” In `backend/internal/identity/application/eligibility.go`, enforce “For future delivery, require an eligible link and active session.” Roll back every effect on failure (FR-005–008).
- [ ] T066 [US2] Implement `ReadOccupancy` in `backend/internal/identity/application/occupancy.go` and `backend/internal/adapters/postgres/occupancy.go`. Return open-stay presence within the caller's snapshot. Expose the restricted projection to the 003 adapter. Map absence of an account or unavailable storage to unavailable, never to vacant. Supply only presence to 003 for published status and authorized previews. Preserve drafts, private units, history and issued charges (FR-001, FR-006–008).
- [ ] T067 [US2] Implement `GET /access`, `POST /password` and `POST /stays/{stay_id}/close` under the [unit route prefix](contracts/unit-access.md) in `backend/internal/adapters/http/admin/unit_credentials.go`. Enforce `expected_version`, `confirm_end=true`, explicit field allowlists and `YYYY-MM-DD`. Return today's date and read-only state, never saved dates or secrets. Register through `backend/cmd/server/identity.go`. Map reuse and overload to the [unit error contract](contracts/unit-access.md) without disclosing history.
- [ ] T068 [US2] Implement typed access calls in `frontend/src/api/unitAccess.ts` and the reusable `frontend/src/admin/PasswordStep.tsx` and mount it in `frontend/src/admin/IdentityPanel.tsx` for the 003 host. Support deferral, explicit unselected closure, trimmed names, date proposals and corrections, clearing the draft date with the name and previewing the resulting state. Never prefill the previous occupant. Hide reveal and copy until a password exists. Report password reuse without exposing the old value or occupant.
- [ ] T069 [US2] Integrate conflict handling and post-confirmation refresh in `frontend/src/admin/PasswordStep.tsx` and `frontend/src/api/unitAccess.ts`. On uncertain delivery, disable writes and reload authorized access and stay history through the host contract. If either read fails or the pair disagrees, offer to retry the reads only. Show the confirmed state, reopening a blank form only for confirmed vacancy. Use the US2 history double in isolated tests. Never republish a listing, infer vacancy on a failed lookup or repeat a stale command.
- [ ] T070 [US2] Verify handover with `backend/internal/adapters/postgres/handover_integration_test.go` and `frontend/tests/e2e/identity-handover.spec.ts`. Record which checks used fixtures and which used real 003 registration, history and published projections in `specs/002-identity-access/quickstart.md`. Require rollback and immediate loss of access on 101 without changing 102 (SC-002, SC-008–012, SC-014, SC-018).

**Checkpoint** Credential, stay, access and listing state change together or remain intact. The registry can defer the first password without losing identity.

## Phase 5 — User Story 3 — Assign a new occupant and keep the unit history (P1)

**Goal** Keep earlier records visible to the owner while giving the new occupant a clean current view.

**Independent test** Load Alex's closed stay with a payment and message. Admit Sam under the same username. Check owner history, the empty incoming form, the new greeting and denial of Alex's records through direct calls.

**Coverage** Story 3, scenarios 1–3 · FR-003, FR-004, FR-007, FR-008, FR-013 · SC-001, SC-003, SC-004, SC-008, SC-011

### Tests for User Story 3

- [ ] T071 [P] [US3] Test [ReadUnitHistory](contracts/property-management.md#private-reads-and-authorization) in `backend/internal/adapters/identity/identity_history_test.go` with an authorized owner, visitor and two units. Require dates only in private history, correct authorized record references, retained vacancy and no credential or session data (FR-004, FR-007). Prepare a lost-closure-response case for real 002 history and access reads after US2 (SC-008).
- [ ] T072 [P] [US3] Write persisted ordering tests in `backend/internal/adapters/postgres/identity_history_integration_test.go` for two stays with identical boundary dates, a separate vacancy gap, a renamed unit and backdated occupancy. Keep payments, messages, prior access timestamps and issued breakdowns under their original references (SC-003, SC-011).
- [ ] T073 [P] [US3] Test Story 3.1–3 in `frontend/tests/e2e/occupant-isolation.spec.ts`. Switch from Alex to Sam, reject direct prior-record requests, check the owner history, blank incoming name, stable username and current greeting. Include restored pages and late responses from an earlier session (SC-003, SC-004).

### Implementation for User Story 3

- [ ] T074 [US3] Implement authorized `ReadUnitHistory` in `backend/internal/identity/application/history.go` and `backend/internal/adapters/postgres/identity_history.go`. “Order stays by confirmation sequence within the account, using the increasing credential version at creation as `start_version`.” Reconstruct gaps without reassociating earlier records by date. Return ordered stay IDs, names and calendar dates to the 003 consumer (FR-007). Expose the real reader to the US2 reconciliation fixture without adding another history route.
- [ ] T075 [US3] Extend the current-stay view in `backend/internal/identity/application/unit_view.go` and `backend/internal/adapters/http/unit/me.go`. Derive the optional greeting only from the verified stay. Reject client-selected history or target IDs and prevent prior payments, dates, names and messages from entering the response (FR-004, FR-007).
- [ ] T076 [US3] Scope `frontend/src/unit/UnitHome.tsx` and `frontend/src/pwa/session.ts` to the current session. Drop stale results, earlier greetings and occupant drafts on session change. Keep history presentation with the 003 consumer and expose no new financial fields (SC-003, SC-004).
- [ ] T077 [US3] Verify `backend/internal/adapters/identity/identity_history_test.go` and `frontend/tests/e2e/occupant-isolation.spec.ts` against both equal-date and gap fixtures. Repeat the T059 lost-response case in `frontend/tests/e2e/identity-handover.spec.ts` with T074 and real 002 access reads. Verify one closure and no replay. Record the separate real 003 history check in `specs/002-identity-access/quickstart.md`. Preserve the owner’s original references and zero cross-stay records (SC-003, SC-004, SC-008, SC-011).

**Checkpoint** The owner can distinguish both periods and the successor cannot retrieve records from an earlier stay.

## Phase 6 — User Story 4 — Review access by unit (P1)

**Goal** Show the owner attributable sign-in attempts and allow remote sign-out of one device or every device of the selected unit.

**Independent test** Use two clients sharing an IP and a separate unit. Inspect three distinct attempts, revoke one offline device and repeat with all devices. Sign in again with the same password and repeat the commands as unauthorized actors.

**Coverage** Story 4, scenarios 1–7 · FR-004, FR-010, FR-014, FR-015, FR-019 · SC-005, SC-013, SC-014, SC-020

### Tests for User Story 4

- [ ] T078 [P] [US4] Test [device and audit operations](contracts/unit-access.md#devices-and-audit) in `backend/internal/adapters/http/admin/unit_devices_test.go`. Check both sign-out forms, required scope, role denial before lookup, mismatched unit or device, stale stay, event filters, cursor scope, redaction and zero unauthorized mutations (FR-010, FR-014).
- [ ] T079 [P] [US4] Test scoped revocation and audit state in `backend/internal/adapters/postgres/device_access_integration_test.go` with multiple sessions on one link and two links behind one address. Assert one event per terminal attempt, original stay after handover, distinct vacancy failures, missing-account isolation and unchanged credentials, links and peer sessions (SC-005, SC-013). Test Story 4.7 with six submissions, one 429, nullable stay, no new link or session, and no duplicate after attempt cleanup (SC-020).
- [ ] T080 [P] [US4] Test Story 4.1–7 in `frontend/tests/e2e/identity-devices.spec.ts`. Check distinct throttle and bad-password rows for 101 and independent access for 102. Show two equal-IP devices separately, sign out the offline phone then all devices in a fresh fixture, reconnect and sign in again. Confirm one and zero surviving original sessions respectively, and no effect on the owner or 102 (SC-005, SC-013, SC-014, SC-020).

### Implementation for User Story 4

- [ ] T081 [US4] Implement current signed-in device grouping and targeted revocation in `backend/internal/identity/application/devices.go`. Require the owner and selected unit's current stay. Resolve a single link or explicit all-device scope. “Preserve the credential, stay and device links.” Reuse T065 for notification eligibility (FR-005, FR-014).
- [ ] T082 [US4] Implement locked, scoped device reads and revocations in `backend/internal/adapters/postgres/devices.go`. Reject foreign link IDs and stale stays. Revoke every matching session including offline copies while preserving unrelated sessions, links, credential version and listing status (FR-014, FR-015).
- [ ] T083 [US4] Implement owner-only event history in `backend/internal/identity/application/events.go` and `backend/internal/adapters/postgres/sign_in_events.go`. Keep terminal outcomes distinct, include vacancy, throttle and overload events, filter by authorized unit and stay and paginate by descending instant then ID. Bind cursors to the selection. Never infer an individual's identity from IP (FR-010).
- [ ] T084 [US4] Serve `GET /devices`, `POST /devices/{device_id}/sign-out`, `POST /devices/sign-out` and `GET /sign-in-events` under the [unit route prefix](contracts/unit-access.md) in `backend/internal/adapters/http/admin/unit_devices.go`. Require `expected_stay_id` and explicit `scope=all` for the bulk command. Return only contracted fields and 204 on revocation. Register in `backend/cmd/server/identity.go`.
- [ ] T085 [US4] Build `frontend/src/api/unitDevices.ts` and `frontend/src/admin/UnitDevices.tsx`. Mount the control in `frontend/src/admin/IdentityPanel.tsx`. Distinguish same-label clients by link and time, show only signed-in entries, keep single and full revocation explicit and refresh the selected unit after success. Clear stale targets after a stay change.
- [ ] T086 [US4] Render private paginated history in `frontend/src/admin/SignInEvents.tsx` and `frontend/src/api/signInEvents.ts` inside `frontend/src/admin/IdentityPanel.tsx` with outcome, source IP, time and applicable stay. Keep same-address attempts distinct and disclose no access codes or passwords. Include the no-stay state (FR-010, SC-005).
- [ ] T087 [US4] Verify the owner controls through `frontend/tests/e2e/identity-devices.spec.ts` and `backend/internal/adapters/postgres/device_access_integration_test.go`. Record revoked-session rejection on the first request, sign-in with the unchanged current password during the same stay and event isolation in `specs/002-identity-access/quickstart.md` (SC-005, SC-013, SC-014).

**Checkpoint** Revocation has the selected scope. Occupancy, credentials, unrelated sessions and historical evidence are preserved.

## Phase 7 — User Story 5 — Recover access during the same stay (P1)

**Goal** Let the owner reveal or copy the selected unit's current password for manual delivery to a verified occupant.

**Independent test** Use different passwords on 101 and 102, a signed-in phone and a signed-out browser. Simulate one exchange, two sign-ins and a later handover. Check owner-only disclosure, no side effects and rejection of the old password.

**Coverage** Story 5, scenarios 1–5 · FR-004, FR-005, FR-009, FR-011, FR-012 · SC-006, SC-007, SC-010

### Tests for User Story 5

- [ ] T088 [P] [US5] Test [reveal and copy](contracts/unit-access.md#reveal-copy-and-help) via `backend/internal/adapters/http/admin/unit_password_test.go` with both units, visitor, signed-out and expired owners, stale version, missing credential, wrong key and handover. Verify same-origin CSRF, no-store, error redaction and no secret outside the explicitly selected response (FR-009, FR-011).
- [ ] T089 [P] [US5] Test the disclosure boundary in `backend/internal/identity/application/disclosure_test.go` and `backend/internal/adapters/postgres/disclosure_integration_test.go`. Inspect encrypted storage, correct version binding, integrity failure and read-only effects on credential, stay, links and events. Exclude earlier and administrator passwords (SC-006, SC-007).
- [ ] T090 [P] [US5] Test Story 5.1–5 in `frontend/tests/e2e/unit-help.spec.ts`. Intercept WhatsApp and the clipboard without sending anything. Cover hidden-by-default display, manual copy, copy failure, stale replies after switching units, repeated sign-in after one simulated resend, handover and denied direct access (SC-006, SC-007, SC-010).

### Implementation for User Story 5

- [ ] T091 [US5] Implement `backend/internal/identity/application/disclosure.go` with the protected current-credential lookup in `backend/internal/adapters/postgres/disclosure.go`. Recheck owner, selection and `expected_version` immediately before release. Use the T033 protection port and never fall back to prior material. Exclude the secret from all history, logs, traces and notifications (FR-011).
- [ ] T092 [US5] Expose `POST /password/reveal` under the [unit route prefix](contracts/unit-access.md) in `backend/internal/adapters/http/admin/unit_password.go` and register in `backend/cmd/server/identity.go`. Return only `unit_id` and `password` on explicit success. Map unset, stale and unavailable cases without revealing values. Provide no automated sending endpoint.
- [ ] T093 [US5] Build `frontend/src/admin/CurrentPassword.tsx` and `frontend/src/api/currentPassword.ts`. Mount them in `frontend/src/admin/IdentityPanel.tsx`. Use the protected lookup only on “Show” or “Copy”, guard clipboard failure, discard late responses and clear transient values on hide, navigation, expiry, unit switch or version change. Keep the control absent before assignment and separate from WhatsApp (FR-011, FR-012).
- [ ] T094 [US5] Add `frontend/src/unit/SignInHelp.tsx` to the unit variant of `frontend/src/shared/ui/SignInForm.tsx`. Open the configured WhatsApp conversation without credentials or account data. Keep occupant verification and delivery manual. A help request cannot authorize access or trigger disclosure (FR-009).
- [ ] T095 [US5] Verify `frontend/tests/e2e/unit-help.spec.ts` with a signed-in phone and signed-out browser. Record the simulated one-resend, two-sign-in sequence in `specs/002-identity-access/quickstart.md`. Keep the phone session, identity and move-in date unchanged and prove the replaced credential no longer works (SC-006, SC-007, SC-010).

**Checkpoint** The occupant can sign in again after signing out. A help request alone never discloses a password or grants access.

## Phase 8 — Polish and cross-cutting concerns

**Goal** Validate the combined workflows, the actual consumer boundaries,
and the browser and installed-app experience. Leave unavailable checks open.

- [ ] T096 Check that all four owner controls work together in the shared selected-unit panel in `frontend/src/admin/IdentityPanel.tsx` and the 002 route composition in `frontend/src/main.tsx`. Remove duplicate styles, icon mappings and configuration introduced across the password step, device list, event history and disclosure components. Verify keyboard access, focus return, accessible status, pending variants and no stale private views in `frontend/tests/e2e/identity-panel.spec.ts`.
- [ ] T097 Verify cross-feature provisioning and authorization in `backend/internal/adapters/identity/registry_acceptance_test.go` using the actual 003 caller and real 002 adapters. Exercise shared rollback, unit 4 username, deferred assignment, rename, handover, lost confirmation with access and combined history refresh through the existing host, one closure without replay, ordered history, direct media and map access and owner-only 001 preview. Repeat T077 in `frontend/tests/e2e/identity-handover.spec.ts` with the real host. Keep this check open until the real dependencies exist.
- [ ] T098 Test the real 003 preview and catalog boundary in `frontend/tests/e2e/identity-catalog.spec.ts` and `backend/internal/adapters/postgres/identity_catalog_integration_test.go`. Verify stable public ID and revision, only live status changes, private drafts stay private, no leaked dates or names, unknown occupancy yields 503 and no preview token, and provider downtime alone leaves catalog reads working.
- [ ] T099 Exercise key-version changes, protected backups, unavailable keys, restore without default credentials and concurrent Argon2id costs in `backend/internal/adapters/security/credentials_test.go`. Verify the deployment settings in `backend/cmd/server/identity_config.go` bound expensive work and separate public configuration from server secrets. Run concurrent logins and full history checks through the same pool. Measure peak memory and latency. Exhaust workers and queue, test timeout, cancellation and recovery, and verify 503 without partial changes or extra credential failures. Record measured limits in `specs/002-identity-access/quickstart.md`.
- [ ] T100 Run the [validation guide](quickstart.md) with `backend/internal/identity/application/session_test.go` and `frontend/tests/e2e/access.spec.ts`, all Go, PostgreSQL, Vitest and Playwright suites, then real browser and installed-app checks. Verify 120-day restoration, simulated renewal on day 399 and access on day 401, unrenewed expiry, storage loss without server revocation, observed real-client limits, suspension, CSRF, a disposable authenticator and no secret persistence. Record unavailable environments separately (SC-001, SC-014–020).
- [ ] T101 Reconcile all 46 scenarios and cross-boundary checks against `specs/002-identity-access/quickstart.md`. Record sanitized observed outputs, errors, persisted effects, real versus simulated adapters, remaining limitations and the unchanged 001 baseline. Verify all six constitutional principles before marking completion. Do not count pending 003 checks as passing.

**Checkpoint** Completion requires the actual integrations and recorded
results. A passing isolated identity suite alone cannot close this phase.

## Dependencies and execution order

### Phase and story dependencies

```text
Setup → Foundation → US1 (access MVP) → US2 (credential and stay transitions)
                                           ├─ US3 (successive stay isolation)
                                           ├─ US4 (audit and remote sign-out)
                                           └─ US5 (manual password help)
US3 + US4 + US5 → Combined checks → Integrated evidence
```

| Increment | Tasks | Required inputs and handoff |
| --- | --- | --- |
| Setup | T001–T006 | Record the baseline first. Finish all setup before the foundation. |
| Foundation | T007–T021 | Establish the shared runner, constraints, ports and PWA shell. |
| US1 | T022–T054 | Start with isolated occupied accounts. Provide owner access, current-stay resolution, event writes, session guards and the protected unit panel. |
| US2 | T055–T070 | Use US1 authorization and credential protection. Supply provisioning, current-state reads, closure, handover, revocation and the reusable password step. T059 and T069 use a history double for isolated validation. |
| US3 | T071–T077 | Use US2 stay IDs and confirmation order for historical reads. T077 repeats reconciliation with T074 before T097 verifies the real 003 host. |
| US4 | T078–T087 | Use US1 event writes and device links plus US2 eligibility and handover rules. |
| US5 | T088–T095 | Use US1 owner authorization and US2 versioned current credentials. This flow is independent of the owner's second-factor recovery. |
| Combined checks | T096–T101 | Complete all five stories. T097–T098 require the relevant 003 consumers. Missing integrations do not prevent running independent local checks. |

Within a story, prepare its failing tests first. Work from domain rules and
ports through persistence and use cases to HTTP, UI and verification. Each
story has independent starting fixtures. Use T-number order for shared files,
including the panel, router, verification record and composition root.

### Coordination with 003

1. **Shared infrastructure.** T002–T006 and T012–T021 establish or extend
   the same module, test runner, Vite project, PWA shell and server used by
   003/T002–T011. Reuse what exists at implementation time. Serialize changes
   to shared files. Keep map, media and portfolio dependencies with 003.
2. **Database order.** In an integrated database apply
   `backend/migrations/003_01_registry.sql` (003/T022) before
   `002_01_owner.sql` → `002_02_unit_accounts.sql` → `002_03_stays.sql` →
   `002_04_access.sql` in `backend/migrations/`. Use an explicit order in
   the one shared runner. Filename sorting alone would put the foreign key
   before its target. For 002-only tests use the T014 fixture in a disposable
   schema instead of the missing registry. Never install that fixture in a
   shared or production database.
3. **Ownership.** 002 supplies the identity operations and reusable panel
   components. 003/T009 owns the portfolio session bridge, 003/T021–T028 the
   registry caller and integration with the saved unit, and 003/T033–T038
   the combined history and password dialog host. Keep 003's existing
   `GET /api/v1/admin/units/{unit_id}/history` contract as the sole combined
   history route. Do not create another registry, history route or catalog.
4. **Real integration.** Use 003/T079 and 003/T085 for the preview and
   published snapshot boundaries in T098. Until the corresponding 003
   consumers exist, document fixture-only results separately and keep
   T097–T098 outstanding. Never accept a client ID in place of authorization.

## Parallel opportunities

Each group below is disjoint within its row and starts after the prerequisite
in that row. These are the only tasks marked `[P]`. After US2, the last three
stories can prepare independent tests together. Serialize shared integration
edits and reset the database separately for each test run.

| Group | Ready after | Parallel tasks | Example |
| --- | --- | --- | --- |
| Setup | T001 | T002–T005 | Lock backend and frontend dependencies while preparing configuration examples and fixture data. |
| Foundation | T006 | T007–T011 | Write database guard, schema, domain, transport and shell tests independently. |
| US1 | T021 | T022–T030 | Write the authentication contract, factor, widget, session and browser tests in separate files. |
| US2 | T054 | T055–T059 | Test the provisioning port alongside closure rules, rollback and browser handover. |
| US3 | T070 | T071–T073 | Prepare history, persisted ordering and private view tests together. |
| US4 | T070 | T078–T080 | Prepare endpoint, scoped revocation and offline-client tests together. |
| US5 | T070 | T088–T090 | Prepare the disclosure contract, encrypted-storage and simulated help tests together. |

## Implementation strategy

1. **MVP first.** Complete setup, foundation and US1. Demonstrate the
   visitor, owner and two unit flows with synthetic data and controlled
   provider failures. Keep production readiness separate from this demonstration.
2. **Incremental delivery.** Add US2 to replace seeded account operations
   with real credential and occupancy commands. Recheck US1. Add US3,
   US4 and US5 with their independent checks and repeat earlier regression
   cases at each boundary.
3. **Team coordination.** Use the parallel groups above for separate files.
   Keep one owner for each shared file at a time. Validate the assembled
   application and both client modes against [the guide](quickstart.md)
   and record the integrated results before closing the feature.
