# Identity and access data model

**Proposed design** · [Plan](plan.md) · [Requirements](spec.md) · [Decisions](research.md)

The registry owns a rentable unit. Identity owns its account and the successive
stays that authorize access. A password can exist during a vacancy. Only an
open stay makes a unit occupied.

## Ownership and keys

| Parent | Related records | Invariant |
| --- | --- | --- |
| Installation | One administrator after setup | Only a verified enrollment can activate the owner. |
| [003 unit](../003-property-management/data-model.md) | One unit account, zero or one current credential, many stays | Unit and account commit together. A missing credential is a valid initial state. |
| Unit account | Zero or one open stay | A name belongs to a stay. The same account and username survive every handover. |
| Stay | Device links, sessions and dated events | Use the same unit and stay on all three. An ended stay never opens again. |
| Administrator | One active factor generation and at most one pending replacement | Only the active generation can authorize sign-in. |
| Active generation | Ten recovery code records at issuance | Spending a code changes its state. A replacement retires the entire set. |

Use opaque identifiers across ports. Store event instants as PostgreSQL
`timestamptz` and occupancy dates as `date` in the portfolio calendar
(`America/Lima`). Derive today on the server at confirmation. Use an injected
clock in Go. Keep the domain independent of database, HTTP and browser types.

## Accounts and credentials

| Record | Fields | Constraints |
| --- | --- | --- |
| Administrator | `admin_id`, singleton key, `email`, password verifier, `active_generation`, `activated_at` | One owner. No decryptable administrator password. No ordinary registration or password reset operation. |
| Unit account | `account_id`, `unit_id`, `username`, `credential_version`, `created_at` | Unique foreign key to the registry unit. Unique, immutable username. Version zero means no assigned credential. |
| Unit credential | `account_id`, `version`, password verifier, encrypted password, `assigned_at` | At most one row per account. Version equals the account's positive credential version. Replace the entire row value on change. |
| Retired unit verifier | `account_id`, `version`, password verifier | Unique per account and retired version. Keep indefinitely for reuse checks only. Never store a recoverable password here. |
| Stay | `stay_id`, `account_id`, `start_version`, `occupant_name`, `move_in_date`, optional `move_out_date`, `started_at`, optional `closed_at` | Unique start version per account. Trimmed nonempty name. The two closure fields are either both present or both absent. Departure cannot precede arrival. |

