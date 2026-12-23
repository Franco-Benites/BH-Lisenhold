# Validation guide — Identity and access

[Plan](plan.md) · [Specification](spec.md) · [Model](data-model.md) · [Authentication](contracts/authentication.md) · [Unit access](contracts/unit-access.md) · [003 boundary](contracts/property-management.md)

## Checks available today

Run from the repository root with PowerShell, Python 3.11+ and a Go
toolchain compatible with [backend/go.mod](../../backend/go.mod). The
temporary selector keeps the permanent 003 selection intact. These checks
discover the 002 documents and exercise the existing water packages.

```powershell
$previousDirectory = $env:SPECIFY_FEATURE_DIRECTORY
$previousPersistence = $env:SPECIFY_FEATURE_NO_PERSIST
try {
    $env:SPECIFY_FEATURE_DIRECTORY = 'specs/002-identity-access'
    $env:SPECIFY_FEATURE_NO_PERSIST = '1'
    python -B .specify/scripts/python/check_prerequisites.py --json --require-spec
    if ($LASTEXITCODE -ne 0) { throw 'Spec Kit discovery failed' }
} finally {
    $env:SPECIFY_FEATURE_DIRECTORY = $previousDirectory
    $env:SPECIFY_FEATURE_NO_PERSIST = $previousPersistence
}
Push-Location -LiteralPath backend
try {
    go test -count=1 -run '^TestPreviewBill$' ./internal/water/application
    if ($LASTEXITCODE -ne 0) { throw 'Water preview failed' }
    go test -count=1 ./internal/water/...
    if ($LASTEXITCODE -ne 0) { throw 'Water tests failed' }
} finally {
    Pop-Location
}
```

Expect `FEATURE_DIR` to end in `specs/002-identity-access` and
`AVAILABLE_DOCS` to include `research.md`, `data-model.md`, `contracts/`
and `quickstart.md`. The water application and domain packages should pass.

### Phase 1 baseline (2026-12-16, before setup)

On Windows, the temporary selector resolved 002 and its requirements checklist
passed 16/16. Go 1.26.2 ran the focused water preview and both packages in
the full suite successfully with the existing Go 1.22 module. Node 24.14.1
and npm 11.11.0 were available. There was no frontend, HTTP service,
migration runner or identity schema. No database was accessed.

The 003 registry, shared transaction, portfolio session bridge, combined
history and catalog consumers are absent. In an integrated database the
003 registry migration must precede the 002 migrations. Keep synthetic
browser results separate from real registration, rollback, history and
publication evidence. The disposable registry substitute belongs to T014.

### Phase 1 Go dependencies

The shared backend keeps its module path and Go 1.22 directive. Go 1.26.2
compiled pgx v5.7.4 (including pgxpool), Argon2 from x/crypto v0.33.0 and
TOTP from pquerna/otp v1.5.0. The next pgx and x/crypto releases, v5.7.5
and v0.34.0, both require Go 1.23.0. Revisit these pins when the module
baseline changes. Until the adapters import these packages, running
`go mod tidy` would remove the setup dependencies.

Run from `backend` with the modules cached or authorized registry access.
The explicit module list also retrieves archives for packages not yet
imported by the application.

```powershell
$modules = (go mod edit -json | ConvertFrom-Json).Require.Path
go mod download @modules
if ($LASTEXITCODE -ne 0) { throw 'Module download failed' }
go mod verify
if ($LASTEXITCODE -ne 0) { throw 'Module verification failed' }
go build -mod=readonly github.com/jackc/pgx/v5 github.com/jackc/pgx/v5/pgxpool golang.org/x/crypto/argon2 github.com/pquerna/otp/totp
if ($LASTEXITCODE -ne 0) { throw 'Dependency build failed' }
```

All 27 checksum entries matched sum.golang.org records, including ten
module archives. Verification, an offline import build, the focused water
preview, both Go packages and `go vet ./...` passed. These checks did not
connect to a database or exercise application authentication.

### Phase 1 frontend checks

From `frontend`, use Node 24 and npm 11. Run `npm ci`, `npm run typecheck`,
`npm run test:unit` and `npm run test:e2e`. The identity browser fixture tries
Playwright's default Chromium launch first. A headless shell alone is enough.
If the default executable is missing, the fixture uses bundled Chromium
when present, otherwise local Chrome. Explicit browser selections and other
launch errors do not trigger fallback. No personal profile or real credentials
are needed.

On 2026-12-16 the offline install with lifecycle scripts disabled, TypeScript,
two Vitest checks and three Playwright checks passed on local Chrome. A
standalone in-memory Vite build also exercised React, Tailwind CSS and Font
Awesome. These checks cover test infrastructure only.

On 2026-12-17 the duplicate-client and shell-only regression tests both
failed before the fixes. Afterward, TypeScript and all nine Vitest checks
passed. The five Playwright checks passed on local Chrome and again with
only a copy of cached Headless Shell build 1234 in an isolated browser
directory. Playwright 1.58.2 expects build 1208. That exact build was
unavailable, so the run verified selection with the cached executable.
The Go dependency build, module verification, water tests and vet also passed.

The fixture clock rejects invalid timestamps and impossible ISO calendar dates
with `RangeError` before changing the shared time. Existing clients, clients
opened later and the simulated API keep the last valid time. For example,
`2028-02-29T23:30:00-05:00` is valid even though the UTC date is March 1.
`2026-02-29T23:30:00-05:00` is invalid because 2026 is not a leap year.

On 2026-12-17 both clock regression tests failed before the fix and passed
afterward. TypeScript, all 11 Vitest checks and the Go checks passed.
All seven Playwright checks passed on Chrome and on the isolated Headless
Shell build 1234 described above.

The browser fixture intercepts the example HTTPS origin in memory. Only
`/__fixture/`, `/__fixture/api` and `/__fixture/verify` are served. It blocks
other requests and service workers, simulates provider results and captures
clipboard writes and WhatsApp links locally. Each case gets fresh synthetic
state and disposable secrets. Use `test.use({ scenario: 'isolation' })` to
select a scenario before opening clients. Open each client once per case.
Concurrent opens for the same client reject the duplicate and preserve the
first client's clock and captures. Different clients can open concurrently.
Never attach the state to reports.
These probes do not exercise a TLS listener, sign-in, a real PWA or PostgreSQL.
Use separate integration checks once the services below exist.

## Phase 2 foundation tests

On 2026-12-17, T007–T011 reached the first failing run (RED). Run the
water checks above separately to detect regressions while identity tests
are red. The following commands ran independently from their module roots.

| Command | Observed result |
| --- | --- |
| `go test -mod=readonly -count=1 ./...` | Both water packages passed. The server, HTTP, domain and PostgreSQL test packages could not compile without the configuration, transport, identity types and migration runner. |
| `go test -mod=readonly -tags=integration -count=1 ./...` | The same packages failed to compile. The fixture also needs `IdentityTestDB` and `OpenIdentityTestDB`. No database was accessed. |
| `npm run typecheck` | Passed. |
| `npm run test:unit` | 11 passed. Four form tests could not load `AccessForm.tsx`. |
| `npm run test:e2e` | Seven passed. The shell test could not load `src/pwa/service-worker.ts`. |

Compilation and bundling stopped before the new behavior assertions ran.
The test entry points, component props and SQL identifiers are provisional
where the plan leaves them open. Reconcile them as T012–T021 land and
rerun each affected suite. Keep the expected business behavior intact.

For T007–T008, use the integration tag with a disposable local PostgreSQL
17 database. Set `TEST_DATABASE_URL` and `TEST_DATABASE_SCHEMA` as shown in
`backend/.env.example`. Both names must end in `_test`. The fixtures use
separate randomized schemas. Verify rollback and reset isolation, then
confirm the valid fixture commits before checking rejected writes. The
isolated registry fixture cannot prove registration through 003.

T011 uses an isolated browser for the form and a loopback server for the
service worker. The latter must allow an online sign-in, refuse an offline
write and reconnect without replaying it or persisting the synthetic secret.
Repeat against the complete HTTPS application during integrated validation.

### T012 server configuration

Use [the server example](../../backend/.env.example) with synthetic values.
Replace placeholders outside the repository. Set one HTTPS origin without a
path, a matching Turnstile hostname without the port, distinct form actions
and separate references for the provider secret, unit password key and
authenticator seed key. Leave the trusted proxy list empty for direct peers.
Only the application origin and public site key belong in the PWA. If
`VITE_APP_ORIGIN` is supplied to Go, it must match `APP_ORIGIN`. The HTTPS
default port 443 is equivalent to an omitted port. Other ports must match.

Use an exact DNS hostname without a wildcard or a trailing dot. For example,
set both origins to `https://leases.example.invalid` and the Turnstile
hostname to `leases.example.invalid`. The server rejects
`https://*.example.invalid` and `https://leases.example.invalid.` as invalid
`APP_ORIGIN` values even when the browser and Turnstile settings agree.

