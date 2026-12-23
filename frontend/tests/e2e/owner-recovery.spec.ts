import { createHmac, randomBytes } from 'node:crypto'
import { expect, test, type Browser, type BrowserContext, type Page, type Request } from '@playwright/test'
import { buildIdentityApp, identityOrigin, openIdentityApp, type ApiReply, type ApiResponder } from './identity-app'
import { launchBrowser } from './browser'

test.use({ trace: 'off', screenshot: 'off', video: 'off' })

const quickExpect = expect.configure({ timeout: 1200 })
const ownerEmail = 'owner@example.invalid'
const ownerPassword = 'synthetic-owner-password'

type PendingEnrollment = {
  id: string
  purpose: 'initial' | 'replacement'
  generation: number
  seed: Buffer
}

type RecoverySet = { codes: string[]; used: Set<string> }
type RecordedCall = { method: string; path: string; fieldNames: string[] }

function requestFields(request: Request): Record<string, unknown> {
  const body = request.postData()
  if (!body) return {}
  try {
    return JSON.parse(body) as Record<string, unknown>
  } catch {
    return {}
  }
}

function requestHasCookie(request: Request, name: string, value: string) {
  return (request.headers()['cookie'] ?? '').split(';').some(item => item.trim() === `${name}=${value}`)
}

function totpCode(seed: Buffer, at: Date) {
  const step = BigInt(Math.floor(at.getTime() / 30_000))
  const counter = Buffer.alloc(8)
  counter.writeBigUInt64BE(step)
  const digest = createHmac('sha1', seed).update(counter).digest()
  const offset = digest[digest.length - 1] & 0x0f
  const binary = digest.readUInt32BE(offset) & 0x7fffffff
  return String(binary % 1_000_000).padStart(6, '0')
}

function newCodeSet(previous: Set<string>) {
  const codes = new Set<string>()
  while (codes.size < 10) {
    const value = randomBytes(16).toString('base64url').toUpperCase()
    if (!previous.has(value)) codes.add(value)
  }
  return [...codes]
}

function sessionCookie() {
  return `__Host-session=owner-session; Path=/; Max-Age=3600; Secure; HttpOnly; SameSite=Lax`
}

