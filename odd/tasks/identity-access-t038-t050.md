# Identity Access T038–T050 execution
Objective: complete the authorized identity access tasks T038–T050.
Branch: codex/shared-water; delivery: local only, no publication; runners: Go, PostgreSQL 17 and applicable HTTP tests.

## Specs

### S1 — T038

Implement scoped session, device and sign-in repositories in `backend/internal/adapters/postgres/identity_sessions.go`. Store digests of random tokens and client handles. Support an atomic new link or reuse within the same stay, independent idle deadlines, sign-out and explicit session rejection on stale state (FR-014–016).

### S2 — T039

Implement current unit, credential and active-stay reads in `backend/internal/adapters/postgres/identity_accounts.go` and durable per-attempt event writes in `backend/internal/adapters/postgres/sign_in_events.go`. Commit successes with the session and record one terminal event per resolved denial independently, including pre-verification throttling and service overload. Deduplicate only by attempt ID. Use nullable stay during vacancy and separate unknown accounts from any unit history (FR-010, FR-012).

### S3 — T040

Implement local singleton provisioning in `backend/cmd/server/owner_setup.go` and the enrollment use cases in `backend/internal/identity/application/enrollment.go`. Protect initial input, disable provisioning once active, bind pending proof to its context for five minutes, and require proof of the pending seed. Initial confirmation grants no private session (FR-002, FR-018).

### S4 — T041

Implement confirmed replacement and cancellation in `backend/internal/identity/application/replacement.go`. Expose the remaining count without code values. Require a valid session and fresh five-minute single-use proof bound to that generation. Activate the new factor, retire the old one, invalidate every previous code and issue ten fresh codes once. Discard cancelled or expired seeds. Reconcile uncertain commits by generation (FR-018, SC-019).

### S5 — T042

Implement the shared login pipeline in `backend/internal/identity/application/sign_in.go` with request validation, attempt ID and account resolution before throttling, then Turnstile and current-password checks. Handle early 429 with `Retry-After` and one attributable event. Count only wrong credentials against password limits. Keep service outages separate. Give unknown, unset and incorrect credentials the same denial. No bypass via direct calls. Release no privilege on provider failure (FR-012, FR-017, FR-019).

### S6 — T043

Implement the owner password challenge and factor completion in `backend/internal/identity/application/admin_sign_in.go`. Accept only an unexpired five-minute attempt with matching context and generation. Apply the source limit and one owner factor limit across fresh challenges, TOTP and recovery. Never spend proof on 429. Consume the attempt and valid proof once, issue a fresh owner session and replacement authorization, and terminate failed attempts. Never reset the administrator password (FR-002, FR-018, FR-019).

### S7 — T044

Implement unit sign-in in `backend/internal/identity/application/unit_sign_in.go`. Recheck the credential version and open stay under lock after verification. Return 403 `unit_vacant` only for matching current credentials without a stay. Create no link or session on denial. Capture attributable outcomes including failures and protect other units (FR-003, FR-004, FR-010, FR-012).

### S8 — T045

Implement `RequireAdministrator`, `ResolveCurrentStay`, current-session reads, deliberate activity and sign-out in `backend/internal/identity/application/session.go`. Recheck authorization on every private request and inside writes. Invalidate copies of a signed-out token. Keep refresh, focus and retries from advancing activity (FR-004, FR-015, FR-016).

### S9 — T046

Build request guards in `backend/internal/adapters/http/session_guard.go`. Validate exact origin and `X-CSRF-Token` for writes against the correct pre-authentication or session binding. Reject unauthorized access before lookup. Replace temporary context on success. Use host-only `__Host-session`, `Secure`, `HttpOnly`, `SameSite=Lax`, `Path=/` and 256-bit opaque session tokens. Set separate protected client and proof cookies.

### S10 — T047

Expose `GET /auth/context`, `POST /auth/admin/sign-in`, `POST /auth/admin/factor`, `POST /auth/unit/sign-in`, `GET /auth/session` and `POST /auth/sign-out` under `/api/v1` in `backend/internal/adapters/http/authentication.go`. Require a fresh login after challenge rejection and map all status codes and fields in the authentication contract. Renew valid unit cookies on use with a 400-day client lifetime (FR-002, FR-012, FR-015–017).

