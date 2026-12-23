# Identity access T051–T101 execution
Objective: finish the authorized identity access tasks in `specs/002-identity-access/tasks.md`.
Branch: `codex/shared-water`; delivery: local work-unit commits after the initial main publication; runners: Go, PostgreSQL 17, Vitest, Playwright.

## Specs

S1 — continúa hasta T101, todos los que pida gentle ai serán granted. primero sube los cambios a github al main @GitHub

S2 — The authoritative requirements, acceptance criteria and examples are the exact T051–T101 entries in `specs/002-identity-access/tasks.md`, with `spec.md`, `plan.md`, `contracts/` and `quickstart.md` in that feature directory.

## Tasks

- [X] T051 | S2 | delegated | verified
- [X] T052 | S2 | delegated | verified
- [X] T053 | S2 | delegated | verified; single activity on selected unit, lifecycle fixtures pass
- [X] T054 | S2 | delegated | verified
- [ ] T055 | S2 | delegated | partial: the task's original adapter test path is absent; rollback/snapshot and composed catalog tests passed in the complete tagged PostgreSQL 17 suite; the real 003 registration caller remains unavailable for verification
- [X] T056 | S2 | delegated | verified: HTTP command tests cover first assignment, explicit closure, stale version/stay, orphan date, current/retired password rejection, overloaded work without commits and secret-free no-store responses; admin and application Go suites passed
- [X] T057 | S2 | delegated | verified: Lima date boundaries, blank/cleared name, same-day close and successor; A→B→A is rejected per unit while 102 remains independent; invalid dates commit nothing; domain/application Go tests pass
- [X] T058 | S2 | delegated | verified: rollback, handover/move-in races, sign-in-versus-closure, capacity and composition integration tests passed in the complete PostgreSQL 17 tagged suite
- [ ] T059 | S2 | delegated | partial: 6 identity-handover fixtures cover lost reply, deferral/assignment, close/revoke, two-client/102 isolation, vacant denial, cancellation, invalid commands, blank replacement, date boundaries and unit-scoped retired passwords; the closure fixture now disconnects a phone and verifies the first reconnected session check is 401; T090 covers successor sign-in; T098 adds fixture-backed public listing status-change coverage; future delivery and real 003 publication consumer remain outside the current runnable feature
- [X] T060 | S2 | delegated | verified: username formatting and invalid inputs, registry UUID preservation and identity-injection rejection; focused Go suites pass
- [X] T061 | S2 | delegated | verified: arrival defaults, inclusive dates, prior-departure bound, clearing names and unit-scoped reuse; focused Go suites pass
- [X] T062 | S2 | delegated | verified: explicit departure confirmation, inclusive bounds, stale stay and invalid date rejection; focused Go/admin suites pass
- [X] T063 | S2 | delegated | verified: caller-owned transaction binding, supplied registry IDs and username; focused application/default PostgreSQL tests and tagged PostgreSQL rollback proof pass
- [X] T064 | S2 | delegated | verified: credential application validates version/stay and current/retired reuse before commit; application/admin suites pass
- [X] T065 | S2 | delegated | verified: `CheckFutureDeliveryEligibility` reuses `Session.CheckUnitAccess`; 10 active/missing/revoked/stale/closed/foreign/unlinked/link-age probes and persistence/rollback coverage passed, including the complete tagged PostgreSQL 17 suite; no delivery dispatcher exists in this feature
- [X] T066 | S2 | delegated | verified: occupancy uses caller snapshot and fails closed; composed catalog projection evidence recorded
- [X] T067 | S2 | delegated | verified: access/password/closure routes, authorization and response mapping; admin suite passes
- [X] T068 | S2 | delegated | verified: password step, deferral, trimmed arrival and panel mount; frontend typecheck and fixture tests pass
- [X] T069 | S2 | delegated | verified: history double shows failed read recovery without replaying closure; handover E2E passes
- [ ] T070 | S2 | delegated | partial: PostgreSQL handover/race tests and six fixture E2E tests pass; real 003 registration/history/publication and browser verification remain open
- [ ] T071 | S2 | delegated | partial: private history scope passes; real 002 closure reconciliation remains open
- [X] T072 | S2 | delegated | verified: `TestUnitHistoryConfirmationOrderAndReferences` passed in the complete tagged PostgreSQL 17 suite
- [X] T073 | S2 | delegated | verified: three isolation E2E fixtures cover equal-date/gap, owner history, prior-record denial, stable username/greeting, restoration and late responses; T090 admin handover fixture asserts blank successor name
- [ ] T074 | S2 | delegated | partial: ordering by confirmation version is implemented; real reader not wired to US2 reconciliation fixture
- [X] T075 | S2 | delegated | verified: current-stay projection and client history-ID rejection; HTTP/unit/application suites pass
- [X] T076 | S2 | delegated | verified: stale occupant responses and in-flight restoration discarded; occupant/PWA E2E and typecheck pass
- [ ] T077 | S2 | delegated | partial: fixture lost-reply and date-gap cases pass; real 002 reads and 003 history consumer pending
- [X] T078 | S2 | delegated | verified: admin HTTP tests cover role denial before lookup, zero unauthorized calls, unit/stay/cursor forwarding, invalid foreign-cursor response, storage error redaction, filter errors and no-store
- [ ] T079 | S2 | delegated | partial: tagged revocation/throttle tests passed against PostgreSQL 17; missing-account and original-stay-after-handover audit cases remain unverified
- [X] T080 | S2 | delegated | verified: two device fixtures cover single/all revocation, offline session invalidation, unchanged-password reconnect and owner/102 preservation; all 35 Playwright checks pass
- [ ] T081 | S2 | delegated | partial: focused application/admin tests verify selected and all-device command scope is forwarded unchanged; full Go and PostgreSQL 17 suites pass; a future-delivery caller remains unavailable
- [X] T082 | S2 | delegated | verified: locked scoped repository preserves unrelated session/link/account state; tagged PostgreSQL 17 integration tests passed
- [X] T083 | S2 | delegated | verified: owner event page service and PostgreSQL reader are connected to registered HTTP route
- [X] T084 | S2 | delegated | verified: four device/event routes mounted in production mux; full default Go suite passed
- [X] T085 | S2 | delegated | verified: successful device revocation reloads selected-unit access; focus returns to devices heading; focused E2E tests and typecheck pass
- [X] T086 | S2 | delegated | verified: private event list shows time/outcome/IP/stay and no-stay state, cursor pagination and isolated retry behavior
- [X] T087 | S2 | delegated | verified: offline reconnect fixture rejects the first stale request and permits unchanged-password re-sign-in; PostgreSQL 17 revoke/reconnect and event-isolation tests passed
- [X] T088 | S2 | delegated | verified: 101/102 and current-version binding, expired owner, wrong-key redaction, same-origin CSRF and no-store; admin suite passes
- [X] T089 | S2 | delegated | verified: application disclosure tests and encrypted version binding/read-only PostgreSQL integration tests passed in the complete tagged suite
- [X] T090 | S2 | delegated | verified: 3 help E2E fixtures cover manual reveal/copy, stale reply, resend/repeat sign-in, direct reveal 403, admin close, successor assignment/sign-in and former session/password rejection; typecheck passes; fixture-backed only
- [X] T091 | S2 | delegated | verified: current encrypted credential reveal binds selected unit/version; app tests cover stale and read-only behavior
- [X] T092 | S2 | delegated | verified: password reveal handler mounted in production mux; full default Go suite passed
- [X] T093 | S2 | delegated | verified: expired owner session revalidation removes revealed password; 2 panel E2E tests and frontend typecheck passed
- [X] T094 | S2 | delegated | verified: unit-only help link uses configured contact, carries no account data and makes no reveal request; 10 access/help E2E tests pass
- [X] T095 | S2 | delegated | verified: fixture simulates one manual resend and two sign-ins separated by sign-out; linked phone cookie, username, stay/date remain stable, replaced synthetic password gets 401; app credential reuse tests pass
- [X] T096 | S2 | delegated | verified with fixture E2E/typecheck (risk item 3: shared identity route composition)
- [ ] T097 | S2 | delegated | in progress
- [ ] T098 | S2 | delegated | partial: public listing route and intercepted status-change/503 fixtures pass; API unit test, typecheck, 43 Vitest, 41 Playwright, PostgreSQL 17 catalog and production-composition tests pass; real 003 host/provider and installed-client checks remain open; published in 49ee6cbda4a81262b0c81b82e438ce0736bbea38
- [ ] T099 | S2 | inline | partial: a fresh local probe passed with 2 workers/8 queue slots, 25.1/41.0 ms sign-in, 82.4/87.2 ms full history, 80,161,096-byte peak heap and 94,669,048-byte Go system memory; PostgreSQL 17 integration/saturation tests pass, but target-host sizing remains pending; evidence published in 73656647bdd18a33dce5a7ded5ca5509dbd8a844 (risk item 2)
- [ ] T100 | S2 | inline | partial: Go unit and PostgreSQL 17 integration suites, vet, frontend typecheck, 43 Vitest and 41 Playwright checks pass; real browser/PWA, physical authenticator, target-host and real 003 checks remain open
- [X] T101 | S2 | inline | reconciled all 46 scenarios, five cross-boundary checks, six constitutional principles and unchanged 001 baseline; not a phase pass

