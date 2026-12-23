# Authentication and session contract

**Proposed** · [Model](../data-model.md) · [Unit operations](unit-access.md) · [003 integration](property-management.md)

All routes in this document are relative to `/api/v1`. Use HTTPS, same-origin
JSON requests, snake_case fields and opaque IDs. Dates with a time use
RFC 3339. A successful response contains only the listed fields. Disable
caching on authentication, setup and private responses with
`Cache-Control: no-store`. Redact request bodies and secret headers in logs.

## Request protection

- Issue an opaque 256-bit random session token in a host-only
  `__Host-session` cookie with `Secure`, `HttpOnly`, `SameSite=Lax` and
  `Path=/`. Persist only its digest. Never accept a client-supplied role,
  account ID, stay ID or device identifier as authorization.
- Use `GET /auth/context` before signing in. Return 200 with a
  `csrf_token` bound to an expiring pre-authentication cookie. An existing
  authenticated client obtains its current token through `GET /auth/session`.
  Neither read counts as administrator activity.
- On every write, including login, factor submission and sign-out, require
  the expected origin and `X-CSRF-Token` bound to the appropriate context.
  For private writes, check the session and role before reporting a CSRF
  failure. Reject missing or incorrect proof with 403 `invalid_csrf`. Exchange a
  successful pre-authentication context for a new session and CSRF binding.
  Never promote an anonymous identifier into an authenticated session.
- For a private request verify session, role and scope before record lookup.
  Use 401 `session_required` for missing, expired or revoked access and
  403 `forbidden` for an authenticated wrong role. Do not disclose whether
  another unit or a selected private record exists to an unauthorized caller.

## Sign-in

The PWA uses one sign-in form with role-specific fields. Both variants show
the managed Turnstile widget. A direct submission goes through exactly the
same checks. Actor selection comes from the route. No public listing, private
navigation or already verified second step prompts for another widget.

| Request | Body | Result |
| --- | --- | --- |
| `POST /auth/admin/sign-in` | `email`, `password`, `turnstile_token` | 202 with `attempt_id`, `expires_at` and `next=second_factor`. No authenticated cookie or portfolio access. |
| `POST /auth/admin/factor` | `attempt_id`, `method` (`totp` or `recovery`), `code` | 200 with the owner session view. Consume the attempt and accepted proof once. |
| `POST /auth/unit/sign-in` | `username`, `password`, `turnstile_token` | 200 with the unit session view only for the current credential and active stay. Create or reuse a device link for this client. No second factor. |
| `GET /auth/session` | None | 200 with the current session view. Recheck authorization without extending administrator activity. |
| `POST /auth/sign-out` | Empty object | 204. Revoke only this session and clear its cookie. Previously issued copies of that token cease to authorize requests. |

**Session views.** Both return `role` and `csrf_token`. The administrator
also receives `idle_expires_at` and `server_time`. A unit receives its
`username` and optional current `greeting`. An expired session returns
no private view. No bearer token appears in a response body.

**Device identification.** On successful unit sign-in, use a separate
random client handle in a protected host-only cookie. Issue one if absent.
Resolve its digest only within the authenticated account and current stay.
Never derive it from an IP address or trust it as a session. A recognized
handle can reuse an eligible link after sign-out. An unlinked device
requires a new link after successful authentication.

### Verification sequence

