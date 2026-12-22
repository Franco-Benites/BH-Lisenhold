import { publicConfig } from '../shared/config/public'

const failures = {
  400: ['invalid_request'],
  401: ['session_required', 'invalid_credentials', 'invalid_factor', 'attempt_expired'],
  403: ['forbidden', 'invalid_csrf', 'verification_failed', 'unit_vacant'],
  404: ['unit_not_found', 'device_not_found'],
  409: ['stale_enrollment', 'stale_credential', 'stale_stay', 'closure_required', 'password_unset'],
  422: ['confirmation_required', 'combined_handover', 'invalid_stay_date', 'password_required',
    'password_unchanged', 'password_reused'],
  429: ['try_later'],
  503: ['verification_unavailable', 'identity_unavailable'],
} as const

type IdentityCode = (typeof failures)[keyof typeof failures][number]
const fieldNames = new Set([
  'email', 'password', 'username', 'turnstile_token', 'attempt_id', 'method', 'code',
  'expected_version', 'new_password', 'occupant_name', 'move_in_date', 'move_out_date',
  'confirm_end', 'expected_stay_id', 'scope', 'stay_id', 'cursor',
])

export class IdentityError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: IdentityCode = 'identity_unavailable',
    public readonly fields: readonly string[] = [],
    public readonly retryAfter?: number,
  ) {
    super(code)
    this.name = 'IdentityError'
  }
}

type Options = { signal?: AbortSignal } & (
  | { method?: 'GET'; body?: never; csrfToken?: never }
  | { method: 'POST' | 'DELETE'; csrfToken: string; body?: unknown }
)

function responseError(response: Response, payload: unknown): IdentityError {
  const { status } = response
  if (status === 429) {
    const delay = response.headers.get('Retry-After')
    const seconds = delay && /^\d+$/.test(delay) ? Number(delay) : NaN
    return new IdentityError(status, 'try_later', [], Number.isSafeInteger(seconds) ? seconds : undefined)
  }
  if (!payload || typeof payload !== 'object' || !('code' in payload)) return new IdentityError(status)
  const code = failures[status as keyof typeof failures]?.find(value => value === payload.code)
  if (!code) return new IdentityError(status)

  const fields = new Set<string>()
  if ((status === 400 || status === 422) && 'fields' in payload && Array.isArray(payload.fields)) {
    for (const name of payload.fields) {
      if (fieldNames.has(name)) fields.add(name)
    }
  }
  return new IdentityError(status, code, [...fields])
}

// Paths are relative to the shared API version. Never replay a failed write.
export async function requestIdentity<T = unknown>(path: string, options: Options = {}): Promise<T | undefined> {
  const { appOrigin } = publicConfig()
  const url = new URL('/api/v1' + path, appOrigin)
  if (!path.startsWith('/') || path.startsWith('//') || /[\\#]/.test(path) ||
      url.origin !== appOrigin || !url.pathname.startsWith('/api/v1/')) {
    throw new Error('Invalid API path')
  }
  const headers: Record<string, string> = { Accept: 'application/json' }
  if (options.method && options.method !== 'GET') {
    if (!options.csrfToken?.trim()) throw new Error('CSRF token required')
    headers['X-CSRF-Token'] = options.csrfToken
  }
  if (options.body !== undefined) headers['Content-Type'] = 'application/json'

  let response: Response
  let payload: unknown
  try {
    response = await fetch(url.href, {
      method: options.method ?? 'GET',
      headers,
      body: JSON.stringify(options.body),
      mode: 'same-origin',
      credentials: 'same-origin',
      cache: 'no-store',
      redirect: 'error',
      signal: options.signal,
    })
    if (response.status === 204) return undefined
    // A proxy can throttle a request without returning the API's JSON envelope.
    if (response.status !== 429) payload = await response.json()
  } catch {
    // Network and JSON parser errors may include sensitive request or response text.
    if (options.signal?.aborted) throw new DOMException('Request aborted', 'AbortError')
    throw new IdentityError(503)
  }
  if (!response.ok) throw responseError(response, payload)
  return payload as T
}