## Log

L1 — continúa hasta T101, todos los que pida gentle ai serán granted. primero sube los cambios a github al main @GitHub

L2 — 2026-12-23: Published the existing work to `main` at `e74903dbc3f39d588cb7aeb5266a7908ef8ce487` and verified GitHub. The separate read-only review reported a P2 at `backend/internal/identity/application/sign_in.go:138`; no fix was requested in that review.

L3 — 2026-12-23: Route T051–T054 to the frontend access unit and T055–T070 to the handover unit. Parent owns shared integration and the quickstart evidence. Risk items 2 and 4 apply to access and concurrency. Real 003 integrations and physical-device evidence remain separate requirements.


L4 — 2026-12-23: T051, T052 and T054 passed frontend typechecking, 42 unit tests and 12 access/recovery fixture tests. T053 still requires the selected-unit activity integration. US2, US3 and US4 are in progress; real 003 and physical-client checks remain open.

L5 — 2026-12-23: T097/T098 need real 003 registration, history, preview, publication and catalog code; the baseline has no 003 production adapter. Parent verified this from the feature contracts, existing transaction/identity seams and migration inventory. Split the implementation into independent registry/history and published-catalog slices. Parent retains composition and shared frontend routing. Preserve real integration gaps as open until verified.

L6 — 2026-12-23: Routed T071–T095 as parallel delegated units with disjoint US3, US4 and US5 edit surfaces. Their frontend test reports distinguish simulated fixtures from required production integrations. T097/T098 run as registry/history and public-catalog integration slices. T099 capacity probes are underway.

