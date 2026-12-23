import { expect, test, type Browser } from '@playwright/test'
import type { Request } from '@playwright/test'
import { buildIdentityApp, identityOrigin, openIdentityApp, type ApiReply, type ApiResponder } from './identity-app'
import { launchBrowser } from './browser'

const quickExpect = expect.configure({ timeout: 1200 })
const startTime = new Date()
const unitExpiryDays = 400

type RecordedCall = {
  method: string
  path: string
  fieldNames: string[]
  hasWidgetProof: boolean
  hasFactorCode: boolean
}

function cookie(name: string, value: string, expiresAt: Date, maxAgeSeconds: number) {
  return `${name}=${value}; Path=/; Max-Age=${maxAgeSeconds}; Expires=${expiresAt.toUTCString()}; Secure; HttpOnly; SameSite=Lax`
}

function fields(request: Request): Record<string, unknown> {
  const data = request.postData()
  if (!data) return {}
  try {
    return JSON.parse(data) as Record<string, unknown>
  } catch {
    return {}
  }
}

function hasSessionCookie(request: Request, value: string) {
  return (request.headers()['cookie'] ?? '').split(';').some(item => item.trim() === `__Host-session=${value}`)
}

function createIdentityAPI() {
  let now = new Date(startTime)
  let ownerChallenge = false
  let ownerActive = false
  let ownerIdleUntil = new Date(now.getTime() + 60 * 60 * 1000)
  let unitActive = false
  let unitOutageNext = false
  let factorRetryAfter = 0
  const calls: RecordedCall[] = []

  const respond: ApiResponder = async request => {
    const url = new URL(request.url())
    const input = fields(request)
    calls.push({
      method: request.method(),
      path: url.pathname,
      fieldNames: Object.keys(input).sort(),
      hasWidgetProof: typeof input.turnstile_token === 'string' && input.turnstile_token.length > 0,
      hasFactorCode: typeof input.code === 'string' && input.code.length > 0,
    })

    const reply = (status: number, body?: unknown, headers?: Record<string, string>): ApiReply => ({ status, body, headers })
    if (request.method() === 'GET' && url.pathname === '/api/v1/auth/context') {
      return reply(200, { csrf_token: 'synthetic-csrf' })
    }
    if (request.method() === 'GET' && url.pathname === '/api/v1/auth/session') {
      if (hasSessionCookie(request, 'owner-session') && ownerActive && now < ownerIdleUntil) {
        return reply(200, { role: 'admin', csrf_token: 'synthetic-csrf', idle_expires_at: ownerIdleUntil.toISOString(), server_time: now.toISOString() })
      }
      if (hasSessionCookie(request, 'unit-session') && unitActive) {
        return reply(200, { role: 'unit', username: 'PROP001-DEP101', greeting: 'Alex' })
      }
      return reply(401, { code: 'session_required' })
    }
    if (request.method() === 'POST' && url.pathname === '/api/v1/auth/admin/sign-in') {
      if (input.email !== 'owner@example.invalid' || input.password !== 'synthetic-owner-password' || !input.turnstile_token) {
        return reply(401, { code: 'invalid_credentials' })
      }
      ownerChallenge = true
      return reply(202, { attempt_id: 'synthetic-attempt', expires_at: new Date(now.getTime() + 5 * 60 * 1000).toISOString(), next: 'second_factor' })
    }
    if (request.method() === 'POST' && url.pathname === '/api/v1/auth/admin/factor') {
      if (factorRetryAfter > 0) return reply(429, { code: 'rate_limited' }, { 'Retry-After': String(factorRetryAfter) })
      if (!ownerChallenge || input.code !== '123456') return reply(401, { code: 'invalid_factor' })
      ownerActive = true
      ownerIdleUntil = new Date(now.getTime() + 60 * 60 * 1000)
      return reply(200, { role: 'admin', csrf_token: 'synthetic-csrf', idle_expires_at: ownerIdleUntil.toISOString(), server_time: now.toISOString() }, {
        'Set-Cookie': cookie('__Host-session', 'owner-session', ownerIdleUntil, 60 * 60),
      })
    }
    if (request.method() === 'POST' && url.pathname === '/api/v1/auth/unit/sign-in') {
      if (unitOutageNext) {
        unitOutageNext = false
        return reply(503, { code: 'identity_unavailable' })
      }
      if (!input.turnstile_token) return reply(403, { code: 'verification_failed' })
      if (input.username !== 'PROP001-DEP101' || input.password !== 'synthetic-unit-password') {
        return reply(401, { code: 'invalid_credentials' })
      }
      unitActive = true
      return reply(200, { role: 'unit', csrf_token: 'synthetic-csrf', username: 'PROP001-DEP101', greeting: 'Alex' }, {
        'Set-Cookie': cookie('__Host-session', 'unit-session', new Date(now.getTime() + unitExpiryDays * 24 * 60 * 60 * 1000), unitExpiryDays * 24 * 60 * 60),
      })
    }
    if (request.method() === 'GET' && url.pathname === '/api/v1/unit/me') {
      if (!hasSessionCookie(request, 'unit-session') || !unitActive) return reply(401, { code: 'session_required' })
      return reply(200, { username: 'PROP001-DEP101', greeting: 'Alex' }, {
        'Set-Cookie': cookie('__Host-session', 'unit-session', new Date(now.getTime() + unitExpiryDays * 24 * 60 * 60 * 1000), unitExpiryDays * 24 * 60 * 60),
      })
    }
    if (request.method() === 'POST' && url.pathname === '/api/v1/admin/session/activity') {
      if (!hasSessionCookie(request, 'owner-session') || !ownerActive || now >= ownerIdleUntil) {
        return reply(401, { code: 'session_required' })
      }
      ownerIdleUntil = new Date(now.getTime() + 60 * 60 * 1000)
      return reply(200, { idle_expires_at: ownerIdleUntil.toISOString(), server_time: now.toISOString() })
    }
    if (request.method() === 'GET' && url.pathname === '/api/v1/admin/authenticator') {
      if (!hasSessionCookie(request, 'owner-session') || !ownerActive || now >= ownerIdleUntil) return reply(401, { code: 'session_required' })
      return reply(200, { generation: 1, remaining_codes: 10 })
    }
    if (request.method() === 'POST' && url.pathname === '/api/v1/auth/sign-out') {
      if (hasSessionCookie(request, 'owner-session')) ownerActive = false
      if (hasSessionCookie(request, 'unit-session')) unitActive = false
      return reply(204, undefined, { 'Set-Cookie': '__Host-session=; Path=/; Max-Age=0; Expires=Thu, 01 Jan 1970 00:00:00 GMT; Secure; HttpOnly; SameSite=Lax' })
    }
    if (request.method() === 'GET' && url.pathname === '/api/v1/catalog/listings/PROP001-DEP101') {
      return reply(200, { unit_code: 'PROP001-DEP101', status: 'Alquilado', private: false })
    }
    return reply(404, { code: 'not_found' })
  }

  return {
    respond,
    calls,
    setTime(value: Date) { now = new Date(value) },
    setUnitOutageNext() { unitOutageNext = true },
    setFactorRetryAfter(seconds: number) { factorRetryAfter = seconds },
    hasUnitSession() { return unitActive },
  }
}