1. Check origin, CSRF and request shape. Allocate a short-lived attempt ID
   bound to this pre-authentication context and resolve the account before
   applying the [sign-in limits](#sign-in-limits). Record an early rejection
   against that ID for a resolved unit. Keep client handles independent of IP.
2. Verify the Turnstile token server-side for the configured hostname and
   action (`admin_sign_in` or `unit_sign_in`). Reserve the digest against
   replay for five minutes across both forms. Apply the [verification budget](../research.md#2-verify-both-sign-in-forms-with-turnstile).
   An internal retry uses the same provider idempotency key. A user retry
   requires a fresh widget token.
3. Verify the password against the current credential only. Unknown users,
   missing unit credentials and wrong or superseded passwords share 401
   `invalid_credentials`. Matching unit credentials without an active stay
   return 403 `unit_vacant`.
   Only this result displays “Ves al inquilino? No? ok, chau”. No denied
   attempt starts a session or creates a device link.
4. Bind an administrator challenge to the owner, credential proof, active
   generation and original context. Check the source and shared factor
   allowance on factor submission, before checking or consuming a
   code. The challenge expires five minutes after initial verification.
   Reject wrong, missing, expired or previously
   accepted codes. A rejected challenge ends the attempt. A new attempt
   starts at the form. Neither a valid password alone nor Turnstile alone
   grants administrative access.
5. Commit the [session and proof transitions](../data-model.md#owner-authentication-and-recovery)
   before returning success. For a unit, commit its event and device link
   together with the session. Record a failed outcome for a resolved
   unit on denial, including 429 and 503. An internal retry never produces
   a second event. Do not count service failures as bad credentials.

### Sign-in limits

Use server time and configurable defaults. Apply the source limit once
per validly formed sign-in or factor submission, across both roles.
Internal provider retries, session checks and catalog requests are outside
this allowance.

| Scope | Default rolling window | Effect |
| --- | --- | --- |
| Password per account | 5 failed checks in 15 minutes | Pause password checks for that account for 15 minutes from failure five. |
| Owner second factor | 5 failed checks in 15 minutes across TOTP and recovery combined | Pause both methods for 15 minutes from failure five, across fresh challenges. |
| Trusted client IP | 60 admitted submissions in 60 seconds | Reject request 61 until the oldest counted request leaves the window. |

The fifth wrong proof returns its normal denial. Further submissions to
that stage return 429 until the deadline. Count only failed proof checks
against the account. A successful password cannot clear factor failures.
Neither restarting sign-in nor changing IP clears the account window.
Apply equivalent limits to unknown identifiers. Vacancy, Turnstile
rejection, service outages and throttling never add a credential failure.

A 429 consumes no code or new allowance and cannot extend a penalty.
Return `Retry-After` in seconds rounded up to the latest applicable release
time. Admit a fresh request at that instant if all limits allow it. Keep
existing sessions usable. After a denied factor attempt, restart sign-in
with fresh proof. Never reveal account existence in a limit response.

### Failure responses

Use the envelope `{"code":"invalid_credentials"}`. An optional `fields`
array names invalid input fields. Messages come from the PWA. Never echo
submitted values, provider payloads, codes or exception text.

| Status and code | Client behavior |
| --- | --- |
| 400 `invalid_request` | Correct malformed input or unexpected fields. |
| 401 `invalid_credentials`, `invalid_factor` or `attempt_expired` | Clear submitted secrets and start a fresh sign-in. No privileged content. |
| 403 `verification_failed` | Missing, failed, mismatched or replayed widget proof. Reset the widget. |
| 403 `unit_vacant` | Use the exact message above, only after password verification. |
| 409 `stale_enrollment` | Reload setup status. Never repeat a committed activation automatically. |
| 429 `try_later` | Honor `Retry-After` and keep independent sessions usable. |
| 503 `verification_unavailable` | Explain the temporary interruption and offer retry. Block new sign-ins without affecting existing access. |
| 503 `identity_unavailable` | Includes a full Argon2id queue or expired queue wait. Withhold private data and credentials. Reconcile any uncertain commit before resubmitting. |

If the widget fails to load before submission, show the same temporary
interruption and retry control locally. No sign-in request is required to
render that state.

## Owner enrollment and replacement

Initial setup runs only in a locally authorized installation context. The
local provisioning step collects email and password through protected input
and issues a single-use, expiring setup authorization for the first owner.
It passes that proof into a protected setup context outside URLs and logs.
The PWA sends the setup cookie and its CSRF binding. The server rejects
initial setup once the singleton exists. There is no public registration
or administrator password recovery endpoint.

The initial creation request carries the local authorization in the
`Authorization: Setup <authorization>` header alongside the pre-authentication
cookie and `X-CSRF-Token`. Redact this header from proxy and application logs.
The server exchanges it for a protected `__Host-setup` cookie bound to the
pre-authentication context. Confirmation uses that cookie and the same binding.

| Request | Input and authorization | Result |
| --- | --- | --- |
| `POST /auth/setup/enrollments` | Local setup authorization, empty object | 201 with the pending enrollment view. Grants no session. |
| `POST /auth/setup/enrollments/{id}/confirm` | Same setup context and `code` from the pending app | 201. Activate the owner and return the issuance view. Require normal two-factor sign-in to enter the panel. |
| `POST /admin/authenticator/enrollments` | Valid owner session and fresh replacement proof, empty object | 201 with the pending enrollment view. The original factor remains active. |
| `POST /admin/authenticator/enrollments/{id}/confirm` | Same owner session, bound enrollment and `code` from the pending app | 200 with the issuance view after atomic replacement. |
| `DELETE /admin/authenticator/enrollments/{id}` | Same owner session and bound enrollment | 204. Discard pending setup. Preserve the active authenticator and remaining codes. |
| `GET /admin/authenticator` | Valid owner session | 200 with `generation` and `remaining_codes` only. Never redisplay secrets. |

**Fresh proof.** Successful owner sign-in issues a single-use, five-minute
replacement authorization in a separate protected cookie, bound to this
session and generation. Starting replacement consumes that authorization
and binds its proof to the pending enrollment. A stale session alone cannot
start replacement. A recent recovery sign-in supplies the proof without
spending another code. Require another full sign-in if proof has expired.

**Pending enrollment view.** Return `enrollment_id`, `expires_at` and a
locally rendered setup QR image only on creation. Use a five-minute window
to prove possession of the pending seed. Restrict it to its creating context.
An invalid confirmation grants no change. Cancelled or expired enrollments
discard the seed. A stale or already committed confirmation returns 409.

**Issuance view.** Return `generation` and exactly ten distinct
`recovery_codes` once. Explain safe offline storage and clear the list on
dismissal. Never include it in the subsequent session view. Each successful
recovery sign-in spends one code independently of later setup. On uncertain
delivery, inspect the committed generation. If confirmation succeeded
but the list was lost, use the new authenticator for a fresh protected
replacement. Never replay the old confirmation or reactivate the old set.

## Activity and PWA lifecycle

`POST /admin/session/activity` accepts an empty object from an authenticated
owner after a deliberate action that did not already register activity.
It returns 200 with `server_time` and `idle_expires_at`. Count successful
user commands once. For example, opening a unit deliberately signals activity
while refreshing its data in the background does not. No client-selected
timestamps, timer heartbeats, automatic retries or focus events may extend
the session. Check the existing deadline before advancing it.

The PWA uses the server deadline to clear private content at expiry, shares
deadline updates across tabs for the same session, conceals sensitive views
on suspension and revalidates before restoring them. An expired session
requires both factors. No private response, QR seed, password or backup
code enters persistent frontend state, service worker caches or offline queues.

Request a persistent unit cookie with a 400-day lifetime renewed on valid
use. The server imposes no tenant age or idle cutoff. Validate reinstated
sessions on reconnect, restart and page restoration. A lost cookie requires
new authentication without server-side revocation. With storage intact,
renew on day 399 and verify access on day 401. Test the two clients
separately as described in the [session decisions](../research.md#5-keep-sessions-revocable-across-browser-and-installed-app).