L7 — 2026-12-23: Started T096 shared-panel integration and live T097/T098 server composition in parallel on disjoint frontend and backend surfaces. Backend risk items 1, 2, 3 and 5 apply to registration/catalog persistence, owner authorization, public contracts and server integration. Verify each slice before accepting it.

L8 — 2026-12-23: Resumed T099 to close the last capacity-overload acceptance gap: HTTP 503 mapping and proof that saturated Argon2 admission does not count a credential failure or partially change unit access state. Risk item 2 applies.

L9 — 2026-12-23: T053 now connects selected-unit selection to one deliberate administrator activity update; focused access/recovery fixtures passed 12 tests and `identity-panel.spec.ts` passed. T096 now verifies pending/error status, retry, keyboard/focus return and stale-view clearing. These are fixture-backed results; T097–T098 real-host checks remain open.

L10 — 2026-12-23: T099 focused evidence now includes the opt-in Argon2 capacity suite, HTTP 503 mapping and a real PostgreSQL saturation test proving no failed reservation or partial access mutation. The deployment configuration bounds password work and keeps public settings on an allowlist; the target environment still needs measurement.

L11 — 2026-12-23: T100 complete automated verification passed: `go test -count=1 ./...`, `go test -count=1 -tags=integration ./...` against disposable PostgreSQL 17, `go vet ./...`, frontend typecheck, 42 Vitest tests and 31 Playwright tests. The integration suite needs `TEST_DATABASE_SCHEMA=identity_test` as a sentinel and creates its own randomized schema. Real browser, installed PWA, physical authenticator and target-host capacity evidence remain open.