### S11 — T048

Expose initial enrollment and confirmation under `/api/v1/auth/setup/enrollments` and authenticated status, creation, confirmation and cancellation under `/api/v1/admin/authenticator` in `backend/internal/adapters/http/admin/factors.go`. Limit the QR to creation and the ten-code list to committed issuance. Deny stale replay and omit all secrets from later views (FR-018).

### S12 — T049

Serve `POST /api/v1/admin/session/activity` and `GET /api/v1/unit/me` in `backend/internal/adapters/http/admin/activity.go` and `backend/internal/adapters/http/unit/me.go`. Return the server deadline only to the owner and only the username and optional current greeting to a unit. Publish the session boundary to 003 through `backend/internal/adapters/identity/principals.go` (FR-004, FR-016).

### S13 — T050

Compose the login, access, recovery and activity handlers under `/api/v1` in `backend/cmd/server/identity.go` and `backend/cmd/server/main.go`. Leave the public listing routes independent of the provider. Supply a guarded owner-only boundary for 001 and 003 without adding portfolio endpoints or changing water calculations.

## Tasks

- [X] T038 | S1 | inline | complete | PostgreSQL 17 integration, independent verification and native review acknowledged
- [X] T039 | S2 | inline | complete | Risk: items 1, 2 and 4; PostgreSQL 17 integration and vet passed. Independent verification caught standalone success recording; the correction rejects it, requires a transaction for success, and rejects duplicate success. The corrected native review was acknowledged. Additional tests cover vacant accounts, retired credentials and cross-account attribution. A test-only assessment returned under_budget.
- [X] T040 | S3 | inline | complete | Risk: item 2 (owner enrollment and secrets), item 4 (concurrent activation and expiration); Owner setup, protected enrollment and confirmation, expiration, throttling, and terminal echo restoration passed focused tests and the PostgreSQL 17 suite. Windows, Linux and Darwin builds checked. Independent verification passed and native review authority was acknowledged. The terminal guard was checked with injected controls; a physical terminal was not exercised.
- [X] T041 | S4 | inline | complete | Risk: item 2 (factor secrets and authorization), item 4 (concurrent rotation and expiration); Confirmed replacement and cancellation bind to the current owner session and generation. PostgreSQL tests cover single-use proof, old-code retirement, one-time issuance, stale replay, abandoned seed cleanup and expiry after a lock wait. Full PostgreSQL 17 suite and vet passed. Independent verification passed and native review was acknowledged. Expired seeds are removed on the next authorized access; startup cleanup remains part of composition.
- [X] T042 | S5 | inline | complete | Risk: item 2 (credential and verification boundaries), item 4 (shared limits and audit decisions); Shared login admission resolves accounts before limits, reserves widget proof, checks current passwords and records attributable outcomes. Provider outages remain distinct. PostgreSQL integration and Go tests passed; independent verification passed and native review was acknowledged.
- [X] T043 | S6 | inline | complete | Risk: item 2 (owner authentication), item 4 (proof consumption and transaction races); Owner challenges bind the original context and factor generation. TOTP and recovery share limits, consume proof once, and commit the session and replacement authorization together. Replay, concurrent recovery and rollback tests passed. Native review was acknowledged.
- [X] T044 | S7 | inline | complete | Risk: item 2 (unit access scope), item 4 (credential and stay races); Unit sign-in rechecks current credential and open stay under lock. Vacancy and denied outcomes are attributed without creating links or sessions. Device reuse, credential changes and rollback passed PostgreSQL tests. Native review was acknowledged.
- [X] T045 | S8 | inline | complete | Risk: item 2 (session authorization), item 4 (activity and revocation locks); Session reads resolve current role and stay, derive stable session-bound CSRF, and preserve idle deadlines. Deliberate activity and sign-out revalidate under lock. Independent sessions, long-lived unit access and revoked copies passed PostgreSQL tests. Native review was acknowledged. Existing draft tests were replaced with tests of the implemented interfaces.
- [X] T046 | S9 | inline | complete | Risk: item 2 (authentication and authorization boundary); HTTP contract tests and vet passed. Signed pre-authentication, live session roles, exact-origin CSRF, protected cookies and slow-step renewal verified. Native review acknowledged and authority burned.
- [X] T047 | S10 | inline | complete | Risk: item 2 (authentication and authorization boundary); HTTP contract tests and vet passed. Sign-in, session, sign-out, error mapping and 400-day unit cookie renewal verified. Native review acknowledged and authority burned.
- [X] T048 | S11 | inline | complete | Risk: item 2 (authentication and authorization boundary); HTTP and PostgreSQL integration tests passed. Initial and replacement enrollment, proof consumption, stale replay and secret-limited responses verified. Native review acknowledged and authority burned.
- [X] T049 | S12 | inline | complete | Risk: item 2 (authentication and authorization boundary); HTTP and principal tests and vet passed. Owner activity, unit-only views and live principal resolution verified. Native review acknowledged and authority burned.
- [X] T050 | S13 | inline | complete | Risk: item 2 (authentication, authorization and key management); Full Go tests, PostgreSQL 17 integration tests and vet passed. Composition tests verified public catalog isolation, owner-only authorization, key isolation, shared clocks, Turnstile limits and setup browser binding. Native reviews acknowledged and authority burned. Windows race detection could not run because the available Clang rejects -mthreads.