The process reads configuration once. Its clock derives the current date
in `America/Lima` at each confirmation. The server loads the configurable
[sign-in defaults](contracts/authentication.md#sign-in-limits) independently
for passwords, second factors and source IPs. Outside `APP_ENV=test`, supply
an explicit positive `ARGON2_WORKERS`, nonnegative `ARGON2_QUEUE_SIZE` and
positive `ARGON2_QUEUE_WAIT` duration. A zero-length queue rejects overflow
immediately. The test defaults of one worker, one waiting slot and one
second are synthetic. Measure deployment capacity in T099.

From `backend`, run these checks with cached modules.

```powershell
go test -mod=readonly -count=1 -cover ./cmd/server ./internal/water/...
go test -mod=readonly -shuffle=on '-cpu=1,2,4' -count=30 -run 'ProcessShares|PasswordQueue' -timeout 60s ./cmd/server
go vet -mod=readonly ./cmd/server ./internal/water/...
```

On 2026-12-17 the configuration tests first failed to compile without the
loader. Further negative tests reproduced acceptance of a blank Unicode
key reference and two public key variables. A separate regression test
reproduced a mismatch for equivalent HTTPS origins. After the fixes the
focused checks (96.8% server statement coverage), repeated concurrency
checks, water tests and vet passed. The Windows Clang toolchain rejected
`-mthreads` during `go test -race`. Race detection remains pending.
At the T012 checkpoint, both full Go runs failed to compile in the
domain, PostgreSQL and HTTP packages pending T013, T014 and T019.

The original tests missed two regressions simulated with temporary Go
overlays that accepted wildcard or trailing-dot hosts. The revised tests
detected both, caught a rejection attributed to the wrong setting and
passed against the unchanged server validator.

These checks exercise configuration and admission with synthetic work.
The credential adapter, real hashing, secret resolution, HTTP error mapping
and route assembly remain separate tasks. No database or provider was used.

### T013 identity references and application ports

Run from `backend` with cached modules.

```powershell
go build -mod=readonly ./internal/identity/...
if ($LASTEXITCODE -ne 0) { throw 'Identity build failed' }
go test -mod=readonly -count=1 -cover ./internal/identity/... ./cmd/server ./internal/water/...
if ($LASTEXITCODE -ne 0) { throw 'Identity, server or water tests failed' }
go vet -mod=readonly ./internal/identity/... ./cmd/server ./internal/water/...
if ($LASTEXITCODE -ne 0) { throw 'Go vet failed' }
go list -mod=readonly -deps ./internal/identity/...
if ($LASTEXITCODE -ne 0) { throw 'Identity dependency listing failed' }
```

For unit 101, Alex leaves and Sam arrives on the same date. The unit and
account keep their IDs. Only Sam's stay can match a new sign-in, its device
link and its event. A vacant account keeps its event scope without a stay.
An inconsistent snapshot returns an error with no partial state.

If Alex started with credential version 1, closing the stay requires
version 2 and Sam must start with version 3 or later. Further password
changes during vacancy are valid. Check the same rule for closed stays
regardless of the order in which the history was read.

Every device link requires a `LinkedAt` instant between the start of its
stay and the snapshot, inclusive. An unlink cannot precede the link.
The seven regression cases for these timing and version rules failed
before validation and now return `ErrInvalidIdentity` with no partial state.

Each device link needs an ID, including archived links. A device already
unlinked before the stay ends keeps its original unlink instant. Any
remaining link must end at closure. Four cases failed on the original
code and now return `ErrInvalidIdentity` with an empty state. Three used
missing IDs on active links, archived links and links already removed
during an open stay. The fourth used an unlink instant one nanosecond
after closure. Unlinking exactly at closure remains valid even when the
two timestamps use different UTC offsets.

Each `DeviceLinkID` must appear only once in the account snapshot, across
all stays and link states. Alex's archived link and Sam's active link
must have distinct IDs even on a same-day handover. Six regression cases
failed before the uniqueness check and now return `ErrInvalidIdentity`
with no partial state. They cover conflicting states and handovers in
both orders, identical active rows and duplicate archived rows during
vacancy. Multiple devices with distinct IDs and repeated reads of the
same snapshot remain valid.

The first test run failed on missing domain types. A second failing case
showed that matching references could mask an absent credential. After
the fixes the domain tests passed with 100% statement coverage. The
server and water checks, build and vet passed. The identity dependency
graph contained no pgx, SQL, HTTP or adapter packages.

The application package contains declarations only. Its tests check
the typed reader and verification contracts and distinct sign-in forms.
A temporary Go consumer compiled against the ports. Negative probes rejected
three ID substitutions and a unit principal in place of an administrator.
These checks validate reference consistency. Live session proof and
authorization belong to later tasks. Both full Go runs still stop at the
PostgreSQL and HTTP adapters pending T014 and T019. No database was used.

To check PowerShell error handling, simulate a nonzero exit at each of
the four commands above and the six commands below, one at a time.
Each run must stop at the failed command and restore the original
directory. With all exit codes set to zero, each block must run in full.
These simulations check control flow only.

### T014 PostgreSQL runner and transaction binding

From `backend`, set `TEST_DATABASE_URL` and `TEST_DATABASE_SCHEMA` outside
the repository as in [the example](../../backend/.env.example). Use a
disposable local PostgreSQL 17 database. Both names must end in `_test`.
The tests append a random suffix to the schema prefix. The runner refuses
an existing schema and checks its identity before resetting or removing it.

```powershell
go test -mod=readonly -count=1 ./internal/adapters/postgres
if ($LASTEXITCODE -ne 0) { throw 'Migration guard or order failed' }
go test -mod=readonly -tags=integration -count=1 -cover -run '^TestIdentity(Migration|Guarded|Transaction)' ./internal/adapters/postgres
if ($LASTEXITCODE -ne 0) { throw 'T014 PostgreSQL checks failed' }
```

`Reset` starts with the disposable `rental_units(id)` fixture.
`ResetIntegrated` requires `003_01_registry.sql` and never substitutes the
fixture. Both apply the [four identity files in order](tasks.md#coordination-with-003)
in the same transaction as the reset. Missing files and SQL errors roll
back the entire reset. Cleanup uses `RESTRICT` for dependencies such as
foreign keys. PostgreSQL drops attached partitions with their parent even
under `RESTRICT`. Both `Reset` and `Close` lock the partition tree and refuse
cleanup if a partition belongs to another schema. Detach the external
test partition before retrying cleanup.
If a lock timeout or an external foreign key prevents cleanup, release the
lock or remove the test dependency and call `Close` again on the same
fixture. A successful close releases the pool and is safe to repeat.
If the original schema has been replaced, the old handle refuses cleanup
and cannot remove the replacement.

When registering unit 101, the registry caller passes its open transaction
to `IdentityTransactions.Bind`. Only that caller commits the unit and account.
Use `WithinTx` for a standalone write and `WithinSnapshot` for a read-only
operation. Read Committed gives each statement a new snapshot. Read related
facts together in one SQL query.

On 2026-12-17 the initial runs failed to compile without the runner.
Subsequent tests reproduced a failure on empty schemas and a reset using
another schema's search path. After correction, eight focused tests passed
on PostgreSQL 17.11, including four shuffled runs (91.1% adapter statement
coverage). The tests used the real registry fixture with synthetic SQL
probes in memory for the pending migration files. They verified isolation,
rollback on callback and commit failures, read-only enforcement and cleanup.
Independent probes also verified that another connection cannot see an
uncommitted registration, cancellation and panic undo writes, and an old
handle cannot reset or remove a replacement schema with the same name.
No fixture schemas remained. A separate PostgreSQL 18.6 run refused to open
the fixture and created no schema.

The follow-up tests covered concurrent replacement during reset and close.
Both cleanup retry cases initially returned success on the second call
while the schema still existed. After the fix, a separate connection saw
the original row after each failed close and confirmed schema removal
after retry. Additional cases verified recovery from a temporary name
collision and refusal to delete a replacement between attempts.

The partition regression initially lost unit 101 in the peer schema on
both reset and close. After the fix, the peer kept unit 101 through the
refusal, detachment and successful retry. All eleven focused tests passed
in four shuffled runs on PostgreSQL 17.11 (90.4% adapter statement
coverage). No test schemas remained.

On 2026-12-20, R1-002 reproduced SQLSTATE `42P16` on PostgreSQL 17.10.
After a pooled session created a temporary `rental_units`, both reset modes
tried to reference it from a permanent foreign key. A temporary `probe`
also intercepted `ALTER TABLE` (SQLSTATE `42701`). Restoring `search_path`
alone left temporary tables first in name resolution. Both modes now
run `DISCARD TEMP` inside the reset transaction before creating the new
schema. This clears temporary tables only on that session. A failed final
migration restored both the temporary table and the previous fixture.
Cancellation during cleanup also preserved the fixture. Both retries
succeeded and a second session retained its own temporary table.

All 13 focused tests passed, including four shuffled runs (90.6% adapter
statement coverage). No fixture schemas remained. The integrated regression
used an in-memory registry migration and synthetic identity migrations.
It does not verify the pending 003 registry or T015–T018 SQL files.

The internal Go build, scoped vet, server, water and identity tests passed.
Identity domain coverage remained 100%. The full Go test run still failed
to compile the HTTP tests pending T019. With the integration tag,
`TestIdentityRunnerResetAndRollback` and `TestIdentitySchemaIntegrity`
also stopped at the missing `002_01_owner.sql` (T015). Rerun both against
the real identity migrations after T018. Registration through 003 remains
unverified. The full build also needs the server entry point in T050.

### T015 Owner and factor migration

From `backend`, use the disposable PostgreSQL 17 settings from T014.
The focused tests use the real owner SQL in a fresh schema without
substituting migrations for later tasks.

```powershell
go test -mod=readonly -tags=integration -count=1 -v -run '^TestIdentityOwner' ./internal/adapters/postgres
go test -mod=readonly -tags=integration -count=4 -shuffle=on -cover -run '^TestIdentity(Migration|Guarded|Transaction|Owner)' ./internal/adapters/postgres
```

On 2026-12-20 all three owner tests first failed on the missing
`002_01_owner.sql`. On PostgreSQL 17.10 they then passed, including 28
subtests. An incomplete replacement rolled back to the previous generation
with nine unused codes. A complete retry activated the new generation with
ten unused codes. The 16 focused tests passed four shuffled runs with 90.6%
Go adapter statement coverage. No test schemas remained.

The full Go suites still fail to compile the HTTP tests pending T019.
With integration enabled, both schema tests now reach the missing
`002_02_unit_accounts.sql` (T016). These checks exercise storage with
synthetic values. They do not verify live TOTP, encryption, automatic
expiry handling or sign-in.

### T016 Unit accounts and credentials

From `backend`, use the disposable PostgreSQL 17 settings from T014.
T016 requires a UTF-8 database because the migration uses the
`pg_catalog.pg_c_utf8` collation. Before running the tests, confirm that
`SHOW server_encoding;` returns `UTF8` in the test database.

The [account tests](../../backend/internal/adapters/postgres/identity_unit_accounts_integration_test.go)
apply the key-only registry fixture and the first two identity migrations.

```powershell
go test -mod=readonly -tags=integration -count=1 -v -run '^TestIdentityUnitAccount' ./internal/adapters/postgres
go test -mod=readonly -tags=integration -count=4 -shuffle=on -cover -run '^TestIdentity(Migration|Guarded|Transaction|Owner|UnitAccount)' ./internal/adapters/postgres
```

On 2026-12-20 the first three tests failed on the missing
`002_02_unit_accounts.sql`. After the migration, cleanup failed with
`2BP01` because dropping tables left two trigger functions. Cleanup now
drops those specific functions under `RESTRICT` in the verified schema.
A peer dependency still prevents removal until the peer releases it.

On PostgreSQL 17.10 all four tests and 24 subtests passed. Units 101
and 04 retained independent verifier histories. A failed replacement
preserved the original credential and left no retired row. The 20 focused
tests passed four shuffled runs. A separate coverage run measured 90.7%
of Go adapter statements. No fixture schemas remained on the clean run.

The full integration tests now reach the missing `002_03_stays.sql`
(T017). HTTP compilation still depends on T019. The synthetic verifier
and ciphertext values exercise storage only. These checks do not verify
cryptography, password reuse detection or registration through 003.

The T016 follow-up reproduced two gaps on PostgreSQL 17.10. R1-001
accepted an invented verifier when a registration skipped version one or
advanced twice without a matching credential. R3-002 accepted the previous
assignment instant on replacement. The regression tests now check early
constraint evaluation, rollback and the exact stored instant after a
successful change. A different UTC offset for the same instant does not
count as a later assignment.

All six T016 tests and 33 subtests passed. Four shuffled runs of the 22
focused tests passed with 90.7% Go adapter statement coverage. No fixture
schemas remained. The full suites still require T017 and T019.

The next T016 review covered blank usernames (R3-001) and direct
version-one registration (R3-002). On PostgreSQL 17.10 with UTF-8, the
original check accepted tabs, newlines, mixed whitespace and Unicode
spaces. All six blank cases now fail with SQLSTATE `23514` and leave no
unit or account. The version-one test reads back the committed unit,
account and matching first credential and checks that the archive is empty.
It passed on the original migration and failed on a temporary copy that
incorrectly restricted new accounts to version zero. Without a matching
credential the commit fails with `23503`, and a retry can use both IDs.
An independent SQL check rejected all 27 blank inputs, including each
Unicode White_Space character individually.

All eight T016 tests and 38 subtests passed. The 24 focused tests passed
four shuffled runs with 90.7% Go adapter statement coverage. The full
suites still stop at the missing T017 migration and T019 HTTP adapter.

The verifier follow-up (R3-001) checks empty strings, spaces, tabs, newlines,
mixed whitespace and Unicode spaces in both current and retired rows.
On PostgreSQL 17.10 with UTF-8 the original migration accepted four blank
current verifiers. The same four inputs in the archive reached a deferred
verifier mismatch. All twelve cases now fail at the relevant table with
SQLSTATE `23514` and roll back the assignment or replacement.

The archive-order test (R3-002) replaces the credential first and writes
its outgoing verifier last. It reads back version two and its exact values
alongside the archived version-one verifier after commit. The test passed
on the original migration and failed with `23503` on a temporary copy with
an immediate outgoing check. All ten T016 tests and 52 subtests passed.
Four shuffled runs of 26 focused tests passed with 90.7% Go adapter
statement coverage. The full suites still require T017 and T019.

### T017 Stays and device links

From `backend`, use the isolated PostgreSQL 17 database from T014 with
UTF-8 encoding. The [stay tests](../../backend/internal/adapters/postgres/identity_stays_integration_test.go)
load the registry key fixture and the real migrations through
`002_03_stays.sql`. Use synthetic accounts and device handles.

```powershell
go test -mod=readonly -tags=integration -count=1 -v -run '^TestIdentity(Stay|DeviceLink)' ./internal/adapters/postgres
go test -mod=readonly -tags=integration -count=4 -shuffle=on -cover -run '^TestIdentity(Migration|Guarded|Transaction|Owner|UnitAccount|Stay|DeviceLink)' ./internal/adapters/postgres
```

Confirm that a failed departure leaves the old credential, stay and phone
link intact. Close Alex's stay and unlink the phone in one transaction.
In a separate transaction start Sam's stay on the same Lima calendar date.
The phone can link again under a new ID. Alex's stay and inactive link
remain distinct from Sam's records.

On PostgreSQL 17.10 the three tests first failed on the missing migration.
Deleting or truncating device links also exposed a way to lose the unlink
history. After the guards were added, all three tests and 25 subtests
passed. Four shuffled runs of 29 focused tests passed with 90.7% statement
coverage in the Go adapter. An independent SQL check verified date and
instant types, both partial indexes, account isolation and rollback.
The full schema tests now stop at T018 (`002_04_access.sql`). The HTTP
package still requires T019.

The T017 follow-up checks the unlink boundary on PostgreSQL 17.10.
The original migration accepted an unlink one microsecond after closure
in both write orders, on an earlier transaction and on an archived link
inserted after closure (R1-001). Each case now rolls back with `23514`.
A two-connection test also reproduced a stale closure at repeatable read.
It now fails with `40001`, then rejects the invalid time on a fresh attempt.

The unlink-first test (R3-001) verifies both committed instants one
microsecond apart. It failed on a temporary copy that required closure
first. The close-first handover still accepts equal instants. All six
T017 tests and 29 subtests passed. Four shuffled runs of 32 focused tests
passed with 90.7% Go adapter statement coverage. The full suites still
require T018 and T019.

### T018 Access records

From `backend`, use the disposable PostgreSQL 17 database from T014 with
UTF-8 encoding. The [access tests](../../backend/internal/adapters/postgres/identity_access_integration_test.go)
run all four identity migrations against the registry key fixture.

```powershell
go test -mod=readonly -tags=integration -count=1 -v -run '^TestIdentity(Access|RunnerResetAndRollback|SchemaIntegrity)' ./internal/adapters/postgres
go test -mod=readonly -tags=integration -count=4 -shuffle=on -cover -run '^TestIdentity' ./internal/adapters/postgres
```

On PostgreSQL 17.10 the two schema tests first failed on the missing
`002_04_access.sql`. Additional tests reproduced early release of widget
digests and reissuance after deleting a consumed replacement authorization.
The final checks preserve reservations and proofs until expiry. Independent
SQL checks confirmed rejection of early deletion and reissuance and allowed
cleanup of an expired replacement proof.

All eight access and schema tests and 28 subtests passed. Two sessions can
share a device, revocation can commit with unlinking, and separate events
from one IP survive attempt cleanup. All 40 identity adapter tests passed
four shuffled runs with 90.7% Go statement coverage. Both full suites now
pass the PostgreSQL package and stop at HTTP compilation pending T019.
The real 003 registry, provider calls, rolling limit decisions and request
authorization remain outside these storage checks.

The T018 follow-up verifies that neither an owner nor a unit session can
change its token digest or CSRF binding in place (R2-001). PostgreSQL 17.10
originally accepted all four updates. Each now fails with `23514`, while
owner activity and revocation preserve the original bindings.

For R3-001 the test reads the committed reservation deadline before the
factor challenge and compares the exact instant after the transition.
It failed on a temporary migration that restarted the five-minute window.
All nine access and schema tests and 34 subtests passed. Four shuffled runs
of 41 identity tests passed with 90.7% Go adapter statement coverage.
Both full suites still require the HTTP adapter in T019.

The expired-reservation test covers the R3-001 follow-up. It rejects a second
reservation while the first is live, then releases the digest and reserves it
for the other role after expiry. The isolated fixture sets the deadline in
the past with the reservation trigger temporarily disabled, then re-enables
it before exercising cleanup. A temporary migration that rejected expired
cleanup failed the test. PostgreSQL 17.10 passed all 42 identity tests in
four shuffled runs with 90.7% Go adapter statement coverage. Both full suites
still require the T019 HTTP adapter.

### T019 Shared HTTP transport

From `backend`, run the [transport tests](../../backend/internal/adapters/http/identity_transport_test.go)
and both Go suites. Integration commands use the disposable PostgreSQL 17
settings from T014.

```powershell
go test -mod=readonly -count=4 -shuffle=on -cover ./internal/adapters/http
go test -mod=readonly -count=1 -cover ./...
go test -mod=readonly -tags=integration -count=4 -shuffle=on -cover -run '^TestIdentity' ./internal/adapters/postgres
go test -mod=readonly -tags=integration -count=1 -cover ./...
go vet -mod=readonly ./...
go vet -mod=readonly -tags=integration ./...
```

The missing transport first prevented compilation. The shared reader now
accepts one flat JSON object up to 64 KiB, including trailing whitespace.
Use explicit snake_case tags and `omitempty` for optional input fields.
Duplicate keys, nested values, unknown fields and malformed data discard
the entire command. Response tests cover opaque string IDs, RFC 3339
instants, empty 204 responses, safe field names and uncached errors.

Configure a trusted proxy to overwrite `X-Forwarded-For` with one client
address. An untrusted peer cannot override its source IP. Two probes first
attributed IPv4 clients to the proxy when its network used an IPv4-mapped
IPv6 prefix. Both now pass, and the mapped equivalent of `0.0.0.0/0` is
rejected.

Four shuffled runs passed all 36 top-level HTTP executions with 100%
statement coverage. PostgreSQL 17.10 (UTF-8) passed 168 focused executions
with 90.7% adapter coverage. The full suites passed 32 and 71 top-level
tests respectively, with no skips. Both vet checks passed. These checks
cover the shared transport. Route-specific authorization remains with
the corresponding stories.

### T020 Shared access components and API transport

Run these checks from `frontend` with the locked dependencies and the
Chromium setup described above. They use synthetic public settings and
an in-memory component build. No running API or provider account is needed.

```powershell
npm run test:unit -- src/api/identity.test.ts src/shared/ui/AccessForm.test.tsx
npm run typecheck
npm run test:unit
npm run test:e2e
```

The [transport tests](../../frontend/src/api/identity.test.ts) check
HTTPS origin matching, requests under `/api/v1`, same-origin cookies,
`no-store`, CSRF on writes, redirect refusal and safe response handling.
An unexpected combination of HTTP status and error code must not report
a vacant unit. For HTTP 429, use `try_later` even when a proxy returns
an empty body or HTML. Preserve `Retry-After` in whole seconds, including
zero. Leave the delay undefined if the header is missing, malformed or
outside the safe integer range. The transport never retries a write automatically.

The [component tests](../../frontend/src/shared/ui/AccessForm.test.tsx)
load the compiled theme through the component itself. Check the error
announcement, keyboard retry, disabled and pending states, feedback and
focus return after closing a dialog with Escape or its Close button.
A delayed retry initially lost focus when the field became disabled.
While waiting, the field now stays read-only and submission is blocked.
Tab to another control during the wait and verify focus stays there.

The missing modules initially failed the focused checks. After correction,
26 focused and 37 total Vitest tests passed, as did TypeScript. A separate
Chromium probe checked layouts at 320 and 960 pixels. V8 recorded calls
to all 14 mapped function entries in the transport, configuration and
component modules in that probe. This measures function execution only.
Seven of eight Playwright tests passed. The shell test still needs
`src/pwa/service-worker.ts` from T021. Both Go suites and integration
vet passed with PostgreSQL 17.10. No frontend change touched the database.

The T020 follow-up reproduced five proxy responses incorrectly reported
as 503 (R4-001). All five now preserve 429. A temporary 250 ms delay
before React mounted the dialog trigger also reproduced a missed Tab
keystroke (R3-001). The test now waits for the trigger to become visible
before pressing Tab. It passed with the delay and again after removal.
All 31 focused and 42 total Vitest tests passed, along with TypeScript.
Playwright still passed seven of eight pending T021.

### T021 Installable application shell

From `frontend`, run the shell and service worker checks with the local browser.

```powershell
npm run test:e2e -- tests/e2e/pwa-shell.spec.ts tests/e2e/identity-shell.spec.ts
npx.cmd --no-install vite build
npm run typecheck
```

The missing shell initially returned 404 for a direct QR link and had no
install manifest. The production build now emits a root service worker
and a standalone manifest with 192px and 512px icons. Browser tests check
the public, administrator and unit shell routes, worker registration,
versioned asset caching and private requests while offline. The shell
contains no authenticated content. Session restoration and the sign-in
views are implemented in later tasks.

On 2026-12-20, T020's focused Vitest checks passed 31 tests, the full Vitest
suite passed 42 tests, and TypeScript passed. T021's focused Playwright run
passed all four shell and service-worker tests. The Playwright checks use
local Chromium and verify direct QR navigation and offline private requests.
Real installed-device behavior remains pending.

### T022 Authentication HTTP contract tests

The T022 tests cover the HTTP request fields and statuses for both sign-in
forms, owner factor responses, setup and replacement endpoints, session reads,
sign-out, activity and authenticator status. They check CSRF, session cookie
attributes and clearing, one-time recovery-code views, error envelopes,
cache prevention and the HTTP presentation of throttling and provider outages.
The test service scripts outcomes to isolate the HTTP adapter.

The focused Go command currently returns RED at compile time because
`NewAuthenticationHandler` is still scheduled for T047. No HTTP assertions
ran. [T036](#t036-postgresql-sign-in-attempts-and-limits-closed) covers
rolling-window counts in PostgreSQL. Durable events and sign-in orchestration
remain in T039, T042 and T043.

### T023 Principal and current-stay tests

T023 specifies administrator and unit role denials, verified-scope resolution,
authorization before the unit-view lookup and a response limited to the
current username and greeting. A target unit or earlier stay in a request is
rejected before data is read. The direct anonymous QR route remains covered by
T021's browser test.

The focused Go command returns RED because `NewPrincipalResolver` and
`NewUnitViewsHandler` are scheduled for T045 and T049. Management, water-preview
and 003 route composition remain unimplemented until T050. These tests do not
claim those integrated handlers have run.

### T024 Factor and TOTP test-first state

T024 now includes RFC 6238 vectors for eight- and six-digit codes, period
boundaries, enrollment-step reuse, old authenticator and recovery-code
generations, distinct ten-code issuance, invalid confirmation, cancellation
before and during commit, lost-issuance retry and a protected replacement.
The mixed TOTP and recovery failure test uses fresh attempt IDs and changing
source addresses, checks the deadline immediately before and at release, and
keeps an unused code for the successful retry. A separate cancellation test
checks that the active factor and unspent codes survive replacement cancellation.

Focused Go test files return RED at compile time because the factor service
and TOTP verifier are planned for T031, T034 and T041. The assertion bodies
have not run against production behavior yet.

### T025 Credential and password-pool test-first state

The credential tests specify salted Argon2id verifier behavior, AES-GCM
nonce uniqueness and key rotation, purpose, owner and version binding, and
no plaintext or secret details on missing-key or tamper failures. The pool
test fills one worker and one queue slot, then checks overflow, cancellation,
timeout, worker error propagation and capacity recovery.

The focused test command returns RED because `NewCredentials`,
`NewUnitPasswordCipher` and `NewPasswordWorkPool` are planned for T033. No
security primitive or pool assertion has run against an implementation yet.

### T026 Turnstile adapter test-first state

The fake-provider tests cover success and rejection for each action and
hostname, missing proof without a provider call, expired or replayed tokens,
timeout and cancellation, one transient retry with the same idempotency key,
retry-budget exhaustion, and repeated direct submission under one provider
operation key. The tests also count the fake provider's external operations.

The initial run returned RED because `NewVerifier` was missing. T035 added
the verifier and T036 verified token reservations across attempts in
PostgreSQL. T042 connects both checks to the sign-in pipeline.

### T027 Session lifecycle test-first state

The session tests pin the administrator idle deadline after a 09:40 action,
including the final second and exact expiry, while a unit session remains
independent. They also exercise 120-day unit access, day-399 local proof
renewal, day-401 access, expired unrenewed proof with a still-valid server
session, independent revocation and sign-out.

The focused command
`go test ./internal/identity/application -run 'TestIndependentSessionLifetimes|TestUnitProofRenewalAndIndependentRevocation' -count=1`
returns RED at compile time because `NewSessionService` and
`NewMemorySessionRepository` are planned for T032. No assertion ran against a
session implementation yet.

### T028 PostgreSQL authentication concurrency probes

The real database probes cover the recovery-code, TOTP-step and enrollment
single-winner transitions; rollback after one recovery code was consumed;
duplicate widget reservation; cross-connection failure counting; a concurrent
retry of one early unit-throttle event; the last source-window slot; and replay
after a committed replacement confirmation whose response is treated as lost.

`go test -tags=integration ./internal/adapters/postgres -run '^TestAuth' -count=1 -v`
passed all six authentication test groups and their subtests against a
disposable local PostgreSQL 17.10 server. The source-window and lost-response
cases exercise test-side SQL transaction probes. T036 adds repository-level
coverage for attempts and limits. T037 covers factor persistence, with
service-level checks still pending. The optional Go race detector could not
start because this Windows Go toolchain requires CGO and no C compiler was
configured (`go: -race requires cgo; enable cgo by setting CGO_ENABLED=1`).

### T029 Access browser test-first state

The in-memory frontend-bundle tests cover anonymous QR navigation, direct
private denial, owner password followed by a second factor, unit password
without a factor, invalid credentials and stale cookies, widget failure,
provider outage and retry, `Retry-After` without ending another owner's
session, day-399 renewal and day-401 reopening in browser and installed-app
modes, cookie flags and removal, exact owner idle expiry, a suspended-tab
resume check, and absence of private API paths from client caches.

`npm run typecheck` passed. `npx playwright test tests/e2e/access.spec.ts --reporter=line`
ran nine tests: four passed and five returned the expected RED. The passing
cases cover anonymous QR/private denial, day-399/day-401 session behavior in
both client modes, and exact owner expiry with the unit session and public
listing still available. The RED cases stop because the current `AppShell`
has no sign-in form or suspended-tab revalidation; those UI behaviors are
planned for T051–T053. The test fixture blocks service workers and simulates
the API and Turnstile, so these results are not real HTTP authentication or
installed-device evidence. T021 separately verifies the production worker's
private-request cache behavior.

### T030 Owner recovery browser test-first state

`frontend/tests/e2e/owner-recovery.spec.ts` covers one-time issuance of ten distinct recovery codes, the first full sign-in, invalid and spent codes, replacement proof, cancellation, rotation to a new generation, stale codes and the remaining count. It generates disposable TOTP seeds and recovery codes in memory and disables Playwright traces, screenshots and video. Fixture-only setup and fresh-proof cookies are simulated; their names are not production cookie contracts.

`npm run typecheck` passed. `npx playwright test tests/e2e/owner-recovery.spec.ts --reporter=line` ran three tests and all three returned expected RED at the first missing authentication form in `AppShell`. No recovery assertion ran against an implemented UI; the form and recovery screens remain planned for T051–T053. The in-memory API is a contract fixture and does not prove real HTTP or PostgreSQL authentication behavior.

### T037 PostgreSQL owner, enrollments, generations and proofs (closed)

The [factor repository](../../backend/internal/adapters/postgres/factors.go)
persists the singleton administrator, initial and replacement enrollments,
active authenticator, ten-slot recovery sets, and single-use five-minute
replacement authorizations. Mutating owner operations serialize on a
schema-scoped advisory lock first and then acquire row locks in a fixed
order across `administrators`, `authenticators`, `enrollments`,
`recovery_codes`, `sessions`, and `replacement_authorizations`.
Confirmation and cancellation of replacements leave existing sessions
untouched and never grant new ones.

**Approved fixes.**
- Revalidation of the originating active owner session during authenticator
  replacement confirmation and cancellation.
- Exact nanosecond timestamp preservation for enrollment creation and expiry
  windows using bounded `*_subus_ns` remainders.
- Transactional error handling and savepoint rollback when PostgreSQL raises
  SQLSTATE `23514` during replacement proof consumption.
- Automatic expiration of abandoned initial enrollments and destruction of
  their pending encrypted seed when a new initial setup begins.
- Server-time revalidation after acquiring all required locks, including the
  owner session row lock, before committing replacement confirmation.

**Prior verification evidence (before this T038 session).** Executed from
`backend` against a disposable real PostgreSQL 17.10 database with `UTF8`
encoding. These results belong to the approved T037 handoff and are kept
separate from any verification run during subsequent tasks.

| Check | Observed result |
| --- | --- |
| `TestFactorRepo` | 17/17 PASS. |
| PostgreSQL adapter suite with `-tags=integration` | 89/89 PASS (335 total executions including subtests, 0 FAIL, 0 SKIP). |
| Adapter statement coverage with `-tags=integration` | 80.4%. |
| Focused `go vet` (with and without `-tags=integration`) | Passed. |
| `gofmt` | No differences. |

The repository-wide `go test ./...` and `go vet ./...` commands continued
to fail because of pre-existing undefined constructors owned by later
tasks (`internal/identity/application`, `internal/adapters/identity`, and
`internal/adapters/http`).

**Review record.** Codex completed the re-audit of T037. Gentle AI
lineage `review-a20cd135d31959b6` reached final state `approved`,
acknowledgement `acknowledged`, authority `burned`, with `R1-001` and
`R1-002` fixed and approved at a reported budget of `194/200` lines.

**Non-blocking observation retained.**
- Add a rollback test verifying full preservation of the previous factor
  and recovery set when inserting the new recovery code set fails during
  replacement confirmation.

### T036 PostgreSQL sign-in attempts and limits (closed)

The [attempt repository](../../backend/internal/adapters/postgres/attempts.go)
persists attempts before the limit decision and reserves an admitted widget
token digest across both forms for five minutes. It stores the pre-authentication
binding, role, expected action, subject and generation. A live challenge retains
proof of admission after the digest expires. The repository stores neither raw
widget tokens nor submitted credentials.

The [FR-019 limits](contracts/authentication.md#sign-in-limits) apply across
instances. Admission and reservation release serialize by account and stage.
Denials return the latest applicable IP, capacity or penalty deadline and
round the remaining delay up to whole seconds. They preserve the block
deadline and consume no additional slot.

**Regression evidence.** The tests reproduced an expired reservation counting
as a failure before cleanup, inconsistent locking during release and cleanup,
and a short pause advertising 294 seconds when the account needed 890.
The corrected tests passed. The [access migration](../../backend/migrations/002_04_access.sql)
and adapter preserve nanosecond remainders for attempt creation, verification
and expiry. The tests caught a lost 457 ns and cleanup one nanosecond early.
They now accept an exact five-minute challenge, reject one extra nanosecond
in Go and SQL, and retain a live attempt until its deadline. A scoped IPv6
address reproduced PostgreSQL error `22P02`. Removing the interface zone
before locking and storage makes all variants share one IP allowance.

**Verification at implementation time.** Run from `backend` using the
[disposable database setup](#t014-postgresql-runner-and-transaction-binding).
The final run used PostgreSQL 17.10 with UTF-8 and a freshly migrated schema.

| Check | Observed result |
| --- | --- |
| `go test -tags=integration -timeout 180s -count=1 -cover -v ./internal/adapters/postgres` | 67/67 passed, including 14/14 `TestAttemptRepo` cases. Adapter statement coverage was 80.9%. |
| `go vet -tags=integration ./internal/adapters/postgres` | Exit 0. |
| Independent checks | The retry deadline, timestamp precision, cleanup and IPv6 regressions passed. |

The last repository-wide `go test ./...` and `go vet ./...` runs exited 1
before the IPv6 fix. Tests referenced pending constructors in
`internal/identity/application`, `internal/adapters/identity` and
`internal/adapters/http`. The final IPv6 run covered the PostgreSQL adapter.
Upgrades from an earlier schema and end-to-end authentication remain unverified.

**Review record.** Gentle AI approved and acknowledged the final candidate
`review-8a36fa75d982b612` after targeted IPv6 validation. Its four advisory
findings cover three issues for future work.

- IP admissions, account samples and blocks still use microsecond precision
  and can expire up to 999 ns early.
- A positive limit duration below one microsecond can collapse to zero in SQL.
- Duplicate attempt IDs and replayed widget digests return the same error.

### T035 Turnstile Free Siteverify adapter (closed)

Implemented `backend/internal/adapters/turnstile/verify.go` and expanded
`backend/internal/adapters/turnstile/verify_test.go` against FR-017 and the
`SignInVerifier` port. Validates Siteverify `success`, configured hostname,
exact role action (`admin_sign_in` or `unit_sign_in`), token presence and
length (up to 2,048 bytes), redirects disabled without mutating the caller's
client, a shared three-second budget across at most one transient retry with
a deterministic UUIDv8 `idempotency_key`, strict bounded JSON decoding,
redacted errors, failure classification (`ErrProviderUnavailable` for missing
or unknown error codes on negative responses, known token rejections without
retry, `internal-error` and transient HTTP/transport errors with one retry),
and rechecks caller cancellation and shared budget expiry before returning
any result.

**Closure record:** The technical audit of T035 was approved, and all three
Gentle AI reviews were approved and acknowledged. Verification passed with
`22/22` focused tests, `87.5%` statement coverage, and focused `go vet`
exiting `0`. No T035 implementation files were modified at closeout.

Non-blocking observations retained on Turnstile tests:
- Retain coverage review of Turnstile test helper assertions alongside future
  adapter changes.
- Retain review of deterministic timeout/test-server cleanup behavior across
  platforms.

T036 covers cross-attempt digest reservation and rate limiting in PostgreSQL.

### T034 TOTP verifier, local QR and recovery codes (closed)

Implemented `backend/internal/adapters/security/totp.go` and
`backend/internal/adapters/security/recovery.go` with tests in
`totp_test.go` and `recovery_test.go` using six-digit 30-second TOTP,
injected time, local QR generation, and ten distinct recovery codes per
issuance (unique set ID, 128 random bits each, plaintext returned only on
issuance and salted hashes persisted).

**Closure record:** The technical audit of T034 was approved, and all
three Gentle AI reviews were approved and acknowledged. The nine
regression tests are GREEN, with `88.7%` statement coverage for the
`internal/adapters/security` package. No T034 implementation files were
modified at closeout.

Non-blocking observation retained for T040:
- Verify that the generated QR code contains the correct enrollment seed.

### T033 Password verifiers, authenticated encryption and shared work pool (closed)

Implemented `backend/internal/adapters/security/credentials.go` and expanded
`backend/internal/adapters/security/credentials_test.go` without modifying
T032 files, `totp_test.go` (T034), persistence, HTTP handlers or
`backend/$cov`.

- **Argon2id verifiers (`Credentials`):** Uses random 16-byte salts and
  approved initial parameters (`m=19456` KiB / 19 MiB, `t=2`, `p=1`,
  32-byte key, `argon2.Version=19`) encoded in PHC format with no
  whitespace. `Verify` parses and validates the stored algorithm, version,
  cost parameters, salt and digest, verifies with constant-time comparison,
  clears derived buffers and rejects malformed or whitespace-containing
  verifiers. `Hash` rejects empty passwords; `Verify` returns `false, nil`
  for empty passwords against a valid verifier. Administrators store only
  verifiers.
- **AES-256-GCM encryption (`UnitPasswordCipher`, `TOTPSecretCipher`):**
  Caches `cipher.AEAD` per validated 32-byte key ID after defensive key
  cloning, uses a fresh random 12-byte nonce per encryption and binds
  format version, purpose, key ID, owner kind (`unit_account` vs
  `administrator`), owner ID and version/generation via length-prefixed
  AAD. Supports key rotation (encrypt with current key ID, decrypt with
  envelope key ID if present). Fails closed with generic errors on
  invalid config, missing keys, invalid inputs, context cancellation,
  cross-purpose/cross-kind/cross-owner/cross-version mismatch or tampering
  without returning plaintext or secret material. Decryption authorization
  remains with the invoking use cases.
- **Shared bounded work pool (`PasswordWorkPool`):** Bounds all Argon2id
  operations (`Hash` and `Verify`, including reuse checks) via a single
  FIFO queue with configured worker limit, finite queue size and positive
  wait timeout. Cancels pending waits without invoking work, holds active
  slots until running callbacks return (even on context cancellation or
  panic), promotes queued waiters in FIFO order and returns
  `ErrPasswordCapacity` on overflow or wait timeout so HTTP handlers can
  map it to `503 identity_unavailable`.

**Verification:**
- RED (before implementation):
  - `go test -mod=readonly -count=1 -v ./internal/adapters/security/credentials_test.go` exited `1` (undefined `NewCredentials`, `NewUnitPasswordCipher`, `NewPasswordWorkPool`).
  - `go test -mod=readonly -count=1 -v ./internal/adapters/security` exited `1` (same plus T034's undefined `NewTOTPVerifier` in `totp_test.go`).
  - Expanded RED run on `credentials_test.go` exited `1` (also undefined `ErrInvalidPassword`, `NewTOTPSecretCipher`).
- Post-refactor isolated T033 checks (coverage profile written to `$env:TEMP` and removed afterward):
  - `go test -mod=readonly -count=1 -v -coverprofile=<temp> ./internal/adapters/security/credentials.go ./internal/adapters/security/credentials_test.go`: exited `0`, 12/12 top-level tests passed, `85.9%` statement coverage (`release`, `NewPasswordWorkPool`, `execute`, `popWaiterLocked`, `broadcastLocked`, `NewCredentials`, `NewCredentialsWithPool`, `encodeCipherAAD`, `appendLengthPrefixed`, `isValidIdentifier`, `NewUnitPasswordCipher`, `NewTOTPSecretCipher` at `100.0%`).
  - `go test -mod=readonly -count=10 -shuffle=on ./internal/adapters/security/credentials.go ./internal/adapters/security/credentials_test.go`: exited `0` (`4.030s`).
  - `go vet -mod=readonly ./internal/adapters/security/credentials.go ./internal/adapters/security/credentials_test.go`: exited `0`.
- Full package and repository suites (run before the final test-only FIFO addition):
  - `go test -mod=readonly -count=1 ./internal/adapters/security`: exited `1` (only T034's undefined `NewTOTPVerifier` in `totp_test.go`; re-verified after the final test edit with the same result).
  - `go test -mod=readonly -count=1 ./...`: exited `1` (`cmd/server`, `internal/adapters/postgres`, `internal/identity/domain`, `internal/water/application`, `internal/water/domain` passed; `internal/identity/application`, `internal/adapters/security`, `internal/adapters/turnstile`, `internal/adapters/identity`, `internal/adapters/http` blocked by pre-existing undefined constructors from T034/T035/T045/T047/T049).
  - `go vet -mod=readonly ./...`: exited `1` (same five pre-existing undefined constructors).

**Closure record:** Codex approved the technical audit of T033, and all
three Gentle AI reviews were approved and acknowledged. The corrected
verification result records 12/12 passing focused tests, `85.9%` statement
coverage, and focused `go vet` exiting `0`. No T033 implementation code
(`credentials.go` or `credentials_test.go`) was modified at closeout.

Follow-up items retained from T033:
- Limits on stored Argon2id verifier parameters.
- Memory budget accounting for concurrent password hashing (see T099).
- Password work pool guards and their tests.

### T032 Sign-in attempts, device eligibility and sessions (closed)

Implemented `backend/internal/identity/domain/session.go` and
`backend/internal/identity/domain/session_test.go` (stdlib only, no
infrastructure dependencies). Modeled role-scoped sign-in attempts without
plaintext secrets (`pending`, `verified`, `challenge`, `success`, `denied`,
`unavailable`, `expired`), widget-action binding, non-privileged pending
and challenge states, preserved widget reservation deadlines across
challenge transitions, owner-only 60-minute exclusive idle deadlines
checked before extension (with background checks leaving deadlines intact
and independent per session), unit sessions without server-side age or
inactivity limits (tested at 120, 401 and 3,650 days), device eligibility
requiring an active link on the same account and open stay, and rejection
of revoked sessions, rotated credentials, closed stays, foreign devices
and sessionless device links.

**Closure record:** Codex approved the technical audit of T032, and all
four Gentle AI reviews were approved and acknowledged. The RED/GREEN
report records 23/23 passing domain tests, 98.4% statement coverage, and
focused `go vet ./internal/identity/domain` exiting `0`. Full suites
(`go test ./...` and `go vet ./...`) remain blocked by pre-existing
undefined constructors from later tasks (`internal/identity/application`
`NewSessionService`/`NewMemorySessionRepository` left for T045, plus
`security`, `turnstile`, `identity` and `http`). No T032 code was modified
at closeout.

T036 addressed both restoration checks. The repository rejects deadlines
outside the permitted window and requires proof of a widget reservation for
restored `verified` and `challenge` attempts.

### T031 Account and verification domain rules (closed)

Implemented `backend/internal/identity/domain/account.go` and
`backend/internal/identity/domain/factor.go` with unit tests in
`account_test.go` and `factor_test.go` (stdlib only, no infrastructure
dependencies). Verified singleton administrator invariants, non-recoverable
owner verifier separation, unit account identity immutability, Unicode
non-whitespace username and verifier checks, version-zero and positive
credential agreement, retired verifier retention without ciphertext,
single-step replacements with strictly advancing assignment instants,
enrollment five-minute lifecycle (initial and single pending replacement,
seed cleared on cancel/expire/consume, confirmation rejected when
`now < CreatedAt` or `now >= ExpiresAt`, exact `now == CreatedAt` accepted,
rejected replacements leaving the active factor, recovery codes and pending
enrollment intact), TOTP current-or-previous 30-second step enforcement
with enrollment-step consumption, validation of ten recovery code records
(slots 1–10, matching owner/generation/set, non-empty salt/digest,
distinct digests and unused state at issuance), single-use consumption,
and retirement of prior generations and sets.

The T031 follow-up regression test
`TestEnrollmentConfirmationTimeWindowBoundaries` reproduced acceptance of
`now < CreatedAt` in both `ActivateInitialOwner` and
`ConfirmReplacementEnrollment` (in UTC and with a `-05:00` offset) before
adding explicit lower-bound checks. Existing `now == ExpiresAt` rejections
and TOTP step rules remain unchanged.

**Closure record:** Codex approved the technical audit of T031. Gentle AI
approved and acknowledged the security review of `account.go` and
`factor.go` (the authority inventory is clean with no active entries).
Non-blocking observations retained for follow-up: validate negative
versions and verify generation of ten original distinct recovery codes in
T034.

Note the boundary with T034: T031 validates the domain structure of ten
hashed recovery code records (`RecoveryCode`) and enforces single-use
consumption. Generating ten original distinct printable recovery codes
(128 random bits each, unique set identifier and salted hashing) and
matching RFC 6238 TOTP codes belong to and are verified in T034.

Remaining guarantees outside T031: global singleton, username, unit and
concurrency uniqueness across transactions (PostgreSQL constraints in
T015–T016 and repositories in T037–T039/T065); Argon2id hashing, AES-256-GCM
encryption and reuse checks against historical passwords (T033, T061,
T064); generation of ten original distinct 128-bit recovery codes, salted
hashing and RFC 6238 TOTP code matching (T034); and sign-in sessions,
attempts, rate limits, Turnstile verification, and HTTP/UI flows (T032,
T035–T053).

From `backend`, `go test ./internal/identity/domain -count=1 -v` passed
18/18 top-level tests (0 failed, 0 skipped), statement coverage reached
99.7% (every function at 100.0% except the unreachable defensive
`idx < 0` guard in `ConsumeRecoveryCode` at 94.7%), and
`go vet ./internal/identity/domain` exited 0. `go test ./...` and
`go vet ./...` remain blocked only by pre-existing undefined constructors
scheduled for T032 onward (`internal/identity/application`,
`internal/adapters/security`, `internal/adapters/turnstile`,
`internal/adapters/identity`, and `internal/adapters/http`).

### T020–T030 verification closeout

The Spec Kit prerequisite check resolved `specs/002-identity-access` with `tasks.md` available. Frontend checks passed `npm run typecheck` and `npm run test:unit` (42/42). The full Playwright suite ran 23 tests: 15 passed and eight returned RED. Seven stop at the still-missing authentication forms; one stops because suspended-tab session revalidation is not implemented. These paths are planned for T051–T053. The focused T030 recovery run executed three cases; all three stopped at the missing authentication form before any recovery assertion ran.

`go test ./...` and `go vet ./...` remain blocked at compile time by test references to constructors scheduled from T031 onward, including session, security, principal, Turnstile and HTTP authentication implementations. No application authentication behavior is claimed from these test contracts.

`go test -cover ./internal/adapters/postgres ./internal/identity/domain ./internal/water/...` reports 17.1% for PostgreSQL without integration tags, 100% for the identity domain, 100% for water application and 94.7% for water domain. The complete PostgreSQL adapter suite passed against the disposable local PostgreSQL 17.10 server with `go test -tags=integration -cover ./internal/adapters/postgres -count=1`, at 90.7% statement coverage. The frontend has no coverage script in `package.json`.

Gentle AI review mode was on. The complete selected candidate exceeded the native lens context budget before review authority was created. The separate T021 candidate had already been acknowledged. Reduced assessments returned `medium` with `review_due_reason: under_budget` for T020 shared UI and transport (7 paths, 568 lines), T022–T027 backend contracts (7 paths, 1,668 lines), T028 PostgreSQL concurrency probes (1 path, 337 lines), and T029–T030 browser access and recovery tests (3 paths, 1,026 lines). Native policy did not require lens runs or candidate consent for these reduced candidates. The earlier `invalid_request` came from passing lens options while the current transition required untracked selection; selectorless status returned that collection step as expected. No Gentle AI issue was filed.

## Planned implementation checks

These commands describe the target test interface. Use them only once the
corresponding packages, fixtures and frontend lockfile exist.

- Use an isolated, disposable PostgreSQL 17 test database. Require the
  integration runner to reject a production target, apply the shared schema
  and restore synthetic fixtures between cases. Supply disposable keys
  through the test environment. Never reuse owner records or credentials.
- Use a test clock with the portfolio calendar set to `America/Lima`.
  Start at 2026-12-16 unless a row specifies otherwise. Provide deterministic
  pass, fail, timeout and replay results at the Turnstile port. Use a local
  WhatsApp navigation spy and a mock clipboard. Do not send messages.
- Use the locked frontend dependencies and a compatible Node.js release. The
  browser runner must start the Go service and PWA on one test HTTPS
  origin with the same isolated fixtures. Use a virtual authenticator
  clock for TOTP steps and verify a real compatible app with a disposable
  account before release. Never include a secret, enrollment image or
  printable code in a test report.

```powershell
Push-Location -LiteralPath backend -ErrorAction Stop
try {
    go test -count=1 ./internal/identity/...
    if ($LASTEXITCODE -ne 0) { throw 'Identity tests failed' }
    go test -count=1 -tags=integration ./...
    if ($LASTEXITCODE -ne 0) { throw 'Go integration tests failed' }
    go test -count=1 ./...
    if ($LASTEXITCODE -ne 0) { throw 'Go tests failed' }
} finally {
    Pop-Location
}
Push-Location -LiteralPath frontend -ErrorAction Stop
try {
    npm ci
    if ($LASTEXITCODE -ne 0) { throw 'Frontend dependency installation failed' }
    npm run test:unit
    if ($LASTEXITCODE -ne 0) { throw 'Frontend unit tests failed' }
    npm run test:e2e
    if ($LASTEXITCODE -ne 0) { throw 'Frontend end-to-end tests failed' }
} finally {
    Pop-Location
}
```

Run each command only after the preceding command succeeds. Expect exit
code zero with the intended tests actually executed. A missing suite,
skipped integration check or fixture substitute for 003 is incomplete
evidence. Repeat registration, reads and handover with the real adapters
before claiming integrated coverage.

## Acceptance walkthrough

Use the [numbered examples](spec.md#user-scenarios--testing) as the source
of expected behavior. Each row starts from its own fixture. Run each
user-facing scenario in a browser and as an installed PWA (SC-001).
Repeat forbidden operations as direct HTTP requests with the relevant
client's own cookies and CSRF context. Inspect both the response and
committed state, including the absence of unintended effects.

Use the owner, a signed-out visitor, units `PROP001-DEP101` and
`PROP001-DEP102`, and a phone and laptop for 101 sharing one source IP.
Keep a third client for 102. Use distinct fictional passwords and isolated
cookie stores. Keep one published unit with a pending private edit and an
unpublished unit. Reset occupancy as required by each case.

### Story 1 — Access and recovery

| Scenarios | Exercise and expected result | Criteria |
| --- | --- | --- |
| 1–3, 9 | Open the QR link without installation or Turnstile. Pass the widget without signing in and request private history directly. Only published fields are visible. Both sign-in forms show the widget. An owner password returns 202 until a valid app code grants both units. An occupied unit opens its own view without a second factor. | SC-001, SC-015, SC-017 |
| 4–5 | With a unit session request another unit, earlier stay, owner panel and shared water preview. Try a wrong password and repeat after logout. Expect 403 for a wrong role and 401 for missing access. Inspect that no protected records were returned or changed. | SC-001 |
| 6 | Restart both clients after 120 inactive days with proof intact. Expect no extra sign-in. After sign-out, reopen and expect a new sign-in. Run the [cookie lifetime checks](#cookie-lifetime) separately. | SC-014 |
| 7–8 | Omit, alter, expire and reuse the app code. Check that no session or password is returned. Sign in at 09:00 and deliberately open 101 at 09:40. Background polling leaves the panel available at 10:39:59 and private content hidden at 10:40. Direct reads fail until both factors succeed. Unit sessions stay active. | SC-015, SC-016 |
| 10–11 | Submit both roles without a valid widget result, including direct calls. Simulate a timeout and unavailable widget. Expect no session or link, a retry control, working QR reads and unchanged valid sessions. Enforce the owner deadline during the outage. Retry with fresh proof after recovery. | SC-017 |
| 12–14 | Complete initial enrollment. Count ten distinct codes. Spend one with valid credentials and verify its reuse fails. Reject invalid codes, absent or wrong passwords and failed widget checks. Confirm a new app. Verify the old app and all nine unused old codes fail. Count ten fresh codes and use one exactly once. | SC-019 |
| 15 | In independent runs, spend one code and cancel replacement or inject failure before commit. Expect the original app, nine usable original codes, no new set and no reuse of the spent code. | SC-019 |
| 16 | With a valid password and fresh challenges, alternate three wrong TOTP codes and two invalid recovery codes. Check that an unused recovery code is blocked without being spent. Retry with fresh proof at the exact deadline. Verify the [limit boundaries](#limits-and-capacity). | SC-020 |

### Story 2 — Handover and dates

| Scenarios | Exercise and expected result | Criteria |
| --- | --- | --- |
| 1–3 | Start 101 on December 1. Close on December 16 using “Finalizar alquiler” and a new password. Expect zero open stays, both clients unlinked and revoked, 102 unaffected, the old password denied, and no records or notifications for a client reconnecting after closure. | SC-002, SC-014 |
| 4, 7 | Submit a replacement without explicit closure and a combined closure with a successor. Cancel a valid form and separately inject a write failure. Compare the original credential version, open stay, session and link IDs, and listing. All remain unchanged. | SC-008 |
| 5–6 | On a vacant unit replace the password with whitespace as the name. Expect “Libre” with no new dates. Use a separate password action with Sam to create exactly one open stay. Expect “Ocupado” privately and “Alquilado” on a published listing. | SC-008 |
| 8–9 | Defer 101 and set a first password with no name on 102. Reopen 101. Its username persists and no password can be obtained. Assign Alex later. Separately verify a first arrival for Alex defaults to December 16 and Sam's arrival on replacement accepts December 5. Neither credential takes effect before confirmation. | SC-009, SC-010 |
| 10–11 | Record a December 12 departure on December 16. Verify the earlier date in history and current confirmation time for revocation. Reject Sam's December 11 arrival. Accept December 12 in a separate command. No earlier data or device access transfers. | SC-002, SC-011 |
| 12 | Test both vacancy origins with correct current credentials. Expect 403 and the exact [FR-012 message](contracts/authentication.md#verification-sequence), no session and no link. The old password and an unset password never produce that message. | SC-012 |
| 13 | For a December 1 start, reject November 30 and December 17 departures with no writes. Accept December 1. Scenario 1 covers the inclusive upper bound. | SC-018 |
| 14 | Close 101 with B after Alex used A. Reject A for Sam with 422 `password_reused` and B with 422 `password_unchanged`. Keep B, vacancy, version and history intact. Assign C and verify that A fails. In separate fixtures allow A on 102 and reject a retired vacancy password on 101 during closure. Inspect only salted verifiers for retired versions. | SC-008 |
| 15 | Drop a committed closure response. Delay or fail either read. Changes stay disabled until access and history agree. Verify one closure, one version increment and no replay. Repeat after rollback and require fresh confirmation. Start with a history double, repeat with the 002 reader, then the actual 003 consumer. Record each separately. | SC-008 |

### Stories 3–5 — Isolation, devices and manual help

| Story and scenarios | Exercise and expected result | Criteria |
| --- | --- | --- |
| 3, 1–3 | Move from Alex to Sam. Keep the username, payment, message and both dated stays in owner history. The vacant form starts blank. Sam sees none of Alex's data, even through direct requests. | SC-003, SC-004 |
| 4, 1–3 | Make two successful attempts from one IP and one failed attempt. Expect three distinct events with time, IP, outcome and original stay after handover. Only the owner can read them. No secret appears. | SC-005 |
| 4, 4–6 | Revoke the offline phone, then repeat from a fresh fixture with all 101 devices. Expect one and zero original sessions respectively. Reconnect, try the old proof and sign in again with the same password. Verify unchanged status, stay, owner and 102. A visitor or unit cannot revoke any session remotely. | SC-013, SC-014 |
| 4, 7 | Send five wrong passwords for 101, then one blocked submission. Verify one event per request, five failures and one throttle, with time, IP and applicable stay. No new session or device. Repeat during vacancy with a null stay. Sign in to 102 from that IP below the source limit. Unknown accounts add no unit events. | SC-005, SC-020 |
| 5, 1–3 | Capture the WhatsApp help link with no credentials. Verify masked display, explicit reveal and copy for the selected unit. Simulate one manual resend. Sign in twice separated by sign-out. The linked phone, original stay and move-in date remain unchanged. | SC-006, SC-007, SC-010 |
| 5, 4–5 | Deny direct reveal and copy for a visitor, either unit and a signed-out owner. After handover only the replacement is retrievable. Verify encrypted storage and absence of passwords in history, traces, automatic notifications and help links. | SC-006, SC-007 |

### Cookie lifetime

Use an injected server clock and a controlled cookie store for the browser
and installed app separately. Start at day 0. On day 399 use the original
cookie and inspect the renewed 400-day lifetime. On day 401 expect access
to the same stay without signing in. In independent runs expire an unrenewed
cookie or clear storage. Expect a new sign-in and an unrevoked server
record. A revoked session must fail even with a renewed cookie. Repeat
restart, renewal and storage removal on real clients. Record platform caps
and any simulated time separately from observed behavior.

### Limits and capacity

Use the default [sign-in limits](contracts/authentication.md#sign-in-limits)
with a controllable clock and fresh fixtures.

1. For each login form fail five password checks within 15 minutes. Change
   IP and try again. Expect 429 and a decreasing `Retry-After` until exactly
   15 minutes after failure five. Rejections cannot move that deadline.
   Repeat with mixed factor methods. Begin a fresh sign-in at expiry. Keep
   all existing sessions usable throughout.
2. At one instant admit 60 submissions from one IP across both forms and
   the factor route without hitting account limits. Request 61 returns
   429 before verification. Another source still works. At 60 seconds
   the first source can retry. Race the last slot. Verify one winner
   and one event per resolved unit submission even on early rejection.
3. Inject Turnstile outages and internal retries. Verify no extra failures,
   source charges or duplicate events from retries. Restore the provider
   and confirm access with fresh proof.
4. Configure a small [password work pool](research.md#password-work-capacity).
   Fill workers and queue with login and historical checks. Verify 503 on
   overflow and wait expiry, no partial writes, no failed-proof penalty and
   one overload event per affected unit sign-in. Cancel queued work and
   inject worker errors. Confirm capacity returns and the next check works.
   Record worker and queue limits, wait timeout, peak memory and latency
   under measured load on the target host before setting production bounds.

## Cross-boundary checks

1. Register unit 4 at PROP001 and verify `PROP001-DEP04`. Induce a
   provisioning failure for a different unit. Verify no partial unit or
   orphan account. Reopen the committed unit and confirm its account ID
   survives the first assignment.
2. Compare published fields before and after closure, maintenance and
   move-in. Only the rental status changes. No listing is created for a
   private unit. When occupancy cannot be read, expect 503 on public reads
   and no administrator preview token. Contrast with a Turnstile outage.
3. Race two uses of one recovery code and two confirmations of one
   enrollment. Expect at most one success each. Drop the response after a
   committed replacement and verify that a retry cannot issue another set.
4. Race unit sign-in with closure and two named move-ins with one another.
   Verify no old-session access survives closure and at most one stay opens.
   Replaying an earlier closure must leave the successor untouched.
5. Inspect cookie flags and caches, reject cross-origin writes, try a
   duplicate widget token and restore a suspended tab after revocation.
   Confirm that no private view is restored from cached state.

Record the scenario, client, test time, sanitized outcome and state change.
Report missing or skipped proof separately. Keep fixtures, credentials
and screenshots containing secrets out of the repository.

## T038 session resolution after a database wait

The integration regression holds a PostgreSQL relation lock until an
administrator session reaches its exclusive idle deadline. Resolution
previously accepted the session with a timestamp sampled before the wait.
The repository now samples time after reading the session and rejects it
with `ErrSessionExpired`. The regression failed before the change and passed
afterward. The full PostgreSQL adapter integration suite, domain tests and
integration vet passed. Independent verification and the corrected native
review completed successfully.

## T039 verification

PostgreSQL 17 integration and vet passed. Independent verification caught standalone success recording; the correction rejects it, requires a transaction for success, and rejects duplicate success. The corrected native review was acknowledged. Additional tests cover vacant accounts, retired credentials and cross-account attribution. A test-only assessment returned under_budget.

## T040 verification

Owner setup, protected enrollment and confirmation, expiration, throttling, and terminal echo restoration passed focused tests and the PostgreSQL 17 suite. Windows, Linux and Darwin builds checked. Independent verification passed and native review authority was acknowledged. The terminal guard was checked with injected controls; a physical terminal was not exercised.

## T041 verification

Confirmed replacement and cancellation bind to the current owner session and generation. PostgreSQL tests cover single-use proof, old-code retirement, one-time issuance, stale replay, abandoned seed cleanup and expiry after a lock wait. Full PostgreSQL 17 suite and vet passed. Independent verification passed and native review was acknowledged. Expired seeds are removed on the next authorized access; startup cleanup remains part of composition.

## T042 verification

Shared login admission resolves accounts before limits, reserves widget proof, checks current passwords and records attributable outcomes. Provider outages remain distinct. PostgreSQL integration and Go tests passed; independent verification passed and native review was acknowledged.

## T043 verification

Owner challenges bind the original context and factor generation. TOTP and recovery share limits, consume proof once, and commit the session and replacement authorization together. Replay, concurrent recovery and rollback tests passed. Native review was acknowledged.

## T044 verification

Unit sign-in rechecks current credential and open stay under lock. Vacancy and denied outcomes are attributed without creating links or sessions. Device reuse, credential changes and rollback passed PostgreSQL tests. Native review was acknowledged.

## T045 verification

Session reads resolve current role and stay, derive stable session-bound CSRF, and preserve idle deadlines. Deliberate activity and sign-out revalidate under lock. Independent sessions, long-lived unit access and revoked copies passed PostgreSQL tests. Native review was acknowledged. Existing draft tests were replaced with tests of the implemented interfaces.

## T046 verification

HTTP contract tests and vet passed. Signed pre-authentication, live session roles, exact-origin CSRF, protected cookies and slow-step renewal verified. Native review acknowledged and authority burned.

## T047 verification

HTTP contract tests and vet passed. Sign-in, session, sign-out, error mapping and 400-day unit cookie renewal verified. Native review acknowledged and authority burned.

## T048 verification

HTTP and PostgreSQL integration tests passed. Initial and replacement enrollment, proof consumption, stale replay and secret-limited responses verified. Native review acknowledged and authority burned.

## T049 verification

HTTP and principal tests and vet passed. Owner activity, unit-only views and live principal resolution verified. Native review acknowledged and authority burned.

## Running the identity server

Set `APP_ORIGIN`, `PORTFOLIO_TIME_ZONE`, `DATABASE_URL`, the Turnstile
settings, the key references and the Argon2 capacity settings outside the
repository. The server resolves `env:NAME` references from server-only
environment variables. Encryption keys must be independent, base64-encoded
32-byte values. Keep previous versions available through
`UNIT_PASSWORD_PREVIOUS_KEY_REFS` and
`AUTHENTICATOR_SEED_PREVIOUS_KEY_REFS` during controlled rotation. References
identify immutable key versions. Keep secret values out of frontend variables
and logs.

Apply the identity migrations to the intended database using the established
migration procedure. Configure `TLS_CERT_FILE` and `TLS_KEY_FILE` for HTTPS
and set `LISTEN_ADDR` to the desired listener address. The server starts
with `go run ./cmd/server` from `backend`. Use
`go run ./cmd/server -owner-setup` in an interactive terminal to obtain the
short-lived initial authorization. Transfer it only through the protected
setup context described in the authentication contract.

The catalog and portfolio handlers belong to their respective features.
Identity protects the owner handler when it is supplied to the server
composition. Public catalog requests bypass identity middleware. The
standalone server currently returns 404 for catalog routes until a catalog
handler is supplied. Identity initialization failures return 503 on identity
routes and leave supplied public catalog routes available. The server retries
initialization every five seconds, with a fifteen-second limit per attempt,
and activates the complete identity router after success without a restart.
The local owner setup command reports its initialization failure immediately.
Startup and periodic cleanup remove expired sign-in attempts, replay
reservations and limit state while preserving separate unit audit events.
Proof confirmation records failures and releases admitted reservations using
a bounded independent context after a client disconnect. Activation continues
to require the original live request context.

## T050 verification

Full Go tests, PostgreSQL 17 integration tests and vet passed. Composition tests verified public catalog isolation, owner-only authorization, key isolation, shared clocks, Turnstile limits and setup browser binding. Native reviews acknowledged and authority burned. Windows race detection could not run because the available Clang rejects -mthreads.

## T054 verification

Frontend typechecking and 42 unit tests passed. The access and owner-recovery Playwright suites passed 12 tests against isolated identity fixtures. The initial access run reproduced missing forms. The real catalog and portfolio boundaries and physical-device behavior remain pending for T097–T100.

## T053 selected-unit session verification

`npm run typecheck` passed. `npm run test:e2e -- tests/e2e/access.spec.ts tests/e2e/owner-recovery.spec.ts` passed 12 tests against isolated identity fixtures. `identity-panel.spec.ts` confirms that deliberately selecting each unit sends exactly one administrator activity request; background access, history, device and event reads send none. The route and lifecycle fixtures also cover same-session synchronization, denial, expiry, restore and reconnect. This evidence is fixture-based; actual 003 host integration remains pending under T097–T098.

T055 path correction: `backend/internal/adapters/identity/provisioning_test.go` does not exist. `backend/internal/identity/domain/stay_test.go` and `backend/internal/adapters/postgres/registry_integration_test.go` cover `PROP001-DEP04`; registration rollback and snapshot evidence is in `backend/internal/adapters/postgres/provision_integration_test.go` (`TestBoundProvisioningRollbackAndSnapshot`); composed preview/publication/draft-isolation evidence is in `backend/cmd/server/composition_integration_test.go` (`TestProductionCatalogWithPostgres`), with catalog occupancy coverage in `backend/internal/adapters/postgres/identity_catalog_integration_test.go`. The complete tagged PostgreSQL 17 suite passed in the T101 follow-up. T055 remains open for verification through the actual 003 registration caller.

## T056 administrator credential HTTP verification

`go test -count=1 ./internal/adapters/http/admin ./internal/identity/application` passed. The HTTP boundary tests cover owner/visitor/unit status handling, malformed and mixed commands, stale version and stay, orphan move-in dates, current and retired password rejection, successful first assignment and explicit closure, and workload failure mapped to 503 without a commit. Successful responses contain only the access projection with `Cache-Control: no-store`; rejected and successful responses contain no synthetic password. These tests use an in-memory application store at the HTTP boundary, not PostgreSQL persistence.

## T057 stay-date and unit-scope verification

`go test -count=1 ./internal/identity/domain ./internal/identity/application` passed. `stay_test.go` covers the exact Lima calendar dates from 2026-12-01 through 2026-12-17, first and subsequent arrivals, blank and cleared names, inclusive move-in/move-out limits, invalid dates, and departure followed by a same-day successor. Application tests prove the A → B → A rejection for unit 101, allow A on unit 102, and verify invalid move-in and move-out dates preserve the account snapshots with zero commits. The complete tagged PostgreSQL 17 suite passed the related persistence and handover coverage; T055 remains partial only for the real 003 registration caller and T100 for real-client checks.

## T058–T059 handover verification status

`npm run test:e2e -- tests/e2e/identity-handover.spec.ts` passed six tests. Fixtures cover a lost closure reply/no replay; deferral and first assignment; closure invalidating two former clients and preserving 102; vacant sign-in denial; rejected direct/combined changes; cancellation; blank-name replacement; departure and arrival boundaries; retired-password rejection; and password reuse isolation by unit. T090 separately covers named successor sign-in. The complete tagged PostgreSQL 17 suite also passed, including registration rollback, handover races, sign-in/closure ordering and production catalog composition. T058 is closed. T059 remains partial because no future-delivery caller or real 003 status-only publication consumer exists in the current runnable feature.

## T060–T062 username and stay transitions

T059's closure fixture now disconnects the phone browser context before the owner closes the stay. On reconnect, the first `/auth/session` request returns 401 and the sign-in form replaces the former occupant view. `npm run test:e2e -- tests/e2e/identity-handover.spec.ts` passed all six focused tests, `npm run typecheck` passed, and the complete `npm run test:e2e` passed all 41 tests. This fixture still does not exercise real notification delivery; there is no future-delivery caller in this feature.

`go test -count=1 ./internal/identity/domain ./internal/identity/application ./internal/adapters/postgres` and `go test -count=1 ./internal/adapters/http/admin` passed. Domain tests cover generated username formatting and rejection of missing/whitespace property codes and non-positive unit numbers, named and blank arrivals, inclusive stay dates, explicit departure confirmation and same-day succession. The provision adapter retains the supplied registry unit ID, and the registry request decoder rejects client-supplied identity/credential fields. Current and retired credential checks are scoped per unit; the admin HTTP boundary rejects stale stays and invalid dates before writes.

## T063–T070 application, persistence and handover status

The application and default PostgreSQL package tests passed with `go test -count=1 ./internal/identity/application ./internal/adapters/postgres`; the administrator HTTP suite passed with `go test -count=1 ./internal/adapters/http/admin`. `npm run typecheck` passed, and `npm run test:e2e -- tests/e2e/identity-handover.spec.ts` passed two isolated fixtures for first assignment/deferral and lost closure response reconciliation without replay. Unit provisioning uses caller-supplied registry IDs and a transaction-bound repository; access and occupancy read from a consistent snapshot, and the composed catalog test records only live rental-status projection with fail-closed 503 for unknown occupancy. The credential repository's transaction commits verifier history, credential version, stay changes, session revocation and device unlinking together.

T063–T064 and T066–T069 are implemented with the focused evidence above. For T065, `CheckFutureDeliveryEligibility` reuses `Session.CheckUnitAccess`; ten independent cases verify active linked sessions, missing/revoked sessions, stale credentials, closed stays, and unlinked, foreign, previous-stay, alternate or future links. The guard test failed against the baseline because the application use case did not exist; the new test passes. The complete tagged PostgreSQL 17 suite passed its persistence and rollback coverage, so T065 is closed. No future-delivery dispatcher exists in this feature. T070 remains partial for real 003 registration/history/publication and browser evidence; fixture and PostgreSQL handover tests pass.

## T071–T077 history and current-stay status

`go test -count=1 ./internal/adapters/identity ./internal/identity/application` and `go test -count=1 ./internal/adapters/http/unit ./internal/adapters/identity ./internal/identity/application` passed. `npm run test:e2e -- tests/e2e/occupant-isolation.spec.ts tests/e2e/identity-handover.spec.ts` passed five tests; `npm run test:e2e -- tests/e2e/pwa-shell.spec.ts` passed three; `npm run typecheck` passed. Equal-date and vacancy-gap fixtures deny prior-record access after restoration/late responses and preserve owner references. The current-stay endpoint exposes only the verified current stay and rejects client-selected history IDs. T073's remaining blank-name assertion now passes in the admin handover fixture in `unit-help.spec.ts`, and T075–T076 are closed. T072 is now closed: `TestUnitHistoryConfirmationOrderAndReferences` passed in the complete tagged PostgreSQL 17 suite. T071 still needs real 002 history/access reconciliation; T074/T077 still need the real 002 reader wired into reconciliation and a real 003 history consumer.

## T078–T087 device and audit status

`go test -count=1 ./internal/adapters/http/admin ./internal/identity/application ./internal/adapters/postgres` passed. `npm run test:e2e -- tests/e2e/identity-devices.spec.ts tests/e2e/identity-panel.spec.ts` passed three tests; device revocation reloads the selected unit and returns focus, while private event lists support retry and clear prior selection data. T078 is now closed: handler tests cover owner/unit denial, zero unauthorized calls, selected unit/stay/cursor forwarding, invalid foreign-cursor responses, storage-error redaction, filter errors and no-store. T080 passes two fixtures, including a production-bundle admin/device sequence that revokes one offline device, then all devices in a fresh fixture, reconnects with the unchanged password and preserves owner/102 sessions. T087 is now closed: the offline reconnect fixture rejects the first stale session request, the device-access integration test passes its PostgreSQL 17 revoke/reconnect and isolation checks, and the unchanged-password browser fixture passes. T079's PostgreSQL 17 tests passed, but missing-account and original-stay-after-handover audit cases remain unverified.

T081 scope-forwarding follow-up: `go test -count=1 -run '^TestDeviceCommandsRequireExplicitScope$' ./internal/identity/application` and the focused admin device/event handler tests passed. The service test asserts the exact unit, stay and device ID for a single revocation, and the exact unit/stay with empty device ID and `all=true` for bulk revocation. The complete tagged PostgreSQL 17 suite also passed the scoped persistence tests. T081 remains partial only because no future-delivery caller exists to consume the eligibility guard.

## T088–T095 disclosure and help status

`go test -count=1 ./internal/adapters/http/admin ./internal/identity/application` passed. `npm run test:e2e -- tests/e2e/unit-help.spec.ts tests/e2e/identity-panel.spec.ts` passed four tests before the handover fixture was added; `npm run test:e2e -- tests/e2e/unit-help.spec.ts` now passes three tests and `npm run typecheck` passes. The fixtures verify hidden-by-default password display, manual copy, clipboard failure, late responses after a unit switch, a unit-only help URL without account data, one simulated resend, two browser sign-ins, direct reveal denial and post-handover successor sign-in. The handover fixture uses the admin panel to close the former stay and assign Sam separately, then verifies old session/password rejection and the successor's help link and sign-in. This is stubbed API evidence; no live 003 host or WhatsApp delivery was used. T088 checks selected units 101/102 and current versions, expired owner, wrong-key redaction, same-origin CSRF and no-store responses. T089 is now closed: `TestDisclosureEncryptedBindingAndReadOnly` and the complete tagged PostgreSQL 17 suite passed. No WhatsApp was contacted.

## T096 selected-unit panel verification

`npm run test:e2e -- tests/e2e/identity-panel.spec.ts` passed one isolated browser fixture. It verifies keyboard confirmation and cancellation focus, focus return after successful device sign-out, pending and failure announcements for password changes, password reveal, devices and sign-in history, read retries, and clearing prior unit details after selection changes. `npm run typecheck` passed. These component probes use intercepted API responses; real host behavior remains pending under T097–T098.

The latest `identity-panel.spec.ts` also counts the selected-unit `/access` read and proves that a successful device revocation triggers a fresh read while focus returns to the signed-in-devices heading. The RED run failed at the missing second read; after the fix, `npm run test:e2e -- tests/e2e/identity-devices.spec.ts tests/e2e/identity-panel.spec.ts` passed two tests and `npm run typecheck` passed. The API responses remain intercepted.

## T093 current-password expiry verification

`npm run test:e2e -- tests/e2e/identity-panel.spec.ts` passed both tests, and `npm run typecheck` passed. The isolated production-bundle browser test reveals a synthetic current password, changes the intercepted session check to expired, triggers the same resume revalidation used by the app, and verifies the sign-in form replaces the private panel with no password left in the DOM. Existing tests also cover no automatic reveal, explicit Show/Copy, clipboard failure, a late response after unit switching, and clearing after stay closure. These browser checks use intercepted API responses; they do not prove the live 003 host or an installed-PWA walkthrough.

## T094 manual sign-in help verification

`npm run test:e2e -- tests/e2e/access.spec.ts tests/e2e/unit-help.spec.ts` passed 10 tests. The actual admin sign-in form omits the help link; the unit form exposes only the configured WhatsApp URL, with no username or password in the link, and produces no password-reveal request. The shared production-bundle test fixture supplies a synthetic public contact, documented by `VITE_OWNER_WHATSAPP` in `frontend/.env.example`. The WhatsApp link was inspected locally; no message was sent and no live provider was contacted.

## T095 manual resend sequence

`npm run test:e2e -- tests/e2e/unit-help.spec.ts` passed both tests, and frontend typecheck passed. The production-bundle fixture starts with a signed-in phone and a signed-out browser. It manually supplies the synthetic current password once, signs the browser in, signs it out and signs it in again. Both responses retain the same username; the phone cookie, unit identity, stay ID and move-in date remain unchanged. The previous synthetic password returns 401 and creates no browser session. `go test -count=1 ./internal/identity/application -run TestCredentialReuse` also passed. These API responses are intercepted; they do not prove persisted state, real WhatsApp delivery or the live 003 host.

## T099 local cryptographic capacity probe

On this Windows host, the opt-in production-parameter Argon2id probe used two workers and an eight-entry queue. Two concurrent sign-in verifications took 75.6 ms and 80.8 ms. Two sequential three-verifier history checks took 157.1 ms and 161.1 ms. The test process peak working set was 91,414,528 bytes, with 60,238,056 bytes of peak Go heap allocation. These measurements describe this local probe and do not establish deployment capacity. Run `IDENTITY_CAPACITY_PROBE=1 go test -run TestConcurrentPasswordCapacityProbe -v ./internal/adapters/security` with the appropriate environment syntax. The key-version restore test and existing pool cancellation, timeout, overflow and recovery tests passed. The PostgreSQL test `TestConcurrentSignInAndFullPasswordHistoryShareCapacity` passed with two real unit sign-ins and one credential closure checking two retired verifiers through the same pool. Observed latencies were 162.9 ms, 179.9 ms and 115.0 ms respectively. The successor account retained both sessions. `go test -count=1 ./internal/adapters/security` passed with the opt-in probe enabled. The HTTP `TestUnitSessionAndFailureMapping` passed, and the real PostgreSQL `TestPasswordCapacityOverloadDoesNotCountFailureOrPartiallyChangeUnit` passed: overload maps to 503, adds one overloaded event, counts zero credential failures/reservations, and leaves credential, stay, session and device state unchanged. The settings loader bounds workers, queue size and wait time before allocating the pool; public settings use an explicit allowlist. Deployment sizing still requires measurement in the target environment.

## T100 complete-suite verification

Current backend rerun: `go test -count=1 ./...`, `go test -count=1 -tags=integration ./...` against disposable PostgreSQL 17, and `go vet ./...` passed. The real browser, installed PWA, and actual 003 host remain unavailable.

Fresh T099 local rerun: `IDENTITY_CAPACITY_PROBE=1 go test -count=1 -run TestConcurrentPasswordCapacityProbe -v ./internal/adapters/security` passed with two workers and an eight-entry queue. Sign-in verification took 25.1 ms and 41.0 ms, full password history took 82.4 ms and 87.2 ms, peak heap allocation was 80,161,096 bytes, and peak Go system memory was 94,669,048 bytes. These local measurements do not establish target-host capacity.

The complete backend unit suite passed with `go test -count=1 ./...`. The complete PostgreSQL 17 integration suite passed with `go test -count=1 -tags=integration ./...` against the disposable local database. The server composition integration test requires the environment sentinel `TEST_DATABASE_SCHEMA=identity_test`; it creates its own randomized `identity_host_*_test` schema. `go vet ./...` passed. The latest frontend run passed `npm run typecheck`, 43 unit tests and 41 E2E tests. These Playwright runs used intercepted API fixtures where noted below; they do not establish a live 003 browser walkthrough.

The real browser and installed-PWA walkthroughs, physical authenticator, target-host capacity measurement, and actual 003 owner handover were not available in this local run. The T101 follow-up below supersedes earlier notes claiming PostgreSQL 17 was unavailable: the local disposable PostgreSQL 17 container was found and the complete tagged suite passed. No fixture result is counted as real-host evidence. T100 remains open for real-client environments; the phase remains open under T097–T099.

Latest complete local rerun: `go test -count=1 ./...`, `go vet ./...`, `npm run typecheck`, 43 unit tests and 41 E2E tests passed. The complete tagged PostgreSQL 17 suite also passed. Real browser/installed-app checks remain open. T100 stays partial.

After adding the frontend public catalog consumer, `npm run typecheck` passed, `npm run test:unit` passed 43 tests, and `npm run test:e2e` passed 41 tests. The complete PostgreSQL 17 suite also passed in the T101 follow-up; real-client checks remain open.

## T097-T098 composed PostgreSQL route verification

`go test -count=1 -tags=integration ./cmd/server -run TestProductionIdentityCompositionWithPostgres` passed against a randomized disposable PostgreSQL 17 schema. The test seeds a synthetic owner and a real PostgreSQL administrator session, then sends requests through `newProductionHandler`: anonymous portfolio and media requests return 401; property registration returns `PROP001`; units 04, 101 and 102 retain their generated usernames; unit rename preserves its account; a password can be assigned while vacant and later start a stay; one closure leaves 101 vacant, a replay returns 409, and subsequent access/history reads show one committed closed stay while 102 remains occupied. The same composed host accepts an owner-only water preview and private media upload/read. Listing preview and publication use the actual PostgreSQL catalog adapter; the public read keeps the same ID and revision while live rental status changes from `vacant` to `rented`, hides the private unit edit and occupant, and returns 503 without a preview token for a registered property row with unknown occupancy.

This is real Go HTTP composition and PostgreSQL evidence, not a live browser/PWA walkthrough. The 003 contract also specifies `POST /locations/reverse`; no such route or geocoding adapter is wired in `backend/cmd/server/composition.go`. The test does not simulate a dropped network response at the frontend, and it does not prove that a geocoding-provider outage leaves catalog reads working. T097-T098 therefore remain open for the missing map route/authorized provider setup and the real browser/installed-app checks.

The owner device, sign-in-event and current-password reveal handlers are now constructed by `newIdentityRuntime` and registered as specific mux routes ahead of the unit fallback. Existing HTTP handler tests plus `TestProductionServerMountsDeviceAndDisclosureHandlers` and `go test -count=1 ./...` pass. The complete tagged PostgreSQL 17 suite ran the production composition assertions for device/event reads, bulk sign-out, reveal output and anonymous denial. This closes the route-registration and local database verification portions of T084/T092 while live browser evidence remains pending.

## T101 scenario reconciliation

The 46 numbered scenarios are reconciled below. "Partial" means the listed test proves part of the rule but not the full browser and installed-PWA walkthrough required by this guide. "Fixture only" means the browser request was intercepted; it is not evidence for the real 003 host. No scenario below is a complete end-to-end acceptance pass.

| Story | Scenarios | Status and observed evidence | Remaining evidence |
| --- | --- | --- | --- |
| 1 - Access and recovery | 1-3, 9 | Partial: `frontend/tests/e2e/access.spec.ts`; public catalog HTTP/PG coverage exists. | Real browser and installed app, live catalog fields, and real owner/unit authentication. |
| 1 - Access and recovery | 4-5 | Partial: access fixtures and HTTP role/error tests. | Direct requests with each real client cookie and CSRF context; verify persisted absence of effects. |
| 1 - Access and recovery | 6 | Partial: PostgreSQL session lifetime coverage and simulated renewal in `access.spec.ts`. | Real browser/PWA cookie and storage limits. |
| 1 - Access and recovery | 7-8 | Partial: factor, session and intercepted access tests. | Full real-client TOTP, recovery and private-content deadline sequence. |
| 1 - Access and recovery | 10-11 | Partial: Turnstile error handling and fixture retries are covered. | Real provider outage/recovery and browser plus installed-app behavior. |
| 1 - Access and recovery | 12-14 | Partial: `owner-recovery.spec.ts` and PostgreSQL factor integration cover enrollment, single-use and replacement state. | Physical authenticator and complete real-browser/installed-app sequence. |
| 1 - Access and recovery | 15 | Partial: PostgreSQL replacement cancellation/rollback coverage exists. | Full independent browser runs with actual enrollment and persistence. |
| 1 - Access and recovery | 16 | Partial: limit boundary and retry tests exist. | Complete scenario in real browser and installed app with observed state. |
| 2 - Handover and dates | 1-3 | Partial: PostgreSQL closure/revocation and concurrency coverage in `handover_integration_test.go`; `cmd/server/composition_integration_test.go` exercises composed owner routes; `identity-handover.spec.ts` disconnects a client during closure and verifies its first reconnected session check is 401. | Real client isolation, notification delivery and the full installed-app sequence. |
| 2 - Handover and dates | 4, 7 | Partial: rejected commands and rollback state are checked in PostgreSQL and HTTP tests. | Full real-client cancellation and failed-write walkthrough. |
| 2 - Handover and dates | 5-6 | Partial: domain and PostgreSQL tests cover vacant replacement and stay changes; the frontend catalog fixture reloads one public ID/revision from vacant to rented. | Actual published listing, real 003 consumer and live owner flow. |
| 2 - Handover and dates | 8-9 | Partial: registry tests and the composed PostgreSQL host test cover deferral, stable username, rename and first named assignment. | Reopen and assign in the real 003 browser and installed app. |
| 2 - Handover and dates | 10-11 | Partial: domain and PostgreSQL date/history tests pass. | Full owner/browser sequence and combined real history refresh. |
| 2 - Handover and dates | 12 | Partial: password eligibility and HTTP behavior are tested. | Both vacancy origins through real clients and direct calls. |
| 2 - Handover and dates | 13 | Partial: domain boundary tests and PostgreSQL rejection-state tests pass. | Full UI and persisted-state walkthrough. |
| 2 - Handover and dates | 14 | Partial: retired verifier reuse and unchanged-state behavior have focused tests. | Complete two-account real-client sequence and 102 isolation. |
| 2 - Handover and dates | 15 | Partial: composed PostgreSQL host test checks one committed closure, a stale replay, and subsequent access/history reads; `identity-handover.spec.ts` checks failed reads with intercepted responses. | Real dropped-response browser flow and installed-app reconciliation through the 003 consumer. |
| 3 - Isolation | 1-3 | Partial: PostgreSQL ordered history and `occupant-isolation.spec.ts` fixture checks. | Real owner/101/102 client transition and direct private requests. |
| 4 - Devices and history | 1-3 | Partial: PostgreSQL event history and device scope/revocation coverage; production mux and composition checks passed. | Complete owner browser history with a production identity session. |
| 4 - Devices and history | 4-6 | Partial: PostgreSQL revocation/pagination and device fixtures pass; `identity-panel.spec.ts` verifies selected-unit refresh and focus return. | Verify offline phone reconnect, real re-sign-in, and owner/102 preservation with the live host. |
| 4 - Devices and history | 7 | Partial: throttle and event accounting tests exist. | Full dual-unit browser sequence and real client state. |
| 5 - Manual help | 1-3 | Partial: `unit-help.spec.ts` simulates one resend, two browser sign-ins, sign-out, old-password rejection and preservation of the linked phone/session fixture. | Persisted state through the live 003 host, actual WhatsApp handoff and installed-client sequence. |
| 5 - Manual help | 4-5 | Partial: HTTP authorization, encrypted storage and owner-only fixture tests exist. | Real direct requests and complete post-handover retrieval sequence. |

The five cross-boundary checks are also partial: (1) the composed PostgreSQL host exercises registry provisioning, deferred assignment, rename, handover, access/history refresh and rollback tests, but the reverse-geocoding map route and frontend lost-response flow are open; (2) the composed PostgreSQL host verifies preview, publication, stable ID/revision, live status, private draft hiding and unknown-occupancy 503, but provider outage and real-client continuity are not proven together; (3) factor races and replacement rollback are covered, but the complete cross-feature sequence is open; (4) closure/sign-in and move-in races are covered, but real successor replay through a browser remains open; (5) owner-only media and water preview are checked through the composed host, but real suspended clients and installed-PWA cache behavior are unverified. Device/event/reveal routes and PostgreSQL composition assertions passed. T097 and T098 stay open for missing real-host/provider and browser evidence; their status is not promoted by this reconciliation.

Constitution check: I (stable identity and occupancy history) and II (public/private and owner boundaries) are partially evidenced by registry, handover, HTTP and composed PostgreSQL host tests; map lookup and real browser/PWA flows remain open. III (business rules inside Go domain/application layers with adapter boundary checks) is structurally supported by the package layout and passing Go suites, while the full host walkthrough remains open. IV (explainable charges) is unchanged in this identity slice: no charge-calculation files or `specs/001-*` files changed, and this work does not claim new billing behavior. V (examples before implementation) is partially evidenced by the specification and focused tests; RED was not observed for every test added in this continuation. VI (browser and installed PWA access parity) remains partially evidenced because no real installed-app walkthrough ran. No principle is recorded as fully proven by the fixture suites.

The `specs/001-*` baseline is unchanged from the initial publication at `e74903dbc3f39d588cb7aeb5266a7908ef8ce487`. T101 is complete as a reconciliation record only; this does not close T097, T098, T099 or T100, and does not declare the identity-access phase complete.

## T098 frontend public listing fixture follow-up

`frontend/tests/e2e/identity-catalog.spec.ts` passed two fixture-backed tests. The first keeps a synthetic public ID and revision stable while status changes from vacant to rented, confirms no session cookie is sent to the listing endpoint, and checks that the rendered view omits synthetic owner/unit-account/date fields. The second returns 503 for unavailable occupancy and confirms the page shows an alert without claiming the unit is vacant. `frontend/src/api/catalog.test.ts` passed one unit test for optional omitted tags and the explicit `credentials: 'omit'`, `cache: 'no-store'` request options. The complete frontend rerun passed 43 unit tests, 41 E2E tests and typecheck. PostgreSQL 17 integration tests verify the production catalog and unknown-occupancy behavior. Frontend checks still use intercepted API responses; they do not verify the real 003 preview, provider outage independence, or an installed app. T098 and T059 remain partial.

## T101 verification follow-up — PostgreSQL 17

The prior continuation incorrectly reported that PostgreSQL 17 and Docker were unavailable. A local disposable PostgreSQL 17 container was running; its test database was reachable after using the container's configured password only in process memory. No credential was written to this repository. The complete `go test -count=1 -tags=integration ./...` suite passed, including `TestProductionCatalogWithPostgres`, `TestProductionIdentityCompositionWithPostgres`, handover/session races, persisted history ordering, device revocation/audit, disclosure binding, and password-capacity overload. The focused production catalog test passed as well. `go test -count=1 ./...`, `go vet ./...`, frontend typecheck, 43 Vitest tests and 41 Playwright tests passed.

This evidence closes T058, T065, T072, T087 and T089. It also upgrades T055/T098 catalog and persistence evidence, but those remain open for actual 003 caller/host and real-client checks. T059, T070, T071, T074, T077, T079, T081, T097, T098, T099 and T100 remain partial for the specific gaps recorded above. The real browser, installed PWA, physical authenticator, target-host capacity, reverse-geocoding provider path and actual 003 workflows were not exercised.