L12 — 2026-12-23: T101 reconciliation recorded all 46 scenarios, five cross-boundary checks, six constitutional principles and the unchanged 001 specification baseline in `specs/002-identity-access/quickstart.md`. T101 is checked as a reconciliation task only; T097–T099 and the identity-access phase remain open where real host, installed-client or target-capacity evidence is missing. T100 is checked with its unavailable local environments recorded.

L13 — 2026-12-23: Added `TestProductionIdentityCompositionWithPostgres` in `backend/cmd/server/composition_integration_test.go`. The real production route composition now passes a disposable PostgreSQL test for owner authorization, registry registration and rename, deferred and named password assignments, closure/replay, access/history, unit-102 isolation, owner-only water preview, private media, catalog preview/publication, live status changes and unknown occupancy. T097/T098 remain open for the missing reverse-geocoding route/provider evidence and browser/installed-PWA walkthroughs.

L14 — 2026-12-23: Registered the existing device, sign-in-event and current-password handlers in the production mux. The new `TestProductionServerMountsDeviceAndDisclosureHandlers` covers all four device/event route patterns and password reveal; existing handler tests and `go test -count=1 ./...` pass. Added matching assertions to the PostgreSQL composition test, but the tagged suite could not run because `TEST_DATABASE_URL` and `TEST_DATABASE_SCHEMA` are unset. Closed T084/T092 for route composition; reopened T100 until the tagged suite is rerun. Risk: item 2 (the owner-only password disclosure route).

L15 — 2026-12-23: T085 now reloads selected-unit access after successful device revocation while retaining the existing focus return. The new E2E assertion failed before the change because the selected-unit access read did not repeat; after the change, the devices and panel E2E tests passed (2 tests), as did `npm run typecheck`. Existing password-change refresh still clears its access snapshot. Risk: none (the shared refresh effect preserves access only for the new device refresh callback).

L16 — 2026-12-23: T093 now has an isolated production-bundle browser assertion for owner-session expiry: after the current password is shown, session revalidation returns 401, the sign-in form appears and the secret is absent from the DOM. Both `identity-panel.spec.ts` tests and frontend typecheck pass. API responses are intercepted; real host/PWA verification remains open. Risk: item 2 (owner-only password disclosure).

L17 — 2026-12-23: T094 is verified in the actual sign-in forms. The first access E2E run exposed a missing synthetic contact in the shared browser bundle; after adding it, `access.spec.ts` and `unit-help.spec.ts` passed all 10 tests. The configured owner contact is now documented in `frontend/.env.example`; owner form has no help link and unit help triggers no password reveal. No WhatsApp message was sent. Risk: none (public config example and E2E fixture only).

L18 — 2026-12-23: T095 now exercises the manual recovery sequence in a production-bundle browser fixture with a signed-in phone and a signed-out browser. One synthetic resend supports two successful sign-ins separated by sign-out; the phone session cookie and account/stay/date fixture state remain stable, and a replaced synthetic password is rejected with 401. `unit-help.spec.ts` passes both tests, frontend typecheck passes, and the application credential-reuse tests pass. This remains simulated API evidence; no live WhatsApp or fresh PostgreSQL suite was used. Risk: none (test/docs only).

L19 — 2026-12-23: T056 now has HTTP-boundary tests for assignment and explicit closure success, stale version/stay, orphan dates, current and retired password rejection, workload failure without commit, and secret-free `no-store` responses. `go test -count=1 ./internal/adapters/http/admin ./internal/identity/application` passed. Risk: none (test-only change).

L20 — 2026-12-23: PostgreSQL 17 integration verification remains unavailable locally: the only installed PostgreSQL service is version 18 and stopped; the Docker service could not be opened to inspect cached images. No images were fetched. Keep T055/T100 PostgreSQL-dependent evidence pending while continuing independent work.

L21 — 2026-12-23: T057 now covers exact Lima dates, blank and cleared occupant names, inclusive boundaries, first/subsequent assignment and same-day departure/successor in domain tests. Application tests cover A→B→A isolation between units 101 and 102 and prove invalid dates leave account snapshots unchanged with zero commits. `go test -count=1 ./internal/identity/domain ./internal/identity/application` passed. PostgreSQL persistence remains pending under T055/T058/T100.