let browser: Browser | undefined
let appFiles: Awaited<ReturnType<typeof buildIdentityApp>>

test.beforeAll(async ({ playwright }) => {
  appFiles = await buildIdentityApp()
  browser = await launchBrowser(playwright.chromium, { headless: true })
})

test.afterAll(async () => {
  await browser?.close()
})

async function open(path: string, api: ReturnType<typeof createIdentityAPI>, widget: 'pass' | 'fail' | 'timeout' = 'pass') {
  if (!browser) throw new Error('Browser was not started')
  return openIdentityApp(browser, appFiles, path, api.respond, widget)
}

async function directFetch(page: import('@playwright/test').Page, path: string, method = 'GET', body?: unknown) {
  return page.evaluate(async ({ path, method, body }) => {
    const response = await fetch(path, {
      method,
      headers: body === undefined ? undefined : { 'Content-Type': 'application/json', 'X-CSRF-Token': 'synthetic-csrf' },
      body: body === undefined ? undefined : JSON.stringify(body),
    })
    return { status: response.status, body: response.status === 204 ? null : await response.json() }
  }, { path, method, body })
}

test('public QR stays anonymous and direct private requests disclose nothing', async () => {
  const api = createIdentityAPI()
  const { context, page } = await open('/l/PROP001-DEP101', api)
  try {
    await quickExpect(page.getByRole('heading', { name: 'Public listing' })).toBeVisible()
    expect(api.calls.filter(call => call.path.includes('/auth/'))).toHaveLength(0)

    const denied = await directFetch(page, '/api/v1/unit/me')
    expect(denied.status).toBe(401)
    expect(JSON.stringify(denied.body)).not.toContain('PROP001-DEP101')
    const cachedPaths = await page.evaluate(async () => {
      const paths: string[] = []
      for (const name of await caches.keys()) {
        const cache = await caches.open(name)
        paths.push(...(await cache.keys()).map(request => new URL(request.url).pathname))
      }
      return paths
    })
    expect(cachedPaths.some(path => path.startsWith('/api/v1/'))).toBe(false)
  } finally {
    await context.close()
  }
})

