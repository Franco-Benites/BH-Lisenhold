# Identity and access decisions

**Phase 0** · 2026-12-16 · [Plan](plan.md) · [Requirements](spec.md)

Business rules come from 002. Library choices, numerical tuning defaults and
operational safeguards below are engineering proposals for review. No live
accounts, Cloudflare environment or tenant data were used.

## 1. Keep one transaction boundary with Property Management

**Decision.** Use one Go application with separate domain packages. The 003
registry passes the immutable unit ID, property code and fixed number to 002.
A transaction runner gives both use cases repositories bound to the same
PostgreSQL transaction. The adapter owns [pgx v5](https://pkg.go.dev/github.com/jackc/pgx/v5#Tx).
No driver types cross the application boundary. Only 002 formats the stable
username using the [003 rule](../003-property-management/plan.md#unit-usernames).
Store a unique account per unit and enforce unique usernames. The first
password is a separate step after commit.

**Rationale.** A duplicate username or failed account insertion rolls back
unit creation. Renaming a property or unit never rewrites a username.
Separate services or asynchronous account creation would need a recovery
process for a unit without an account.

**Concurrency.** Use PostgreSQL 17 Read Committed with short transactions.
Serialize changes on the stable account row even when there is no stay to
lock. Recheck the credential version and expected stay after acquiring the
lock. Keep external calls and expensive password hashing outside the lock.
Use a partial unique index for one open stay per unit. Lock in a fixed order
when rows overlap, starting with the acting administrator, then the unit
account, current stay and affected sessions or devices. A losing request
rechecks its original intent. Never apply a stale closure to a successor.

Use a single query snapshot for the published revision and its live occupancy
projection. A failure to determine occupancy produces 503, never a guessed
vacancy. A stored availability flag or a delayed event would give visitors
stale information after confirmation. See the [003 catalog contract](../003-property-management/contracts/catalog.md),
[PostgreSQL isolation](https://www.postgresql.org/docs/17/transaction-iso.html),
[row locks](https://www.postgresql.org/docs/17/explicit-locking.html) and
[partial indexes](https://www.postgresql.org/docs/17/indexes-partial.html).

## 2. Verify both sign-in forms with Turnstile

**Decision.** Use [Turnstile Free](https://developers.cloudflare.com/turnstile/plans/)
in [Managed mode](https://developers.cloudflare.com/turnstile/concepts/widget/)
with [always-visible appearance](https://developers.cloudflare.com/turnstile/get-started/client-side-rendering/widget-configurations/).
Mount the shared widget only on the two sign-in forms. The checkbox appears
when Cloudflare requests interaction. Load its script only for those forms.
Keep the site key public and the secret in server configuration.

Go validates each admitted sign-in through [Siteverify](https://developers.cloudflare.com/turnstile/get-started/server-side-validation/).
Require success, the configured hostname and the expected action for the
selected role. Bind the result to one short-lived sign-in attempt. Reserve
the token digest uniquely for its five-minute lifetime to prevent simultaneous
submissions from authorizing separate attempts. A successful administrator
password check advances that attempt to the second factor with no private
access. Completion consumes the attempt exactly once.

**Failure handling.** Use a total three-second verification budget and at
most one retry for a transient failure using the same idempotency key.
Discard expired, invalid or duplicate tokens and request a fresh check.
If the widget cannot load or verification remains unavailable, offer retry,
create no session or device link and distinguish the outage from a bad
password. Use a temporary-unavailable response for server-side outages.
Apply the configurable [sign-in limits](contracts/authentication.md#sign-in-limits)
before expensive checks. A new challenge, a different method or a new IP
must not reset account failures. Only a submitted credential that fails
verification contributes to its account counter. Keep source capacity
independent so an account penalty alone cannot block neighbors on shared
Wi-Fi. Heavy traffic can still exhaust that address's shared allowance.
Use the same policy for unknown identifiers without exposing their existence.
See [OWASP login throttling guidance](https://cheatsheetseries.owasp.org/cheatsheets/Authentication_Cheat_Sheet.html#login-throttling).
The chosen limits are project defaults.

**Rationale and alternatives.** Client-only verification leaves direct
requests unchecked. A site-wide challenge would put the QR catalog and
existing sessions behind an external dependency. Turnstile is independent
of the administrator's second factor. Keep provider tests deterministic
with a fake port and reserve [Cloudflare test keys](https://developers.cloudflare.com/turnstile/troubleshooting/testing/)
for an isolated integration environment.

## 3. Separate password verification from disclosure

**Decision.** Verify both account types with salted Argon2id using
[Go's Argon2 package](https://pkg.go.dev/golang.org/x/crypto/argon2).
Start at 19 MiB, two iterations and one lane per the
[OWASP password storage guidance](https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html).
Record algorithm and cost with each verifier. Benchmark under concurrent
load, bound expensive work and raise the cost when the deployment permits it.
The administrator has only a verifier.

For each assigned unit credential, atomically store a verifier and an
authenticated encrypted copy of the current password. Use AES-256-GCM with
a fresh random nonce for every encryption and bind the unit ID, purpose
and credential version as associated data. Authorize the administrator
and selected unit immediately before decryption. Return the secret only
for explicit reveal or copy. Clear it from the view when leaving the unit.
Exclude it from lists, history, telemetry, notifications and WhatsApp links.

Keep each retired verifier indefinitely in a separate per-account set.
Discard its encrypted copy on replacement. Check proposed replacements
against all assigned versions, including vacancy passwords, one verifier
at a time outside database locks. Recheck the version before changing
anything. This prevents A → B → A after handover. The cost of a change
grows with that unit's history. Routine sign-in reads only the current
verifier. Never use retired values for authentication or disclosure.

**Rationale and alternatives.** Hashing alone makes the approved manual
resend impossible. Decrypting during routine sign-in would expose plaintext
more often. Keep a recoverable copy only of the current password. Protect
database backups as sensitive data. A compromise of both ciphertext and
the relevant key can expose current unit passwords.

Use distinct versioned keys for unit passwords and authenticator seeds.
Provide them through protected deployment secrets outside the repository
and database, with separately protected recovery copies. Permit old key
versions only during controlled rotation and restore. Fail closed on missing
keys or integrity failures. Never create default credentials after a restore.
See [OWASP cryptographic storage](https://cheatsheetseries.owasp.org/cheatsheets/Cryptographic_Storage_Cheat_Sheet.html)
and [key management](https://cheatsheetseries.owasp.org/cheatsheets/Key_Management_Cheat_Sheet.html).

### Password work capacity

Share a bounded pool across all Argon2id work in a server process, including
new hashes, login checks and reuse checks. Configure a positive worker
limit, a finite queue length and a positive maximum queue wait. Validate
them at startup. Admit work before allocating hashing memory. Stop waiting
on cancellation or timeout and always release capacity when work finishes,
including on error. Never release a running hash's slot prematurely.
Reject overflow or wait expiry with 503 `identity_unavailable` before
credential or stay changes. Do not weaken parameters or skip history
when resources are scarce.

Measure simultaneous hashes, memory, latency and queue saturation on the
target host. Allow for other processes, replicas and the highest stored
verifier cost. Record the tested settings in the validation guide before
deployment. Choose them from measured headroom rather than assuming a
fixed server size.

## 4. Enroll and replace the owner's authenticator

**Decision.** Provision the single owner through a local, one-time setup
ceremony before opening administrative access. Accept the owner's email and
password through protected input. Start enrollment using a short-lived,
single-use setup authorization. Disable initial provisioning once the owner
exists. Never ship a default password or public registration route.

Use a locally generated QR code for the pending authenticator secret.
Encrypt the secret with its own key and bind it to the owner and generation.
Require proof from the pending app before activation. Use six digits and
30-second steps via [pquerna/otp](https://pkg.go.dev/github.com/pquerna/otp/totp)
behind a port with an injected clock. Check the current step and at most
the immediately preceding step. Atomically record the matched step per
generation and reject an equal or earlier step, including reuse of the
enrollment proof. Limit guessing and use [RFC 6238](https://www.rfc-editor.org/rfc/rfc6238.html)
test vectors. The owner chose an authenticator app over passkeys. Codes
remain vulnerable to real-time phishing.

### Recovery and replacement

Use [cryptographically secure randomness](https://pkg.go.dev/crypto/rand)
for ten distinct codes with 128 random bits each. Include a unique set
identifier in each printable code. Accept codes only from the active set.
Show the list once after commit for safe offline storage. Persist only
salted hashes, the generation and consumption state. Keep codes and enrollment
images out of logs, browser persistence and third-party QR services.

| Event | Committed result |
| --- | --- |
| First confirmed enrollment | Activate the verified factor and issue ten codes. |
| Sign in with a backup code | Require Turnstile and the correct owner credentials. Consume one unused code and create the session in the same transaction. Two competing uses yield at most one session. |
| Start a replacement | Require fresh proof of both factors. A just-completed recovery sign-in can supply that proof through a single-use authorization bound to this session and generation. An existing session alone is insufficient. |
| Cancel or fail before commit | Discard the pending setup. The original factor and unused codes still work. A code already spent to sign in stays spent. |
| Confirm a replacement | Verify the new app, lock the owner, recheck the expected generation and consume the pending authorization. Commit the new factor, retire the old one, invalidate the entire old set and issue ten fresh codes together. Reject stale sign-in attempts bound to the previous generation. |
| Lose the response after commit | Read the committed generation before retrying. Never repeat issuance for a duplicate confirmation. If the list was lost, the owner can sign in with the confirmed new app and repeat the protected replacement process. |

**Rationale and alternatives.** Having one active generation prevents a
lost phone or a saved copy of the old list from remaining useful for new
sign-ins. Spending a code during sign-in is separate from confirmation.
Holding it until replacement would allow reuse after cancellation.
If both the app and all codes are lost, no in-app bypass is available.
Administrator password recovery remains outside scope. See
[OWASP on factor replacement](https://cheatsheetseries.owasp.org/cheatsheets/Multifactor_Authentication_Cheat_Sheet.html)
and [NIST SP 800-63B, section 4.2.1.1](https://pages.nist.gov/800-63-4/sp800-63b.html).

## 5. Keep sessions revocable across browser and installed app

**Decision.** Issue an opaque random 256-bit session identifier after
authentication. Store its digest in PostgreSQL. Bind unit sessions to
account, active stay, credential version and device link. Resolve the
principal and verify the current session on each private request. For
sensitive writes recheck authorization inside the transaction. Reject
revoked sessions on their next request, including after a reconnect.

Use host-only `__Host-` cookies with `Secure`, `HttpOnly`, `Path=/` and
`SameSite=Lax` over HTTPS. Check the expected origin and a session-bound
CSRF token on writes, sign-out and sensitive actions. Bind sign-in to a
pre-authentication CSRF token. Destroy that temporary context and issue
a new identifier after success. Keep credentials out of URLs and web
storage. See [OWASP sessions](https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html)
and [CSRF prevention](https://cheatsheetseries.owasp.org/cheatsheets/Cross-Site_Request_Forgery_Prevention_Cheat_Sheet.html).

**Unit lifetime.** Apply no age or inactivity cutoff on the server.
Request a 400-day persistent cookie and renew its lifetime on authenticated
use. Test reopening after 120 inactive days with the original storage
intact. A browser can cap or clear cookies. Loss of local proof requires
a fresh sign-in even if the server record remains active. Never reconstruct
access from a device ID or IP. [Chrome describes the lifetime cap](https://developer.chrome.com/blog/cookie-max-age-expires/).
[Installed apps can have separate cookie stores](https://developer.apple.com/videos/play/wwdc2023/10120/).
Test both environments independently and document their actual behavior.

**Device scope.** A device entry represents a client installation or browser
profile identified by an opaque random handle. Separate profiles can appear
as separate entries. A copied session still points to the same revocable
record. A device handle alone confers no access. Remote sign-out targets
one or all devices of the selected unit, preserving its password and stay.
A password change revokes all unit sessions and unlinks all its devices.
Check session and stay eligibility before future notification delivery.

**Administrator lifetime.** Use server time per session and an exclusive
deadline of last deliberate activity plus 60 minutes. Check expiry before
advancing activity. Only explicit actions such as opening a unit or saving
a change advance the deadline. Polls, retries, refreshes and tab focus do
not. Return the server deadline to the PWA and synchronize tabs of the same
session. Hide private content at expiry and while restoring a suspended
view until the server confirms access. A restored tab cannot extend the
deadline through a background request.

**Rationale and alternatives.** A server lookup adds a database read but
allows immediate targeted revocation. A self-contained long-lived token
would require additional revocation state. An ordinary session cookie
cannot reliably cover restarts. Use network-only private reads, no queued
private writes and `Cache-Control: no-store`. Restrict the service worker
cache to versioned static assets. Revalidate on reconnect and
[page restoration](https://developer.mozilla.org/en-US/docs/Web/API/Window/pageshow_event).
[Background timer delays](https://developer.mozilla.org/en-US/docs/Web/API/Window/setTimeout)
make a client timer insufficient for enforcement.

## 6. Keep audit evidence separate from credentials

**Decision.** Record each unit sign-in attempt with a distinct ID, server
timestamp, outcome, source IP, resolved unit and applicable stay. Allow an
absent stay during vacancy. Never attribute an unknown username to a real
unit. Keep unrelated failed attempts outside unit histories. Trust the
direct peer unless a configured, trusted reverse proxy overwrites the
forwarding chain. Turnstile alone establishes no proxy trust.

Allocate the request's attempt ID before rate checks. On a resolved unit
denial, persist exactly one terminal event keyed by that ID, including
throttling, provider outages and local overload. Keep provider retries
under the same ID. Commit successful events with the session. Retain failures
even when access is denied. Preserve event timestamps on backdated moves.
Restrict viewing to the administrator. Exclude passwords, cookies, OTPs,
recovery codes, seeds and provider tokens from logs and traces.

**Rationale and alternatives.** Grouping attempts by IP would merge devices
on a shared network. Reconstructing history from the current occupant would
misattribute earlier attempts. See [forwarded address trust](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/X-Forwarded-For)
and [OWASP logging guidance](https://cheatsheetseries.owasp.org/cheatsheets/Logging_Cheat_Sheet.html).