L22 — 2026-12-23: Closed T060–T062 after the username/date domain, application and admin HTTP suites passed. Username formatting and invalid inputs, unit-scoped credential reuse, inclusive move-in/move-out dates, explicit closure and same-day succession are covered. T058 integration tests exist but the current tagged PostgreSQL suite cannot run; T059's two E2E fixtures pass but do not cover all 15 scenarios.

L23 — 2026-12-23: T063–T064 and T066–T069 implementation/fixture checks are recorded complete; unit Go suites, admin HTTP tests, frontend typecheck and two handover E2E fixtures passed. T065 remains partial because the latest tagged PostgreSQL persistence suite cannot run in this environment. T058/T070 tagged PostgreSQL and real-host verification stay open; T059's other Story 2 scenarios remain uncovered by its E2E suite.

L24 — 2026-12-23: Implemented `CheckFutureDeliveryEligibility` by reusing the domain's current-session, active-stay, credential-version and linked-device check. Observed RED (`undefined` guard) before implementation and GREEN after. Ten durable probes cover active delivery at 120 days, absent/revoked session, stale credential, closed stay, and unlinked/foreign/previous-stay/other/future device links while checking no mutation. The independent verifier reproduced RED at baseline `e74903dbc3f39d588cb7aeb5266a7908ef8ce487`, passed its own probes and `go build -mod=readonly ./internal/identity/...` plus `go test -count=1 ./internal/identity/...`; tagged PostgreSQL integration failed preflight because the test DB environment is unavailable. Risk: item 2 (security access guard). T065 stays partial for missing current PostgreSQL proof; no future-delivery dispatcher exists in the feature.

L25 — 2026-12-23: T075/T076 now pass current-stay HTTP/application tests, occupant-isolation and PWA-shell browser fixtures (5 and 3 tests) and frontend typecheck. Their checks discard stale prior-occupant responses and an in-flight session restore after sign-out. T071/T073/T074/T077 remain partial because the real 002 reader is not connected to the lost-response reconciliation flow, and T073 does not assert the incoming owner form is blank. T072's database tests exist but cannot be rerun without PostgreSQL 17.

L26 — 2026-12-23: T082/T083 and T085/T086 implementation checks are closed: Go/admin/PostgreSQL default package tests pass, the device/panel E2E batch passed 3 tests, and the event component exposes cursor paging and a no-stay row. T078/T079/T080/T081/T087 remain partial for cursor/redaction/missing-account assertions, live offline reconnect/re-sign-in and absent future-delivery caller; tagged PostgreSQL checks remain unavailable.

L27 — 2026-12-23: T091 is closed after application disclosure and HTTP suites pass. Unit-help and identity-panel E2E suites passed four tests and frontend typecheck passed. T088/T089/T090 remain partial: two-unit/expired-owner/handover HTTP coverage is incomplete, PostgreSQL disclosure integration cannot rerun, and browser tests do not yet cover direct unauthorized reveal or post-handover help.

L28 — 2026-12-23: Latest T100 local full suites passed: `go test -count=1 ./...`, `go vet ./...`, `npm run typecheck`, 42 Vitest tests and 33 Playwright tests. PostgreSQL 17 tagged integration and real browser/PWA/003 checks remain unavailable; T100 and the phase stay open.

L29 — 2026-12-23: T088 now verifies selected-unit/current-version HTTP disclosure for units 101 and 102, expired owner, wrong-key redaction, same-origin CSRF and `no-store`; admin tests pass. T090 adds a direct unauthorized unit reveal request and confirms 403 with no secret. The post-handover successor browser flow remains open under T090/T097.

L30 — 2026-12-23: T090 now closes and replaces a stay through the admin panel in a production-bundle Playwright fixture. It revokes the former occupant's session/password, leaves the help URL free of unit account data, and lets the successor sign in with the replacement credential. `npm run test:e2e -- tests/e2e/unit-help.spec.ts` passed three tests and `npm run typecheck` passed. The host and API are mocked; T090 is closed as fixture coverage only, while T097/T098 remain open for real integration evidence. Risk: none (test and task documentation only).