function createRecoveryAPI() {
  let now = new Date()
  let generation = 0
  let activeSeed: Buffer | undefined
  let pending: PendingEnrollment | undefined
  let enrollmentSequence = 0
  let lastEnrollmentID = ''
  let ownerAttempt = false
  let ownerActive = false
  let freshProof = ''
  let freshProofUntil = 0
  let setupAuthorizationAvailable = true
  const recoverySets = new Map<number, RecoverySet>()
  const allCodes = new Set<string>()
  const calls: RecordedCall[] = []

  function issueCodes(nextGeneration: number) {
    const codes = newCodeSet(allCodes)
    for (const value of codes) allCodes.add(value)
    recoverySets.set(nextGeneration, { codes, used: new Set() })
    return codes
  }

  function pendingCode() {
    if (!pending) throw new Error('No pending authenticator')
    return totpCode(pending.seed, now)
  }

  function activeCode() {
    if (!activeSeed) throw new Error('No active authenticator')
    return totpCode(activeSeed, now)
  }

  function matchesActiveCode(code: unknown) {
    if (!activeSeed || typeof code !== 'string') return false
    return [now, new Date(now.getTime() - 30_000)].some(at => totpCode(activeSeed as Buffer, at) === code)
  }

  function recoveryCode(generationNumber: number, slot: number) {
    const codeSet = recoverySets.get(generationNumber)
    if (!codeSet || slot < 0 || slot >= codeSet.codes.length) throw new Error('Recovery fixture code does not exist')
    return codeSet.codes[slot]
  }

  function remainingCodes() {
    const codeSet = recoverySets.get(generation)
    return codeSet ? codeSet.codes.length - codeSet.used.size : 0
  }

  function issuance(codes: string[]) {
    return { generation, recovery_codes: codes }
  }

  const respond: ApiResponder = async request => {
    const url = new URL(request.url())
    const input = requestFields(request)
    calls.push({ method: request.method(), path: url.pathname, fieldNames: Object.keys(input).sort() })
    const reply = (status: number, body?: unknown, headers?: Record<string, string>): ApiReply => ({ status, body, headers })

    if (request.method() === 'GET' && url.pathname === '/api/v1/auth/context') {
      return reply(200, { csrf_token: 'synthetic-csrf' })
    }

    if (request.method() === 'POST' && url.pathname === '/api/v1/auth/setup/enrollments') {
      if (!setupAuthorizationAvailable || request.headers()['authorization'] !== 'Setup synthetic-setup-authorization') {
        return reply(403, { code: 'forbidden' })
      }
      if (generation !== 0 || pending) return reply(409, { code: 'stale_enrollment' })
      pending = { id: `initial-${++enrollmentSequence}`, purpose: 'initial', generation: 0, seed: randomBytes(20) }
      lastEnrollmentID = pending.id
      return reply(201, {
        enrollment_id: pending.id,
        expires_at: new Date(now.getTime() + 5 * 60 * 1000).toISOString(),
        qr_image: 'data:image/svg+xml,%3Csvg%20xmlns=%22http://www.w3.org/2000/svg%22/%3E',
      })
    }
    const initialConfirmation = url.pathname.match(/^\/api\/v1\/auth\/setup\/enrollments\/([^/]+)\/confirm$/)
    if (request.method() === 'POST' && initialConfirmation) {
      if (!setupAuthorizationAvailable || !requestHasCookie(request, '__Host-fixture-setup', 'synthetic')) {
        return reply(403, { code: 'forbidden' })
      }
      if (!pending || pending.purpose !== 'initial' || pending.id !== initialConfirmation[1]) {
        return reply(409, { code: 'stale_enrollment' })
      }
      if (input.code !== pendingCode()) return reply(401, { code: 'invalid_factor' })
      activeSeed = pending.seed
      generation = 1
      const codes = issueCodes(generation)
      pending = undefined
      setupAuthorizationAvailable = false
      return reply(201, issuance(codes))
    }
    if (request.method() === 'POST' && url.pathname === '/api/v1/auth/admin/sign-in') {
      if (generation === 0 || input.email !== ownerEmail || input.password !== ownerPassword || !input.turnstile_token) {
        return reply(401, { code: 'invalid_credentials' })
      }
      ownerAttempt = true
      return reply(202, { attempt_id: 'synthetic-owner-attempt', next: 'second_factor', expires_at: new Date(now.getTime() + 5 * 60 * 1000).toISOString() })
    }
    if (request.method() === 'POST' && url.pathname === '/api/v1/auth/admin/factor') {
      if (!ownerAttempt) return reply(401, { code: 'attempt_expired' })
      ownerAttempt = false
      let accepted = input.method === 'totp' && matchesActiveCode(input.code)
      if (input.method === 'recovery' && typeof input.code === 'string') {
        const activeSet = recoverySets.get(generation)
        if (activeSet && activeSet.codes.includes(input.code) && !activeSet.used.has(input.code)) {
          activeSet.used.add(input.code)
          accepted = true
        }
      }
      if (!accepted) return reply(401, { code: 'invalid_factor' })
      ownerActive = true
      freshProof = randomBytes(32).toString('base64url')
      freshProofUntil = now.getTime() + 5 * 60 * 1000
      return reply(200, { role: 'admin', csrf_token: 'synthetic-csrf', idle_expires_at: new Date(now.getTime() + 60 * 60 * 1000).toISOString() }, {
        'Set-Cookie': sessionCookie(),
      })
    }
    if (request.method() === 'POST' && url.pathname === '/api/v1/admin/authenticator/enrollments') {
      const proofCookie = freshProof && requestHasCookie(request, '__Host-fixture-proof', freshProof)
      if (!ownerActive || !requestHasCookie(request, '__Host-session', 'owner-session')) return reply(401, { code: 'session_required' })
      if (!proofCookie || now.getTime() >= freshProofUntil) return reply(403, { code: 'forbidden' })
      if (pending) return reply(409, { code: 'stale_enrollment' })
      freshProof = ''
      pending = { id: `replacement-${++enrollmentSequence}`, purpose: 'replacement', generation, seed: randomBytes(20) }
      lastEnrollmentID = pending.id
      return reply(201, {
        enrollment_id: pending.id,
        expires_at: new Date(now.getTime() + 5 * 60 * 1000).toISOString(),
        qr_image: 'data:image/svg+xml,%3Csvg%20xmlns=%22http://www.w3.org/2000/svg%22/%3E',
      })
    }
    const replacementConfirmation = url.pathname.match(/^\/api\/v1\/admin\/authenticator\/enrollments\/([^/]+)\/confirm$/)
    if (request.method() === 'POST' && replacementConfirmation) {
      if (!ownerActive || !requestHasCookie(request, '__Host-session', 'owner-session')) return reply(401, { code: 'session_required' })
      if (!pending || pending.purpose !== 'replacement' || pending.id !== replacementConfirmation[1] || pending.generation !== generation) {
        return reply(409, { code: 'stale_enrollment' })
      }
      if (input.code !== pendingCode()) return reply(401, { code: 'invalid_factor' })
      activeSeed = pending.seed
      generation++
      const codes = issueCodes(generation)
      pending = undefined
      return reply(200, issuance(codes))
    }
    const cancellation = url.pathname.match(/^\/api\/v1\/admin\/authenticator\/enrollments\/([^/]+)$/)
    if (request.method() === 'DELETE' && cancellation) {
      if (!ownerActive || !requestHasCookie(request, '__Host-session', 'owner-session')) return reply(401, { code: 'session_required' })
      if (!pending || pending.purpose !== 'replacement' || pending.id !== cancellation[1]) return reply(409, { code: 'stale_enrollment' })
      pending = undefined
      return reply(204)
    }
    if (request.method() === 'GET' && url.pathname === '/api/v1/admin/authenticator') {
      if (!ownerActive || !requestHasCookie(request, '__Host-session', 'owner-session')) return reply(401, { code: 'session_required' })
      return reply(200, { generation, remaining_codes: remainingCodes() })
    }
    if (request.method() === 'GET' && url.pathname === '/api/v1/auth/session') {
      if (!ownerActive || !requestHasCookie(request, '__Host-session', 'owner-session')) return reply(401, { code: 'session_required' })
      return reply(200, { role: 'admin', csrf_token: 'synthetic-csrf' })
    }
    if (request.method() === 'POST' && url.pathname === '/api/v1/auth/sign-out') {
      ownerActive = false
      freshProof = ''
      return reply(204, undefined, { 'Set-Cookie': '__Host-session=; Path=/; Max-Age=0; Secure; HttpOnly; SameSite=Lax' })
    }
    return reply(404, { code: 'not_found' })
  }

  return {
    respond,
    calls,
    pendingID() { return pending?.id ?? lastEnrollmentID },
    pendingCode,
    activeCode,
    recoveryCode,
    isIssuedCode(value: string) { return allCodes.has(value.trim()) },
    generation() { return generation },
    remainingCodes,
    issueSetCount() { return recoverySets.size },
    setTime(value: Date) { now = new Date(value) },
    advance(milliseconds: number) { now = new Date(now.getTime() + milliseconds) },
    installSetupContext(context: BrowserContext) {
      return context.addCookies([{ name: '__Host-fixture-setup', value: 'synthetic', url: identityOrigin, secure: true, httpOnly: true, sameSite: 'Lax' }])
    },
    installFreshProof(context: BrowserContext) {
      if (!freshProof) throw new Error('The fake owner session has no fresh proof')
      return context.addCookies([{
        name: '__Host-fixture-proof', value: freshProof, url: identityOrigin,
        expires: Math.floor(freshProofUntil / 1000), secure: true, httpOnly: true, sameSite: 'Lax',
      }])
    },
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

async function open(path: string, api: ReturnType<typeof createRecoveryAPI>) {
  if (!browser) throw new Error('Browser was not started')
  return openIdentityApp(browser, appFiles, path, api.respond)
}

async function directFetch(page: Page, path: string, method = 'GET', body?: unknown) {
  return page.evaluate(async ({ path, method, body }) => {
    const response = await fetch(path, {
      method,
      headers: body === undefined ? undefined : { 'Content-Type': 'application/json', 'X-CSRF-Token': 'synthetic-csrf', ...(path === '/api/v1/auth/setup/enrollments' ? { Authorization: 'Setup synthetic-setup-authorization' } : {}) },
      body: body === undefined ? undefined : JSON.stringify(body),
    })
    return { status: response.status, body: response.status === 204 ? null : await response.json() as Record<string, unknown> }
  }, { path, method, body })
}

async function submitForm(page: Page, path: string) {
  const response = page.waitForResponse(item => new URL(item.url()).pathname === path)
  await page.locator('form').last().locator('button[type="submit"]').click()
  return response
}

async function installSetupFixture(context: BrowserContext, api: ReturnType<typeof createRecoveryAPI>) {
  await api.installSetupContext(context)
}

async function seedOwnerThroughAPI(page: Page, context: BrowserContext, api: ReturnType<typeof createRecoveryAPI>) {
  await installSetupFixture(context, api)
  const started = await directFetch(page, '/api/v1/auth/setup/enrollments', 'POST', {})
  if (started.status !== 201) throw new Error('Synthetic owner setup did not start')
  const confirmed = await directFetch(page, `/api/v1/auth/setup/enrollments/${api.pendingID()}/confirm`, 'POST', { code: api.pendingCode() })
  if (confirmed.status !== 201) throw new Error('Synthetic owner setup did not confirm')
}

async function signInStart(page: Page, api: ReturnType<typeof createRecoveryAPI>) {
  const form = page.locator('form').last()
  await quickExpect(form).toHaveCount(1)
  await form.locator('input[name="email"]').fill(ownerEmail)
  await form.locator('input[name="password"]').fill(ownerPassword)
  const response = await submitForm(page, '/api/v1/auth/admin/sign-in')
  await quickExpect.poll(() => api.calls.filter(call => call.path === '/api/v1/auth/admin/sign-in').length).toBeGreaterThan(0)
  return response
}

async function chooseRecoveryMethod(page: Page) {
  const radio = page.locator('input[name="method"][value="recovery"]')
  if (await radio.count()) {
    await radio.check()
  } else {
    await page.locator('select[name="method"]').selectOption('recovery')
  }
}

async function signInFactor(page: Page, method: 'totp' | 'recovery', code: string) {
  if (method === 'recovery') await chooseRecoveryMethod(page)
  await page.locator('input[name="code"]').fill(code)
  return submitForm(page, '/api/v1/auth/admin/factor')
}

async function prepareRecoveryContext(api: ReturnType<typeof createRecoveryAPI>) {
  const opened = await open('/admin', api)
  await seedOwnerThroughAPI(opened.page, opened.context, api)
  await opened.page.reload()
  return opened
}

async function codeListSummary(page: Page, api: ReturnType<typeof createRecoveryAPI>) {
  const items = await page.getByRole('list', { name: /recovery codes/i }).getByRole('listitem').allTextContents()
  const normalized = items.map(item => item.trim()).filter(Boolean)
  return {
    count: normalized.length,
    distinct: new Set(normalized).size,
    issued: normalized.every(item => api.isIssuedCode(item)),
  }
}

test('initial enrollment displays ten distinct codes once and then permits the first full sign-in', async () => {
  const api = createRecoveryAPI()
  const { context, page } = await open('/admin', api)
  try {
    await api.installSetupContext(context)
    await page.goto(identityOrigin + '/admin/setup')
    await quickExpect(page.locator('form')).toHaveCount(1)
    await page.locator('input[type="password"]').fill('synthetic-setup-authorization')
    const setupResponse = await submitForm(page, '/api/v1/auth/setup/enrollments')
    expect(setupResponse.status()).toBe(201)
    expect((await context.cookies(identityOrigin)).some(item => item.name === '__Host-session')).toBe(false)

    await quickExpect(page.locator('img[alt]')).toHaveCount(1)
    await page.locator('input[name="code"]').fill(api.pendingCode())
    const confirmation = await submitForm(page, `/api/v1/auth/setup/enrollments/${api.pendingID()}/confirm`)
    expect(confirmation.status()).toBe(201)
    expect(await codeListSummary(page, api)).toEqual({ count: 10, distinct: 10, issued: true })
    expect((await context.cookies(identityOrigin)).some(item => item.name === '__Host-session')).toBe(false)

    await page.getByRole('button', { name: 'Close' }).click()
    await quickExpect(page.getByRole('list', { name: /recovery codes/i })).toHaveCount(0)

    await page.reload()
    await signInStart(page, api)
    const firstSignIn = await signInFactor(page, 'totp', api.activeCode())
    expect(firstSignIn.status()).toBe(200)
    expect((await context.cookies(identityOrigin)).some(item => item.name === '__Host-session')).toBe(true)
    const laterView = await directFetch(page, '/api/v1/admin/authenticator')
    expect(laterView.status).toBe(200)
    expect(laterView.body).toEqual({ generation: 1, remaining_codes: 10 })
    await quickExpect(page.getByRole('list', { name: /recovery codes/i })).toHaveCount(0)
  } finally {
    await context.close()
  }
})

test('recovery codes are single-use and replacement retires the old generation', async () => {
  const api = createRecoveryAPI()
  const { context, page } = await prepareRecoveryContext(api)
  try {
    const oldSpentCode = api.recoveryCode(1, 0)
    const oldUnusedCode = api.recoveryCode(1, 1)

    const invalidStart = await signInStart(page, api)
    expect(invalidStart.status()).toBe(202)
    const invalid = await signInFactor(page, 'recovery', 'not-a-valid-recovery-code')
    expect(invalid.status()).toBe(401)
    expect(api.remainingCodes()).toBe(10)
    expect((await context.cookies(identityOrigin)).some(item => item.name === '__Host-session')).toBe(false)

    await page.reload()
    const recoveryStart = await signInStart(page, api)
    expect(recoveryStart.status()).toBe(202)
    const recovered = await signInFactor(page, 'recovery', oldSpentCode)
    expect(recovered.status()).toBe(200)
    expect(api.remainingCodes()).toBe(9)

    const missingProof = await directFetch(page, '/api/v1/admin/authenticator/enrollments', 'POST', {})
    expect(missingProof.status).toBe(403)
    await api.installFreshProof(context)
    const replace = page.getByRole('button', { name: /replace/i })
    await quickExpect(replace).toBeVisible()
    const replacementStart = page.waitForResponse(item => new URL(item.url()).pathname === '/api/v1/admin/authenticator/enrollments')
    await replace.click()
    expect((await replacementStart).status()).toBe(201)

    await quickExpect(page.locator('img[alt]')).toHaveCount(1)
    const invalidPendingCode = api.pendingCode() === '000000' ? '000001' : '000000'
    await page.locator('input[name="code"]').fill(invalidPendingCode)
    const invalidConfirmation = await submitForm(page, `/api/v1/admin/authenticator/enrollments/${api.pendingID()}/confirm`)
    expect(invalidConfirmation.status()).toBe(401)
    expect(api.generation()).toBe(1)
    expect(api.remainingCodes()).toBe(9)

    await page.locator('input[name="code"]').fill(api.pendingCode())
    const pendingCode = api.pendingCode()
    const confirmed = await submitForm(page, `/api/v1/admin/authenticator/enrollments/${api.pendingID()}/confirm`)
    expect(confirmed.status()).toBe(200)
    expect(api.generation()).toBe(2)
    expect(api.remainingCodes()).toBe(10)
    expect(await codeListSummary(page, api)).toEqual({ count: 10, distinct: 10, issued: true })
    const setCount = api.issueSetCount()
    const enrollmentID = api.pendingID()
    await page.getByRole('button', { name: 'Close' }).click()
    const replay = await directFetch(page, `/api/v1/admin/authenticator/enrollments/${enrollmentID}/confirm`, 'POST', { code: pendingCode })
    expect(replay.status).toBe(409)
    expect(api.issueSetCount()).toBe(setCount)

    const afterRotation = await directFetch(page, '/api/v1/admin/authenticator')
    expect(afterRotation.body).toEqual({ generation: 2, remaining_codes: 10 })
    await directFetch(page, '/api/v1/auth/sign-out', 'POST', {})
    await page.reload()
    await signInStart(page, api)
    const staleGeneration = await signInFactor(page, 'recovery', oldUnusedCode)
    expect(staleGeneration.status()).toBe(401)
    expect(api.remainingCodes()).toBe(10)

    await page.reload()
    await signInStart(page, api)
    const newCode = api.recoveryCode(2, 0)
    const newSignIn = await signInFactor(page, 'recovery', newCode)
    expect(newSignIn.status()).toBe(200)
    expect(api.remainingCodes()).toBe(9)
    await directFetch(page, '/api/v1/auth/sign-out', 'POST', {})
    await page.reload()
    await signInStart(page, api)
    const spentAgain = await signInFactor(page, 'recovery', newCode)
    expect(spentAgain.status()).toBe(401)
    expect(api.remainingCodes()).toBe(9)
  } finally {
    await context.close()
  }
})

test('expired fresh proof and cancelled replacement preserve the active factor and unused codes', async () => {
  const api = createRecoveryAPI()
  const { context, page } = await prepareRecoveryContext(api)
  try {
    const spentCode = api.recoveryCode(1, 0)
    const unusedCode = api.recoveryCode(1, 1)
    await signInStart(page, api)
    expect((await signInFactor(page, 'recovery', spentCode)).status()).toBe(200)
    expect(api.remainingCodes()).toBe(9)

    api.advance(6 * 60 * 1000)
    await api.installFreshProof(context)
    expect((await directFetch(page, '/api/v1/admin/authenticator/enrollments', 'POST', {})).status).toBe(403)
    expect(api.generation()).toBe(1)
    expect(api.remainingCodes()).toBe(9)

    await directFetch(page, '/api/v1/auth/sign-out', 'POST', {})
    await page.reload()
    await signInStart(page, api)
    expect((await signInFactor(page, 'totp', api.activeCode())).status()).toBe(200)
    await api.installFreshProof(context)
    const replace = page.getByRole('button', { name: /replace/i })
    await quickExpect(replace).toBeVisible()
    const replacementStart = page.waitForResponse(item => new URL(item.url()).pathname === '/api/v1/admin/authenticator/enrollments')
    await replace.click()
    expect((await replacementStart).status()).toBe(201)
    await quickExpect(page.locator('img[alt]')).toHaveCount(1)

    const enrollmentID = api.pendingID()
    const cancelled = page.waitForResponse(item => new URL(item.url()).pathname === `/api/v1/admin/authenticator/enrollments/${enrollmentID}`)
    await page.getByRole('button', { name: /cancel/i }).click()
    expect((await cancelled).status()).toBe(204)
    expect(api.generation()).toBe(1)
    expect(api.remainingCodes()).toBe(9)
    expect(api.issueSetCount()).toBe(1)

    await directFetch(page, '/api/v1/auth/sign-out', 'POST', {})
    await page.reload()
    await signInStart(page, api)
    expect((await signInFactor(page, 'recovery', spentCode)).status()).toBe(401)
    expect(api.remainingCodes()).toBe(9)

    await page.reload()
    await signInStart(page, api)
    expect((await signInFactor(page, 'recovery', unusedCode)).status()).toBe(200)
    expect(api.generation()).toBe(1)
    expect(api.remainingCodes()).toBe(8)
    expect(api.issueSetCount()).toBe(1)
    const status = await directFetch(page, '/api/v1/admin/authenticator')
    expect(status.body).toEqual({ generation: 1, remaining_codes: 8 })
  } finally {
    await context.close()
  }
})
