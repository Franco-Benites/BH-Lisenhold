import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { publicConfig } from '../shared/config/public'
import { requestIdentity } from './identity'

const origin = 'https://leases.example.invalid'
const send = vi.fn<typeof fetch>()

describe('identity transport', () => {
  beforeEach(() => {
    vi.stubEnv('VITE_APP_ORIGIN', origin)
    vi.stubEnv('VITE_TURNSTILE_SITE_KEY', 'public-site-key')
    vi.stubGlobal('location', new URL(origin))
    vi.stubGlobal('fetch', send.mockReset())
  })
  afterEach(() => {
    vi.unstubAllGlobals()
    vi.unstubAllEnvs()
  })

  it('uses the two public settings and normalizes the HTTPS default port', () => {
    vi.stubEnv('VITE_APP_ORIGIN', 'https://LEASES.example.invalid:443')
    vi.stubEnv('TURNSTILE_SECRET', 'private-value')
    expect(publicConfig()).toEqual({ appOrigin: origin, turnstileSiteKey: 'public-site-key' })
  })

  it.each(['', 'http://leases.example.invalid', origin + ':8443', origin + '/private', 'https://other.invalid'])(
    'rejects an unsafe or mismatched origin %s before sending', async value => {
      vi.stubEnv('VITE_APP_ORIGIN', value)
      await expect(requestIdentity('/auth/context')).rejects.toThrow()
      expect(send).not.toHaveBeenCalled()
    },
  )

  it.each(['//other.invalid', '/%2e%2e/private', '/auth\\session', '/auth#fragment'])(
    'keeps paths under the configured API base (%s)', async path => {
      await expect(requestIdentity(path)).rejects.toThrow()
      expect(send).not.toHaveBeenCalled()
    },
  )

  it('sends same-origin JSON writes with CSRF and handles an empty 204', async () => {
    send.mockResolvedValue(new Response(null, { status: 204 }))
    const result = await requestIdentity('/auth/sign-out', { method: 'POST', csrfToken: 'proof', body: {} })
    expect(result).toBeUndefined()
    expect(send).toHaveBeenCalledWith(origin + '/api/v1/auth/sign-out', expect.objectContaining({
      method: 'POST', credentials: 'same-origin', cache: 'no-store', redirect: 'error', body: '{}',
      headers: expect.objectContaining({ 'X-CSRF-Token': 'proof', 'Content-Type': 'application/json' }),
    }))
  })

  it.each(['', '  '])('requires a nonempty CSRF token for writes (%s)', async csrfToken => {
    await expect(requestIdentity('/auth/sign-out', { method: 'POST', csrfToken })).rejects.toThrow()
    expect(send).not.toHaveBeenCalled()
  })

  it('rejects writes from untyped callers without proof', async () => {
    // @ts-expect-error The contract must reject a missing token at compile time as well.
    await expect(requestIdentity('/auth/sign-out', { method: 'POST' })).rejects.toThrow()
    expect(send).not.toHaveBeenCalled()
  })

  it('reads uncached JSON without sending a write token or changing opaque IDs', async () => {
    const payload = { unit_id: '0007' }
    send.mockResolvedValue(Response.json(payload))
    expect(await requestIdentity('/admin/units/0007/access')).toEqual(payload)
    expect(send).toHaveBeenCalledWith(origin + '/api/v1/admin/units/0007/access', expect.objectContaining({
      method: 'GET', cache: 'no-store', credentials: 'same-origin', headers: { Accept: 'application/json' },
    }))
  })

  it('preserves retry seconds without replaying the request or disclosing provider details', async () => {
    send.mockResolvedValue(Response.json({ code: 'try_later', secret: 'private-value', fields: ['password'] },
      { status: 429, headers: { 'Retry-After': '12' } }))
    const failure = await requestIdentity('/auth/session').catch(error => error)
    expect(failure).toMatchObject({ status: 429, code: 'try_later', retryAfter: 12, fields: [] })
    expect(JSON.stringify(failure)).not.toContain('private-value')
    expect(send).toHaveBeenCalledTimes(1)
  })

  it.each([
    { body: null, delay: '12', expected: 12 },
    { body: '<html>private-value</html>', delay: '0', expected: 0 },
    { body: 'private-value', delay: '1.5', expected: undefined },
    { body: null, delay: '9007199254740992', expected: undefined },
    { body: null, delay: null, expected: undefined },
  ])('preserves a proxy 429 without JSON (Retry-After: $delay)', async ({ body, delay, expected }) => {
    const headers = new Headers()
    if (delay !== null) headers.set('Retry-After', delay)
    send.mockResolvedValue(new Response(body, { status: 429, headers }))

    const failure = await requestIdentity('/auth/unit/sign-in', {
      method: 'POST', csrfToken: 'proof', body: {},
    }).catch(error => error)
    expect(failure).toMatchObject({
      status: 429, code: 'try_later', message: 'try_later', retryAfter: expected, fields: [],
    })
    expect(JSON.stringify(failure)).not.toContain('private-value')
    expect(send).toHaveBeenCalledTimes(1)
  })

  it('only exposes approved fields on a recognized validation failure', async () => {
    send.mockResolvedValue(Response.json({
      code: 'invalid_stay_date', fields: ['move_out_date', 'private-value', 'move_out_date'],
    }, { status: 422 }))
    await expect(requestIdentity('/admin/units/0007/access')).rejects.toMatchObject({
      status: 422, code: 'invalid_stay_date', fields: ['move_out_date'],
    })
  })

  it('does not report vacancy for a malformed or mismatched response', async () => {
    send.mockResolvedValueOnce(Response.json({ code: 'unit_vacant' }, { status: 503 }))
      .mockResolvedValueOnce(new Response('private-value', { status: 200 }))
      .mockRejectedValueOnce(new Error('private-value'))
    for (let i = 0; i < 3; i++) {
      await expect(requestIdentity('/auth/session')).rejects.toMatchObject({
        code: 'identity_unavailable', message: 'identity_unavailable', fields: [],
      })
    }
  })
})
