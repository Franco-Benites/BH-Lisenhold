# Unit credentials, stays and devices

**Proposed** · [Session and error conventions](authentication.md) · [Model](../data-model.md) · [Registry boundary](property-management.md)

All administrator paths below are relative to `/api/v1/admin/units/{unit_id}`.
Resolve the authenticated administrator before looking up the unit. A
visitor receives 401 and a signed-in unit receives 403, even when requesting
its own password. Require same-origin CSRF protection on every command.
Use JSON, opaque IDs and `Cache-Control: no-store`.

## Administrator operations

| Request | Body or query | Success |
| --- | --- | --- |
| `GET /access` | None | 200 with `unit_id`, `username`, `has_password`, `credential_version`, `occupancy_status`, nullable `active_stay_id` and `today` in the portfolio calendar. |
| `POST /password` | `expected_version`, `new_password`, optional `occupant_name` and `move_in_date` | 200 with the updated access view for a previously vacant unit. No credential in the response. |
| `POST /stays/{stay_id}/close` | `expected_version`, `new_password`, `confirm_end=true`, optional `move_out_date` | 200 with the updated access view. No active stay. |
| `POST /password/reveal` | `expected_version` | 200 with only `unit_id` and `password` for the current assignment. Use the same protected operation for an explicit copy. |
| `GET /devices` | None | 200 with `devices` containing one entry per currently signed-in link. |
| `POST /devices/{device_id}/sign-out` | `expected_stay_id` | 204. Revoke all sessions for this link on the selected unit and stay. |
| `POST /devices/sign-out` | `expected_stay_id`, `scope=all` | 204. Revoke all sessions for this unit's current stay only. |
| `GET /sign-in-events` | Optional `stay_id` and opaque `cursor` | 200 with `events` and nullable `next_cursor`. Default to all periods of the selected unit, including attempts during vacancy. |

These are 002 operations. [003's unit and history endpoints](../../003-property-management/contracts/admin.md)
remain the only registry and combined portfolio history routes. No password,
secret, session token or device handle appears in registry responses.

## Password step

The read-only `occupancy_status` is `vacant` (“Libre”) or `occupied`
(“Ocupado”). The PWA derives the allowed form variant from this view and
the server rechecks the state, version and stay at confirmation. Require
a nonempty password for assignment. Reject an unchanged replacement
(`password_unchanged`) and any retired password of that unit
(`password_reused`), even after intervening vacancies. Scope the check to the
selected unit. Return no password, matching version or previous occupant details.

| State | Form behavior | Server rules |
| --- | --- | --- |
| Vacant without password | Offer first assignment now or later. Hide reveal, copy and resend. | Version zero. Never create a default password. Only assignment can create the first credential. |
| Vacant with password | Offer replacement. Start with the incoming name blank, even after a previous stay. | A trimmed blank name leaves zero active stays. A nonblank name creates one stay. |
| Occupied | Show “Finalizar alquiler” unselected. Omit incoming occupant and move-in fields. | Accept only the dedicated close command against the current stay with explicit confirmation. Reject a successor even when an incoming field is blank. |

For either vacant state, entering a name proposes `today` for move-in.
Clearing the name clears the date. For closure, selecting the action proposes
`today` for departure. Show the proposed date and resulting state before
submission. Omitted applicable dates default to the current local day.
Send dates as `YYYY-MM-DD`. Reject an orphan move-in date, an impossible
date or a date outside the [inclusive bounds](../data-model.md#credential-and-stay-transitions).
Only the administrator history returns saved dates. Reject a request
carrying fields from a different command.

Confirmation saves the credential and the corresponding occupancy and
access changes in one transaction. Closure leaves a vacancy even if the
next stay will start on the same date. Starting that stay requires reopening
the vacant form and submitting its new version. Cancellation sends no
command. On a lost response disable further changes. Reload authorized
access and the [stay history](property-management.md#private-reads-and-authorization)
for the same unit. Use the committed credential version and stay state to
reconcile the result. If either read fails or the pair is inconsistent,
keep changes disabled and offer to retry the reads. Once resolved, show
the saved state and require a fresh confirmation for any new command.
Never automatically reapply a stale edit.

## Reveal, copy and help

Keep the password masked by default. Fetch it only when the owner chooses
“Show” or “Copy” on the selected unit. Recheck identity, unit and version
immediately before release. Copy writes the returned value to the clipboard
only upon the owner's action. A clipboard failure reports that copying
failed. It never sends a message. Discard the value on hide, navigation,
unit switch, session expiry or a version change. Ignore late responses
belonging to another unit or session.

The unit sign-in help action opens a WhatsApp conversation using the
configured owner contact. Never append credentials, tokens or account
records. The owner verifies the current occupant outside the application
before manually sending the current password. A previous help request
grants no entitlement after handover. Viewing, copying or resending never
changes a password, a stay, the listing, device links or existing sessions.

## Devices and audit

- Each device entry contains `device_id` (the opaque link ID), `label`
  and `linked_at`. Resolve the ID within the current account and stay.
  Distinguish entries even when their labels or source IPs match. A label
  identifies a client context, never a particular individual.
- Remote sign-out preserves credentials, links and occupancy. Remove
  affected devices from the signed-in list immediately. Reconnecting with a revoked
  session returns 401 on the first private request. Signing in again with
  the same credentials during the stay is permitted. Password replacement
  also unlinks every device for that unit from future notifications.
- Return event fields `event_id`, nullable `stay_id`, `occurred_at`,
  `source_ip` and `outcome`. Distinguish successful sign-in, invalid
  credentials, vacancy, rejected verification, unavailable verification,
  local service overload and throttling. Include exactly one event for
  each resolved unit submission, even a 429 before provider verification.
  Sort by descending instant, then ID. A cursor is scoped
  to the same authorized unit and filter. Historical events retain the
  recorded stay. The IP describes a connection, never proof of identity.

## Unit and visitor views

`GET /api/v1/unit/me` uses the unit principal from the session. On success
return 200 with the stable `username` and an optional `greeting` for the
current stay only. Do not accept a target unit or historical stay from the
client. Sign-out uses [the shared endpoint](authentication.md#sign-in).
Return no financial records, prior names, payments, history, credentials
or management controls. A direct request must pass the same authorization
as navigation. Visitor access stays on the [public 003 routes](../../003-property-management/contracts/catalog.md).

## Additional failures

Use the [common error envelope](authentication.md#failure-responses).
No rejected credential, stay or device command changes domain state.

| Status | Codes and handling |
| --- | --- |
| 400 | `invalid_request` for malformed data or an unknown field. |
| 404 | `unit_not_found` or `device_not_found` after authorization and scope checks. |
| 409 | `stale_credential`, `stale_stay`, `closure_required` or `password_unset`. Refresh the selected unit without returning a secret. |
| 422 | `confirmation_required`, `combined_handover`, `invalid_stay_date`, `password_required`, `password_unchanged` or `password_reused`. Report field names only. |
| 503 | `identity_unavailable` for unavailable storage, missing key, decryption failure, a full password queue or a queue timeout. Never fall back to a previous credential. |