test('administrator password returns only a challenge before both factors succeed', async () => {
  const api = createIdentityAPI()
  const { context, page } = await open('/admin', api)
  try {
    const form = page.locator('form')
    await quickExpect(form).toHaveCount(1)
    const email = form.locator('input[name="email"]')
    const password = form.locator('input[name="password"]')
    await quickExpect(email).toBeVisible()
    await quickExpect(password).toBeVisible()
    await quickExpect(page.getByRole('link', { name: 'Contact the owner for sign-in help' })).toHaveCount(0)

    await email.fill('owner@example.invalid')
    await password.fill('synthetic-owner-password')
    await form.locator('button[type="submit"]').click()
    await quickExpect.poll(() => api.calls.some(call => call.path === '/api/v1/auth/admin/sign-in')).toBe(true)
    expect(api.calls.find(call => call.path === '/api/v1/auth/admin/sign-in')?.hasWidgetProof).toBe(true)
    expect((await context.cookies(identityOrigin)).some(item => item.name === '__Host-session')).toBe(false)

    const code = page.locator('input[name="code"]')
    await quickExpect(code).toBeVisible()
    await code.fill('123456')
    await page.locator('form').locator('button[type="submit"]').click()
    await quickExpect.poll(() => api.calls.some(call => call.path === '/api/v1/auth/admin/factor')).toBe(true)
    const session = (await context.cookies(identityOrigin)).find(item => item.name === '__Host-session')
    expect(session).toMatchObject({ secure: true, httpOnly: true, sameSite: 'Lax', value: 'owner-session' })
  } finally {
    await context.close()
  }
})