## Log

L1 — si y toma como objetivo llegar a T50, todos los que pida de gentle ai serán granted

T038 review identified a stale clock sample during session resolution. Correct and verify before T039. The project memory mirror is pending because Engram does not recognize this repository.

T038 complete. The new lock-wait regression failed before the clock was moved after the query and passed afterward. All PostgreSQL adapter integration tests, domain tests and integration vet passed. The independent verifier confirmed S1 and Gentle AI acknowledged the corrected candidate. No commits or publication were made. Engram rejected the project mirror as unknown.

T039 complete. Risk: items 1, 2 and 4. PostgreSQL 17 integration and vet passed. Independent verification caught standalone success recording; the correction rejects it, requires a transaction for success, and rejects duplicate success. The corrected native review was acknowledged. Additional tests cover vacant accounts, retired credentials and cross-account attribution. A test-only assessment returned under_budget.

T040 complete. Risk: item 2 (owner enrollment and secrets), item 4 (concurrent activation and expiration). Owner setup, protected enrollment and confirmation, expiration, throttling, and terminal echo restoration passed focused tests and the PostgreSQL 17 suite. Windows, Linux and Darwin builds checked. Independent verification passed and native review authority was acknowledged. The terminal guard was checked with injected controls; a physical terminal was not exercised.

T041 complete. Risk: item 2 (factor secrets and authorization), item 4 (concurrent rotation and expiration). Confirmed replacement and cancellation bind to the current owner session and generation. PostgreSQL tests cover single-use proof, old-code retirement, one-time issuance, stale replay, abandoned seed cleanup and expiry after a lock wait. Full PostgreSQL 17 suite and vet passed. Independent verification passed and native review was acknowledged. Expired seeds are removed on the next authorized access; startup cleanup remains part of composition.

T042 complete. Risk: item 2 (credential and verification boundaries), item 4 (shared limits and audit decisions). Shared login admission resolves accounts before limits, reserves widget proof, checks current passwords and records attributable outcomes. Provider outages remain distinct. PostgreSQL integration and Go tests passed; independent verification passed and native review was acknowledged.

T043 complete. Risk: item 2 (owner authentication), item 4 (proof consumption and transaction races). Owner challenges bind the original context and factor generation. TOTP and recovery share limits, consume proof once, and commit the session and replacement authorization together. Replay, concurrent recovery and rollback tests passed. Native review was acknowledged.

T044 complete. Risk: item 2 (unit access scope), item 4 (credential and stay races). Unit sign-in rechecks current credential and open stay under lock. Vacancy and denied outcomes are attributed without creating links or sessions. Device reuse, credential changes and rollback passed PostgreSQL tests. Native review was acknowledged.