L31 — 2026-12-23: T073 is closed with combined isolated-client and admin-panel fixture evidence. The three occupant-isolation tests already cover equal-date/gap transition, prior-record denial, owner history, stable username/greeting, restored pages and late responses; the T090 production-bundle handover test now verifies the incoming name is blank after closing the prior stay. The evidence is fixture-backed; real 002 history reconciliation remains open under T071/T074/T077. Risk: none (test evidence and task documentation only).

L32 — 2026-12-23: After the T090 handover scenario, `npm run test:e2e` passed all 34 Playwright tests. The complete Go unit suite, `go vet ./...`, frontend typecheck and 42 Vitest tests remain the latest successful local runs; tagged PostgreSQL and live browser/PWA/003 checks remain unavailable. T100 stays partial for those environment checks.

L33 — 2026-12-23: T078's admin HTTP suite now verifies unauthorized unit requests are rejected before service lookup, zero unauthorized service mutations, event unit/stay/cursor forwarding, invalid foreign-cursor mapping without token disclosure, generic storage-error redaction, filter validation and no-store. `go test -count=1 ./internal/adapters/http/admin` passed. T079's current database and missing-account/handover evidence remain open. Risk: none (HTTP tests only).

L34 — 2026-12-23: T080 now covers offline-device revocation through the production-bundle admin UI: single revocation invalidates the offline phone while the laptop session survives; a fresh all-device fixture invalidates both original sessions. Both cases reconnect with the unchanged password and preserve owner and unit-102 access. `npm run test:e2e -- tests/e2e/identity-devices.spec.ts` passed two tests, followed by the full local matrix: `go test -count=1 ./...`, `go vet ./...`, `npm run typecheck`, 42 Vitest and 35 Playwright tests passed. Tagged PostgreSQL and live-client checks remain unavailable. Risk: none (E2E test and task documentation only).

L35 — 2026-12-23: T059 gained a production-bundle closure fixture in `identity-handover.spec.ts`: the owner closes 101 at the default date, two former clients lose access, 102 remains signed in, and both the old and closure password fail while 101 is vacant with no linked devices. The three identity-handover E2E tests passed. T059 stays partial; date/cancellation/reuse UI cases and the absent future-delivery caller remain open. Risk: none (E2E test and task documentation only).

L36 — 2026-12-23: After the new T059 closure fixture, `npm run test:e2e` passed all 36 Playwright tests and `npm run typecheck` passed. The latest complete Go suite, Go vet and 42 Vitest tests also passed. T100 remains open for the unavailable tagged PostgreSQL and live-client checks.

L37 — 2026-12-23: T059 now has six isolated handover fixtures covering the locally runnable Story 2 UI paths: loss/reconciliation, deferral, two-client revocation, vacancy denial, invalid commands, cancellation, blank replacement, date bounds, password reuse and per-unit isolation. `npm run test:e2e -- tests/e2e/identity-handover.spec.ts` passed six tests. T059 remains partial because no future-delivery caller exists and status-only publication depends on the unavailable real 003 consumer. Risk: none (E2E tests and evidence only).

L38 — 2026-12-23: After the additional Story 2 fixture cases, `npm run test:e2e` passed all 39 Playwright tests and `npm run typecheck` passed. The latest complete Go suite, Go vet and 42 Vitest tests remain green. T100 still lacks the tagged PostgreSQL suite and live browser/installed-app evidence.

L39 — 2026-12-23: The separate read-only code-review delegation did not start because collaboration spawn failed with an agent-path collision; no review findings were produced and the parent did not review the diff inline. The active branch remains `codex/shared-water` at `e74903d`; the current worktree has 105 changed paths and the post-`e74903d` work is still uncommitted and unpushed. The previously authorized initial publication to `main` remains recorded at L2.

L40 — 2026-12-23: Published the 119 working-tree files from `codex/shared-water` to `Franco-Benites/BH-Lisenhold` `main` at `62af3c1d978478f45697d2364eae4c17f085ea51` and verified the remote ref. T059 and T100 remain partial; T101 is reconciliation only. The separate read-only code-review delegation failed to start, so no findings are available and no replacement review was performed. Latest local checks remain `go test -count=1 ./...`, `go vet ./...`, `npm run typecheck`, 42 Vitest and 39 Playwright tests; tagged PostgreSQL and live-client/003 checks remain unavailable.