test('factor throttling shows Retry-After and preserves an existing owner session', async () => {
  const api = createIdentityAPI()
  const existing = await open('/admin', api)
  const challenged = await open('/admin', api)
  try {
    await directFetch(existing.page, '/api/v1/auth/admin/sign-in', 'POST', {
      email: 'owner@example.invalid', password: 'synthetic-owner-password', turnstile_token: 'synthetic-widget-proof',
    })
    await directFetch(existing.page, '/api/v1/auth/admin/factor', 'POST', { attempt_id: 'synthetic-attempt', method: 'totp', code: '123456' })
    api.setFactorRetryAfter(45)

    const form = challenged.page.locator('form')
    await quickExpect(form).toHaveCount(1)
    await form.locator('input[name="email"]').fill('owner@example.invalid')
    await form.locator('input[name="password"]').fill('synthetic-owner-password')
    await form.locator('button[type="submit"]').click()
    await quickExpect.poll(() => api.calls.some(call => call.path === '/api/v1/auth/admin/sign-in')).toBe(true)
    const code = challenged.page.locator('input[name="code"]')
    await quickExpect(code).toBeVisible()
    await code.fill('000000')
    const throttledResponse = challenged.page.waitForResponse(response => new URL(response.url()).pathname === '/api/v1/auth/admin/factor')
    await challenged.page.locator('form').locator('button[type="submit"]').click()
    const response = await throttledResponse
    expect(response.status()).toBe(429)
    expect(response.headers()['retry-after']).toBe('45')
    await quickExpect(challenged.page.getByRole('alert')).toContainText('45')
    expect((await challenged.context.cookies(identityOrigin)).some(item => item.name === '__Host-session')).toBe(false)
    expect((await directFetch(existing.page, '/api/v1/auth/session')).status).toBe(200)
  } finally {
    await existing.context.close()
    await challenged.context.close()
  }
})

test('unit form clears a wrong password, signs in without a factor, and rejects a stale cookie', async () => {
  const api = createIdentityAPI()
  const { context, page } = await open('/unit', api)
  try {
    const form = page.locator('form')
    await quickExpect(form).toHaveCount(1)
    const username = form.locator('input[name="username"]')
    const password = form.locator('input[name="password"]')
    await quickExpect(username).toBeVisible()
    await quickExpect(password).toBeVisible()
    const help = page.getByRole('link', { name: 'Contact the owner for sign-in help' })
    await quickExpect(help).toHaveAttribute('href', 'https://wa.me/15551234567')
    expect((await help.getAttribute('href'))).not.toContain('PROP001-DEP101')
    expect(api.calls.some(call => call.path.endsWith('/password/reveal'))).toBe(false)

    await username.fill('PROP001-DEP101')
    await password.fill('incorrect synthetic password')
    await form.locator('button[type="submit"]').click()
    await quickExpect.poll(() => api.calls.filter(call => call.path === '/api/v1/auth/unit/sign-in')).toHaveLength(1)
    await quickExpect(password).toHaveValue('')
    expect((await context.cookies(identityOrigin)).some(item => item.name === '__Host-session')).toBe(false)

    await password.fill('synthetic-unit-password')
    await form.locator('button[type="submit"]').click()
    await quickExpect.poll(() => api.calls.filter(call => call.path === '/api/v1/auth/unit/sign-in')).toHaveLength(2)
    expect(api.calls.some(call => call.path === '/api/v1/auth/admin/factor')).toBe(false)
    const session = (await context.cookies(identityOrigin)).find(item => item.name === '__Host-session')
    expect(session).toMatchObject({ secure: true, httpOnly: true, sameSite: 'Lax', value: 'unit-session' })

    await directFetch(page, '/api/v1/auth/sign-out', 'POST', {})
    await context.addCookies([{ name: '__Host-session', value: 'old-unit-session', url: identityOrigin, secure: true, httpOnly: true, sameSite: 'Lax' }])
    const oldSession = await directFetch(page, '/api/v1/unit/me')
    expect(oldSession.status).toBe(401)
    expect(JSON.stringify(oldSession.body)).not.toContain('Alex')
  } finally {
    await context.close()
  }
})