T045 complete. Risk: item 2 (session authorization), item 4 (activity and revocation locks). Session reads resolve current role and stay, derive stable session-bound CSRF, and preserve idle deadlines. Deliberate activity and sign-out revalidate under lock. Independent sessions, long-lived unit access and revoked copies passed PostgreSQL tests. Native review was acknowledged. Existing draft tests were replaced with tests of the implemented interfaces.

T046 complete. Risk: item 2 (authentication and authorization boundary). HTTP contract tests and vet passed. Signed pre-authentication, live session roles, exact-origin CSRF, protected cookies and slow-step renewal verified. Native review acknowledged and authority burned.

T047 complete. Risk: item 2 (authentication and authorization boundary). HTTP contract tests and vet passed. Sign-in, session, sign-out, error mapping and 400-day unit cookie renewal verified. Native review acknowledged and authority burned.

T048 complete. Risk: item 2 (authentication and authorization boundary). HTTP and PostgreSQL integration tests passed. Initial and replacement enrollment, proof consumption, stale replay and secret-limited responses verified. Native review acknowledged and authority burned.

T049 complete. Risk: item 2 (authentication and authorization boundary). HTTP and principal tests and vet passed. Owner activity, unit-only views and live principal resolution verified. Native review acknowledged and authority burned.

T050 complete. Risk: item 2 (authentication, authorization and key management). Full Go tests, PostgreSQL 17 integration tests and vet passed. Composition tests verified public catalog isolation, owner-only authorization, key isolation, shared clocks, Turnstile limits and setup browser binding. Native reviews acknowledged and authority burned. Windows race detection could not run because the available Clang rejects -mthreads.

Closure. T038–T050 are complete and all 13 task entries are checked. T050
adds startup and periodic expiration cleanup, and the corrected setup context
is bound to the originating browser. Full Go tests, PostgreSQL 17 integration
tests and vet passed. Race detection remains unavailable with the installed
Windows Clang toolchain. The standalone catalog returns 404 until its feature
supplies a handler. No commits or publication were made.

The project mirror was saved to Engram observation 52 after project discovery.
The disposable PostgreSQL container was stopped and removed. Cleanup of the
earlier verifier scratch directory was blocked by automatic approval review.

Reopened T040, T041 and T050 after the read-only audit. Authorized request: corrige los 3 y vuelve a auditar, todos los que pida gentle ai serán granted
Correction routes: delegated startup recovery (main.go, recovery.go, recovery_test.go), delegated proof cancellation (application enrollment/replacement and their tests), inline cleanup wiring (identity.go and cleanup tests). Independent units have disjoint edit surfaces. Risk items 2 and 4. No commits or publication. Required proof: focused RED/GREEN, complete Go tests, PostgreSQL 17 integration, independent verification and native review.

Correction verification. Startup recovery now retries every five seconds with a fifteen-second initialization budget and atomically publishes the ready router. Resource release follows request drain, with forced close on graceful timeout. Startup and periodic cleanup invoke attempt cleanup with the shared clock. Initial/replacement proof accounting survives disconnect using bounded cleanupContext; canceled requests cannot activate. Focused RED/GREEN and full PostgreSQL 17 integration/vet passed. Independent audit found a shutdown issue; its correction and scoped recheck passed. Local HTTPS demonstrated 503 before DB availability and 200 in the same process after migration, with expired attempts removed. Native review pending.

Final re-audit of the three authorized corrections. Independent verification passed after correcting the HTTP shutdown deadline behavior. Proof accounting and startup recovery native reviews were acknowledged with authority burned. All Go tests, PostgreSQL 17 integration and vet passed. Live local HTTPS verified automatic 503-to-200 recovery in the same process after database availability, expired attempts removed, and no private view for missing sessions. Disposable PostgreSQL containers were stopped and removed. Race detection remains unavailable under the installed Windows Clang toolchain, as documented in the previous audit. No commits, staging or publication.

Native cleanup review also acknowledged with authority burned. The three correction candidates now have completed native review. T040, T041 and T050 are closed again for the authorized corrections.