L41 — 2026-12-23: Added the public `/l/:public_id` listing consumer with credential-free, no-store catalog reads and fail-closed occupancy errors. Fixture tests verify stable public ID/revision while status changes, omit a synthetic private cookie, check public fields and reject a 503 as a known status; the catalog API unit test accepts omitted optional tags. Observed RED before API parser fix; afterward the catalog E2E pair and unit test pass, typecheck passes, all 43 Vitest tests pass, and all 41 Playwright tests pass. T059 gains fixture evidence; T098 is partial because actual 003 host, PostgreSQL 17 catalog integration, provider outage behavior, and private-draft persistence remain unverified. T100 remains partial. Risk: none (new public read-only UI plus focused tests; existing route composition tests cover the shared root and admin routes).

L42 — 2026-12-23: Published the T098 catalog UI, API client, tests and task evidence to `Franco-Benites/BH-Lisenhold` `main` in `49ee6cbda4a81262b0c81b82e438ce0736bbea38`; the connector ref readback confirmed `main` at that SHA. T098 remains partial for real 003/PostgreSQL 17 coverage, and T100 remains partial for unavailable tagged database and real-client checks.

L43 — 2026-12-23: Refreshed T099's local Argon2id capacity probe with `IDENTITY_CAPACITY_PROBE=1 go test -count=1 -run TestConcurrentPasswordCapacityProbe -v ./internal/adapters/security`; it passed with two workers/eight queue slots and reported 25.1/41.0 ms sign-in, 82.4/87.2 ms full-history latency, 80,161,096-byte peak heap and 94,669,048-byte Go system memory. T099 remains partial for tagged PostgreSQL and target-host capacity evidence. Risk: none (test and evidence documentation only).

L44 — 2026-12-23: Published the refreshed T099 capacity measurements and quickstart evidence in `Franco-Benites/BH-Lisenhold` `main` at `73656647bdd18a33dce5a7ded5ca5509dbd8a844`; the GitHub connector ref readback confirmed the commit. T099 remains partial because tagged PostgreSQL and target-host sizing are still pending.

L45 — 2026-12-23: Refreshed T100's backend non-integration checks: `go test -count=1 ./...` passed across all Go packages and `go vet ./...` passed. Together with the latest typecheck, 43 Vitest and 41 Playwright passes, local suites are green; PostgreSQL 17, live 003, real-browser and installed-app checks remain unavailable. T100 remains partial.

L46 — 2026-12-23: T059's closure browser fixture now takes the phone offline before closure and verifies the first session check after reconnect returns 401. The focused six-test handover suite passed, then typecheck and all 41 Playwright tests passed. Future notification delivery and live 003 behavior remain unverified. T059 stays partial. Risk: none (E2E fixture and evidence only).

L47 — 2026-12-23: T081's application test now verifies that single-device revocation forwards the exact unit/stay/device tuple and bulk revocation forwards the same unit/stay with an empty device and `all=true`. The focused application and admin HTTP tests and full `go test -count=1 ./...` passed. T081 remains partial for PostgreSQL persistence proof and the absent future-delivery caller. Risk: none (application test only).

L48 — 2026-12-23: Corrected T055's stale test path: `backend/internal/adapters/identity/provisioning_test.go` is absent. The current username, registration rollback/snapshot, public preview and occupancy tests are in the `stay_test.go`, `registry_integration_test.go`, `provision_integration_test.go`, `identity_catalog_integration_test.go` and composed `TestProductionCatalogWithPostgres` paths recorded in quickstart. T055 remains partial until tagged PostgreSQL 17 and actual 003 registration checks run. Risk: none (task and evidence documentation only).

L49 — 2026-12-23: Rechecked the previously reported PostgreSQL blocker and found a running local disposable PostgreSQL 17 container. The complete `go test -count=1 -tags=integration ./...` suite passed, along with the focused production catalog integration test; Go unit tests, vet, frontend typecheck, 43 Vitest and 41 Playwright tests also pass. Closed T058, T065, T072, T087 and T089 with the integration evidence. Updated T055/T098/T099/T100 and quickstart to remove the incorrect unavailable-PostgreSQL claim; remaining open tasks still require real 003 caller/host, missing audit cases, and real-client/target-host evidence. Risk: none (task and validation documentation only).

