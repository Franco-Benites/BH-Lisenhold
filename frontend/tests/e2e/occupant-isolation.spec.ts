import { expect, test, type Browser } from '@playwright/test'
import { buildIdentityApp, identityOrigin, openIdentityApp, type ApiResponder } from './identity-app'
import { launchBrowser } from './browser'

let browser: Browser
let files: Awaited<ReturnType<typeof buildIdentityApp>>
test.beforeAll(async ({ playwright }) => { files = await buildIdentityApp(); browser = await launchBrowser(playwright.chromium, { headless: true }) })
test.afterAll(async () => { await browser?.close() })

for (const [label, nextDate] of [['same day', '2026-01-31'], ['vacancy gap', '2026-03-01']] as const) {
 test(`${label}: successor cannot see prior occupant after restoration or a late response`, async () => {
  let release: (() => void) | undefined
  let holdAlex = false
  let held = false
  const respond: ApiResponder = async request => {
   const path = new URL(request.url()).pathname
   const cookie = request.headers()['cookie'] ?? ''
   const actor = cookie.includes('__Host-session=sam') ? 'sam' : cookie.includes('__Host-session=alex') ? 'alex' : cookie.includes('__Host-session=owner') ? 'owner' : ''
   if (path === '/api/v1/auth/context') return { status: 200, body: { csrf_token: 'preauth' } }
   if (path === '/api/v1/auth/session') return actor === 'alex' || actor === 'sam' ? { status: 200, body: { role: 'unit', csrf_token: `csrf-${actor}`, username: 'PROP001-DEP101', greeting: actor === 'alex' ? 'Alex' : 'Sam' } } : { status: 401, body: { code: 'session_required' } }
   if (path === '/api/v1/unit/me') {
    if (actor === 'alex' && holdAlex) { held = true; await new Promise<void>(resolve => { release = resolve }) }
    return actor === 'alex' || actor === 'sam' ? { status: 200, body: { username: 'PROP001-DEP101', greeting: actor === 'alex' ? 'Alex' : 'Sam' } } : { status: 401, body: { code: 'session_required' } }
   }
   if (path === '/api/v1/admin/units/unit-101/history') return actor === 'owner' ? { status: 200, body: { stays: [{ stay_id: 'stay-a', occupant_name: 'Alex', move_in_date: '2026-01-01', move_out_date: '2026-01-31', records: ['payment-a', 'message-a'] }, { stay_id: 'stay-b', occupant_name: 'Sam', move_in_date: nextDate, move_out_date: null, records: [] }] } } : { status: 403, body: { code: 'forbidden' } }
   if (path === '/api/v1/unit/records/payment-a') return { status: 403, body: { code: 'forbidden' } }
   return { status: 404, body: { code: 'not_found' } }
  }
  const { context, page } = await openIdentityApp(browser, files, '/unit', respond)
  try {
   await context.addCookies([{ name:'__Host-session', value:'alex', url:identityOrigin, secure:true, httpOnly:true, sameSite:'Lax' }])
   await page.reload()
   await expect(page.getByText('Welcome, Alex')).toBeVisible()
   holdAlex = true
   await page.reload({ waitUntil:'domcontentloaded' })
   await expect.poll(() => held).toBe(true)
   await context.addCookies([{ name:'__Host-session', value:'sam', url:identityOrigin, secure:true, httpOnly:true, sameSite:'Lax' }])
   await page.evaluate(() => { Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'hidden' }); document.dispatchEvent(new Event('visibilitychange')); Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'visible' }); document.dispatchEvent(new Event('visibilitychange')) })
   await expect(page.getByText('Welcome, Sam')).toBeVisible()
   release?.()
   await expect(page.getByText('Welcome, Alex')).toHaveCount(0)
   await expect(page.getByRole('heading', { name:'PROP001-DEP101' })).toBeVisible()
   const denied = await page.evaluate(async () => Promise.all(['/api/v1/unit/records/payment-a','/api/v1/admin/units/unit-101/history'].map(async path => ({ status:(await fetch(path)).status }))))
   expect(denied.map(item => item.status)).toEqual([403,403])
   await context.addCookies([{ name:'__Host-session', value:'owner', url:identityOrigin, secure:true, httpOnly:true, sameSite:'Lax' }])
   const history = await page.evaluate(async () => (await fetch('/api/v1/admin/units/unit-101/history')).json())
   expect(history.stays.map((stay: {stay_id:string}) => stay.stay_id)).toEqual(['stay-a','stay-b'])
   expect(history.stays[0].records).toEqual(['payment-a','message-a'])
   expect(history.stays[1].records).toEqual([])
  } finally { release?.(); await context.close() }
 })
}

test('sign-out invalidates an in-flight session restoration', async () => {
 let hold = false, waiting = false
 let release: (() => void) | undefined
 const respond: ApiResponder = async request => {
  const path = new URL(request.url()).pathname
  const signedIn = (request.headers()['cookie'] ?? '').includes('__Host-session=alex')
  if (path === '/api/v1/auth/context') return { status:200, body:{ csrf_token:'preauth' } }
  if (path === '/api/v1/auth/session' && signedIn) {
   if (hold) { waiting=true; await new Promise<void>(resolve => { release=resolve }) }
   return { status:200, body:{ role:'unit', csrf_token:'csrf-alex', username:'PROP001-DEP101', greeting:'Alex' } }
  }
  if (path === '/api/v1/unit/me' && signedIn) return { status:200, body:{ username:'PROP001-DEP101', greeting:'Alex' } }
  return { status:401, body:{ code:'session_required' } }
 }
 const { context, page } = await openIdentityApp(browser,files,'/unit',respond)
 try {
  await context.addCookies([{ name:'__Host-session', value:'alex', url:identityOrigin, secure:true, httpOnly:true, sameSite:'Lax' }])
  await page.reload()
  await expect(page.getByText('Welcome, Alex')).toBeVisible()
  hold=true
  await page.evaluate(() => window.dispatchEvent(new Event('online')))
  await expect.poll(() => waiting).toBe(true)
  await page.evaluate(() => { const channel = new BroadcastChannel('identity-session'); channel.postMessage({ csrf:'csrf-alex', signedOut:true }); channel.close() })
  await expect(page.locator('input[name="username"]')).toBeVisible()
  release?.()
  await expect(page.getByText('Welcome, Alex')).toHaveCount(0)
 } finally { release?.(); await context.close() }
})