test('widget failure and provider outage need a fresh retry before unit access', async () => {
  const api = createIdentityAPI()
  api.setUnitOutageNext()
  const { context, page } = await open('/unit', api, 'fail')
  try {
    const form = page.locator('form')
    await quickExpect(form).toHaveCount(1)
    await form.locator('input[name="username"]').fill('PROP001-DEP101')
    await form.locator('input[name="password"]').fill('synthetic-unit-password')
    await form.locator('button[type="submit"]').click()
    await quickExpect(page.getByRole('alert')).toBeVisible()
    expect(api.calls.some(call => call.path === '/api/v1/auth/unit/sign-in')).toBe(false)

    await quickExpect(page.getByRole('button', { name: /retry|try again/i })).toBeVisible()
    await page.getByRole('button', { name: /retry|try again/i }).click()
    await quickExpect.poll(() => api.calls.filter(call => call.path === '/api/v1/auth/unit/sign-in')).toHaveLength(1)
    expect((await context.cookies(identityOrigin)).some(item => item.name === '__Host-session')).toBe(false)
    await quickExpect(page.getByRole('alert')).toBeVisible()

    await page.getByRole('button', { name: /retry|try again/i }).click()
    await quickExpect.poll(() => api.calls.filter(call => call.path === '/api/v1/auth/unit/sign-in')).toHaveLength(2)
    expect(api.calls.filter(call => call.path === '/api/v1/auth/unit/sign-in').every(call => call.hasWidgetProof)).toBe(true)
    expect((await context.cookies(identityOrigin)).some(item => item.value === 'unit-session')).toBe(true)
  } finally {
    await context.close()
  }
})

for (const client of ['browser', 'installed app'] as const) {
  test(`${client} renews day-399 proof and keeps day-401 access`, async () => {
    const api = createIdentityAPI()
    const { context, page } = await open('/unit', api)
    try {
      if (client === 'installed app') {
        await context.addInitScript(() => {
          const nativeMatchMedia = window.matchMedia.bind(window)
          Object.defineProperty(window, 'matchMedia', {
            configurable: true,
            value: (query: string) => {
              const result = nativeMatchMedia(query)
              if (query === '(display-mode: standalone)') Object.defineProperty(result, 'matches', { configurable: true, value: true })
              return result
            },
          })
        })
      }
      await page.clock.install({ time: startTime })
      await page.reload()
      const signedIn = await directFetch(page, '/api/v1/auth/unit/sign-in', 'POST', {
        username: 'PROP001-DEP101', password: 'synthetic-unit-password', turnstile_token: 'synthetic-widget-proof',
      })
      expect(signedIn.status).toBe(200)
      const initial = (await context.cookies(identityOrigin)).find(item => item.name === '__Host-session')
      expect(initial).toMatchObject({ secure: true, httpOnly: true, sameSite: 'Lax', value: 'unit-session' })
      const originalExpiry = initial?.expires ?? 0
      expect(originalExpiry).toBeGreaterThan(Math.floor(Date.now() / 1000) + 399 * 24 * 60 * 60)

      api.setTime(new Date(startTime.getTime() + 399 * 24 * 60 * 60 * 1000))
      const day399 = await directFetch(page, '/api/v1/unit/me')
      expect(day399.status).toBe(200)
      const renewed = (await context.cookies(identityOrigin)).find(item => item.name === '__Host-session')
      expect(renewed?.expires).toBeGreaterThan(originalExpiry)

      await page.close()
      const reopened = await context.newPage()
      await reopened.clock.install({ time: new Date(startTime.getTime() + 401 * 24 * 60 * 60 * 1000) })
      await reopened.goto(identityOrigin + '/unit')
      api.setTime(new Date(startTime.getTime() + 401 * 24 * 60 * 60 * 1000))
      expect((await directFetch(reopened, '/api/v1/auth/session')).status).toBe(200)

      await context.clearCookies()
      expect((await directFetch(reopened, '/api/v1/auth/session')).status).toBe(401)
      expect(api.hasUnitSession()).toBe(true)

      const expired = await open('/unit', api)
      await expired.context.addCookies([{
        name: '__Host-session', value: 'unit-session', url: identityOrigin,
        expires: Math.floor(Date.now() / 1000) - 5, secure: true, httpOnly: true, sameSite: 'Lax',
      }])
      expect((await expired.context.cookies(identityOrigin)).some(item => item.name === '__Host-session')).toBe(false)
      expect((await directFetch(expired.page, '/api/v1/auth/session')).status).toBe(401)
      expect(api.hasUnitSession()).toBe(true)
      await expired.context.close()
    } finally {
      await context.close()
    }
  })
}