Use the [registration boundary](contracts/property-management.md#registration)
for username generation. No credential, placeholder password, occupant name
or open stay is generated during registration. Enforce one open stay with
a unique partial index on account where `closed_at` is null. Enforce account
and stay agreement with composite keys. Use stable stay IDs for record
references even when consecutive stays start on the same calendar date.

A verifier contains the Argon2id parameters, salt and digest. An encrypted
value contains a key version, fresh nonce, ciphertext and authentication tag.
Bind it to its purpose, owner ID and version. Use separate keys for unit
passwords and factor seeds. Keep keys outside PostgreSQL. A read must fail
without releasing a secret when the selected key or integrity check fails.
See [credential storage](research.md#3-separate-password-verification-from-disclosure).

## Credential and stay transitions

Require explicit confirmation for each password change. Reject a stale
credential version or unexpected current stay. Reject the current password
and every earlier password for this unit, including vacancy assignments.
Check only this account's verifiers. First assignment has no history.
Each assignment advances the credential version. On replacement archive
only the outgoing verifier under its old version, discard its ciphertext,
write the new current credential, revoke sessions and unlink devices in
one commit with the stay transition. Failure leaves the previous state and
verifier set intact. Retired rows never enter history views, credential
disclosure or sign-in queries.

| Before | Command | After |
| --- | --- | --- |
| No account | Register unit and provision account | Vacant, credential absent, original username reserved. |
| Vacant, with or without credential | Assign password with absent or blank name | Vacant with a password, no stay created. |
| Vacant, with or without credential | Assign password with a nonblank name | Exactly one new open stay and a current credential. |
| Occupied | Confirm “Finalizar alquiler” for this stay with a new password | Close that stay, preserve the name and dates in history, leave the unit vacant. |
| Occupied | Replace without closure or combine closure and move-in | Reject the request. No credential, access, history or public change. |

For a named arrival, default to today. Accept any valid date through today
for a first stay. Otherwise the most recent confirmed departure is the inclusive
lower bound. An empty name clears the proposed date. For departure, default
to today and accept the current arrival through today inclusive. Only a
separate confirmation can start the next stay, including a same-day arrival.

Store confirmation instants independently of the selected dates. Order stays
by confirmation sequence within the account, using the increasing credential
version at creation as `start_version`. Derive vacancy intervals between periods.
Keep payments, messages and issued breakdowns with their original references.
Never shift event timestamps or backdate access.

## Owner authentication and recovery

| Record | Fields | Constraints |
| --- | --- | --- |
| Enrollment | `enrollment_id`, purpose (initial or replacement), subject, expected generation, pending encrypted seed, proof binding, `created_at`, `expires_at`, nanosecond remainders for creation and expiry, state | Short-lived and exclusive per subject. Pair `created_at` and `expires_at` with bounded `*_subus_ns` remainders (0–999) so exact nanosecond window checks survive PostgreSQL storage without extending the five-minute limit. A pending seed is unusable for sign-in. Expiry or cancellation destroys it. |
| Authenticator | `admin_id`, `generation`, encrypted seed, `last_accepted_step`, `activated_at` | One current seed. Accept the current or immediately preceding 30-second step only if newer than the last accepted step. Count the enrollment proof as used. |
| Recovery code | `admin_id`, `generation`, `set_id`, `slot`, salt, digest, optional `used_at` | Ten distinct slots, numbered 1–10 per set. Exactly one set belongs to the active generation. The printable codes never persist in plaintext. |
| Replacement authorization | Proof digest, `admin_id`, `session_id`, `generation`, `expires_at`, optional `used_at` | Issued only after a fresh two-factor sign-in. Single-use and invalid if its session or generation is no longer current. |

Store incomplete first setup in protected pending state. Enforce the singleton
at activation. The [authentication contract](contracts/authentication.md#owner-enrollment-and-replacement)
defines the only permitted setup and replacement flows.

1. **Sign-in.** Lock and recheck the owner, attempt and generation. Consume
   either the matched time step or one unused code together with session
   creation. Two simultaneous submissions cannot both spend the same proof.
2. **Replacement.** Starting enrollment leaves the current factor intact.
   Verify the pending app's code, recheck generation and authorization, and
   atomically switch seeds, invalidate the previous set, create ten fresh
   digests and consume the enrollment. Return the new list only after commit.
3. **Failure.** A rollback leaves the previous factor and unused codes
   active. A code spent during an earlier successful sign-in stays spent.
   Failure to deliver a committed response cannot reverse the generation.
   Duplicate confirmation never rotates the set again.

## Attempts, sessions and devices

| Record | Fields | Constraints |
| --- | --- | --- |
| Sign-in attempt | `attempt_id`, pre-authentication binding, role, optional subject and generation, expected widget action, optional token digest, `token_reserved_at`, `reserved_until`, optional `verified_at`, state, `created_at`, `expires_at`, nanosecond remainders for creation, verification and expiry | No privileges. Reserve a unique digest across both forms for the provider token lifetime when admitted for verification. Preserve `token_reserved_at` when an expired digest is released so a still-live verified or challenge attempt keeps proof of prior widget admission. Pair each of `created_at`, `verified_at` and `expires_at` with a bounded `*_subus_ns` remainder (0–999, zero for absent verification). Compare the full instants, including during cleanup. Persist `verified_at` once verified and anchor challenge expiry to at most five minutes from `verified_at`. Never store the raw widget token, password or factor code. |
| Session | `session_id`, unique token digest, CSRF binding, role, `admin_id` or `account_id`, `issued_at`, optional `last_action_at`, `revoked_at`, revocation reason | Exactly one principal. Only owner sessions have an idle deadline. Unit sessions additionally require `stay_id`, `credential_version` and `device_link_id`. |
| Device link | `device_link_id`, `account_id`, `stay_id`, client handle digest, display label, `linked_at`, optional `unlinked_at` | At most one active link for a handle in the same stay. A link may have several sessions. A handle or IP alone grants no access. |
| Unit sign-in event | `event_id`, `attempt_id`, `account_id`, nullable `stay_id`, `occurred_at`, `source_ip`, outcome | Append one terminal result per received unit attempt for a resolved account. Use the stay at the decision instant, or none during vacancy. Never merge by IP. |

After request validation allocate a unique attempt ID and resolve the
account before throttling. An initial 429 ends the attempt before provider
verification. A 429 on factor submission ends the existing challenge
without checking or spending the code. An admitted sign-in advances from
pending to verified, then to a unit session or an owner factor challenge.
The challenge has no account privileges. Factor submissions refer to the
same attempt. Success, denial, unavailability and expiry are terminal.
Each new sign-in gets a new ID. Internal provider retries share the ID.
Enforce uniqueness of `attempt_id` on unit events independently of cleanup
of short-lived attempts. Never cascade attempt expiration into audit data.

Persist [limit state](contracts/authentication.md#sign-in-limits) separately
from events. Track admitted request instants by trusted source IP and failed
verification instants plus a fixed `blocked_until` by account and stage.
Share the factor stage across both methods. For an unknown sign-in name use
a bounded, expiring opaque key with equivalent behavior. Serialize admission
and failure accounting for each key across instances. Reserve in-flight
capacity atomically and release it on completion or expiry. Do not hold
locks during external or cryptographic work. Expire old samples and spent
penalties without extending them on denial.

Record denied attempts independently of any rolled-back credential operation.
Commit success with the session and link. Give throttling and local overload
distinct outcomes. Unknown accounts and malformed requests never enter
another unit's history. Store only redacted operational outcomes for them.
Use the direct peer IP unless a
configured trusted proxy supplies the client address. Exclude all secrets
from history, logs, traces and notifications.

### Session validity

- **Administrator.** Start the deadline at sign-in. For each deliberate
  action check the existing deadline first, then advance activity using
  server time. At or after the deadline deny access. Polls and background
  refreshes cannot revive or prolong it. Compute the deadline independently
  for each session.
- **Unit.** Require an unrevoked session, matching current credential,
  open stay and linked device for that account. There is no server-side
  age or inactivity limit. A lost browser cookie requires fresh proof.
- **Sign-out.** Revoke the current session, every session on the selected
  unit device, or all sessions of that unit as requested. Preserve the
  credential, stay and device links. Only list devices with valid sessions.
  For future delivery, require an eligible link and active session.
- **Password change.** Close all sessions and unlink all devices of that
  unit. Check revocation on the first private request after reconnect.
  Never revive a session on a later stay.

## Transaction boundaries

Use [the shared transaction strategy](research.md#1-keep-one-transaction-boundary-with-property-management).
Verify expensive credentials outside locks, then compare their versions
again inside the transaction. Recheck the acting session before private
writes. Serialize competing commands on the stable account, then the stay
and affected access rows. Recheck account, stay and version under the lock.

If sign-in wins a race with closure, the subsequent closure revokes the new
session. If closure wins, the old sign-in cannot create a link. If two
move-ins compete, at most one commits. A retry never silently targets a
different stay. The [003 projection](contracts/property-management.md#occupancy-and-publication)
reads only committed occupancy. A failed mutation leaves its previous value
intact.