test('owner expiry is exact while an occupant and public QR remain available', async () => {
  const ownerAPI = createIdentityAPI()
  const owner = await open('/admin', ownerAPI)
  const unitAPI = createIdentityAPI()
  const unit = await open('/unit', unitAPI)
  const visitorAPI = createIdentityAPI()
  const visitor = await open('/l/PROP001-DEP101', visitorAPI)
  try {
    await directFetch(owner.page, '/api/v1/auth/admin/sign-in', 'POST', {
      email: 'owner@example.invalid', password: 'synthetic-owner-password', turnstile_token: 'synthetic-widget-proof',
    })
    await directFetch(owner.page, '/api/v1/auth/admin/factor', 'POST', { attempt_id: 'synthetic-attempt', method: 'totp', code: '123456' })
    await directFetch(unit.page, '/api/v1/auth/unit/sign-in', 'POST', {
      username: 'PROP001-DEP101', password: 'synthetic-unit-password', turnstile_token: 'synthetic-widget-proof',
    })

    ownerAPI.setTime(new Date(startTime.getTime() + 40 * 60 * 1000))
    await directFetch(owner.page, '/api/v1/admin/session/activity', 'POST', {})
    ownerAPI.setTime(new Date(startTime.getTime() + 99 * 60 * 1000 + 59 * 1000))
    expect((await directFetch(owner.page, '/api/v1/auth/session')).status).toBe(200)
    ownerAPI.setTime(new Date(startTime.getTime() + 100 * 60 * 1000))
    expect((await directFetch(owner.page, '/api/v1/auth/session')).status).toBe(401)
    expect((await directFetch(unit.page, '/api/v1/auth/session')).status).toBe(200)
    await quickExpect(visitor.page.getByRole('heading', { name: 'Public listing' })).toBeVisible()
    expect(ownerAPI.calls.filter(call => call.path === '/api/v1/admin/session/activity')).toHaveLength(1)
  } finally {
    await owner.context.close()
    await unit.context.close()
    await visitor.context.close()
  }
})

test('a suspended owner tab revalidates on resume at the idle deadline', async () => {
  const api = createIdentityAPI()
  const { context, page } = await open('/admin', api)
  try {
    await directFetch(page, '/api/v1/auth/admin/sign-in', 'POST', {
      email: 'owner@example.invalid', password: 'synthetic-owner-password', turnstile_token: 'synthetic-widget-proof',
    })
    await directFetch(page, '/api/v1/auth/admin/factor', 'POST', { attempt_id: 'synthetic-attempt', method: 'totp', code: '123456' })
    await page.reload()
    await quickExpect(page.getByRole('heading', { name: 'Administrator', exact: true })).toBeVisible()
    api.setTime(new Date(startTime.getTime() + 40 * 60 * 1000))
    await directFetch(page, '/api/v1/admin/session/activity', 'POST', {})
    api.setTime(new Date(startTime.getTime() + 100 * 60 * 1000))
    const checksBeforeResume = api.calls.filter(call => call.path === '/api/v1/auth/session').length
    await page.evaluate(() => {
      Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'hidden' })
      document.dispatchEvent(new Event('visibilitychange'))
      Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'visible' })
      document.dispatchEvent(new Event('visibilitychange'))
    })
    await quickExpect.poll(() => api.calls.filter(call => call.path === '/api/v1/auth/session').length).toBeGreaterThan(checksBeforeResume)
    expect((await directFetch(page, '/api/v1/auth/session')).status).toBe(401)
    await quickExpect(page.getByRole('heading', { name: 'Administrator', exact: true })).toHaveCount(0)
    await quickExpect(page.locator('input[name="email"]')).toBeVisible()
  } finally {
    await context.close()
  }
})
