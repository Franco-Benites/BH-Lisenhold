import { expect, test } from '@playwright/test'
import { resolve } from 'node:path'
import { build } from 'vite'
import react from '@vitejs/plugin-react'
import { launchBrowser } from './browser'
import { buildIdentityApp, identityOrigin, openIdentityApp } from './identity-app'

test('manual reveal, copy failure and help keep secrets out of the conversation', async ({ playwright }) => {
 const built=await build({configFile:false,plugins:[react()],logLevel:'silent',define:{'import.meta.env.VITE_APP_ORIGIN':JSON.stringify('https://leases.example.invalid'),'import.meta.env.VITE_TURNSTILE_SITE_KEY':JSON.stringify('test'),'import.meta.env.VITE_OWNER_WHATSAPP':JSON.stringify('15551234567')},build:{write:false,rolldownOptions:{input:resolve('tests/e2e/unit-help-fixture.tsx'),output:{format:'iife'}}}})
 const bundle=Array.isArray(built)?built[0]:built; if(!('output' in bundle))throw new Error('missing bundle'); const js=bundle.output.find(item=>item.type==='chunk' && item.isEntry); if(!js || js.type!=='chunk')throw new Error('missing entry')
 const browser=await launchBrowser(playwright.chromium,{}); const context=await browser.newContext({serviceWorkers:'block'}); let calls=0; let hold = false; let release: (() => void) | undefined; let received = false
 try { await context.route('**/*',async route=>{const path=new URL(route.request().url()).pathname;if(path==='/app.js')return route.fulfill({contentType:'text/javascript',body:js.code});if(path.endsWith('/password/reveal')){calls++;if (hold) { received = true; await new Promise<void>(done => { release = done }) };return route.fulfill({json:{unit_id:path.includes('/101/')?'101':'102',password:'synthetic-current'}})}return route.fulfill({contentType:'text/html',body:'<div id="root"></div><script src="/app.js"></script>'})}); const page=await context.newPage();await page.goto('https://leases.example.invalid/');expect(calls).toBe(0);await expect(page.getByText('synthetic-current')).toHaveCount(0);await page.getByRole('button',{name:'Show'}).click();await expect(page.getByText('synthetic-current')).toBeVisible();await page.getByRole('button',{name:'Hide'}).click();await expect(page.getByText('synthetic-current')).toHaveCount(0);await page.evaluate(()=>Object.defineProperty(navigator,'clipboard',{value:{writeText:(value:string)=>{(window as unknown as {copied:string}).copied=value; return Promise.resolve()}},configurable:true}));await page.getByRole('button',{name:'Copy'}).click();await expect(page.getByText('Password copied.')).toBeVisible();expect(await page.evaluate(()=>(window as unknown as {copied:string}).copied)).toBe('synthetic-current');await page.evaluate(()=>Object.defineProperty(navigator,'clipboard',{value:{writeText:()=>Promise.reject(new Error('denied'))},configurable:true}));await page.getByRole('button',{name:'Copy'}).click();await expect(page.getByText('Unable to copy password.')).toBeVisible();await expect(page.getByRole('link',{name:'Contact the owner for sign-in help'})).toHaveAttribute('href','https://wa.me/15551234567'); hold = true; await page.getByRole('button',{name:'Show'}).click(); await expect.poll(() => received).toBe(true); await page.getByRole('button',{name:'Switch'}).click(); release?.(); await expect(page.getByText('synthetic-current')).toHaveCount(0)
 } finally {await context.close();await browser.close()}
})

test('one manual resend supports two sign-ins, preserves the linked phone and stay, and rejects a replaced password', async ({ playwright }) => {
 const files = await buildIdentityApp()
 const browser = await launchBrowser(playwright.chromium, {})
 const sessions = new Set<string>()
 const signIns: { username: string; password: string }[] = []
 const currentPassword = 'synthetic-current-password'
  const replacedPassword = 'synthetic-previous-password'
 const unitState = { unitId: '101', username: 'PROP001-DEP101', stayId: 'stay-101', moveInDate: '2026-12-01' }
 let nextSession = 0
 let revealRequests = 0
 const sessionId = (cookie: string | undefined) => cookie?.split(';').map(value => value.trim()).find(value => value.startsWith('__Host-session='))?.slice('__Host-session='.length)
 const respond = async (request: import('@playwright/test').Request) => {
  const path = new URL(request.url()).pathname
  const id = sessionId(request.headers()['cookie'])
  if (path.endsWith('/auth/context')) return { status: 200, body: { csrf_token: 'synthetic-csrf' } }
  if (path.endsWith('/auth/session')) return sessions.has(id ?? '')
   ? { status: 200, body: { role: 'unit', csrf_token: 'synthetic-csrf', username: unitState.username, greeting: 'Alex' } }
   : { status: 401, body: { code: 'session_required' } }
  if (path.endsWith('/auth/unit/sign-in')) {
   const fields = request.postDataJSON() as { username: string; password: string }
   signIns.push(fields)
   if (fields.username !== unitState.username || fields.password !== currentPassword) return { status: 401, body: { code: 'invalid_credentials' } }
   const created = `unit-session-${++nextSession}`
   sessions.add(created)
   return { status: 200, headers: { 'Set-Cookie': `__Host-session=${created}; Path=/; Max-Age=7200; Secure; HttpOnly; SameSite=Lax` }, body: { role: 'unit', csrf_token: 'synthetic-csrf', username: unitState.username, greeting: 'Alex' } }
  }
  if (path.endsWith('/auth/sign-out')) {
   if (id) sessions.delete(id)
   return { status: 204, headers: { 'Set-Cookie': '__Host-session=; Path=/; Max-Age=0; Expires=Thu, 01 Jan 1970 00:00:00 GMT; Secure; HttpOnly; SameSite=Lax' } }
  }
  if (path.endsWith('/unit/me')) return sessions.has(id ?? '')
   ? { status: 200, body: { username: unitState.username, greeting: 'Alex' } }
   : { status: 401, body: { code: 'session_required' } }
  if (path.endsWith('/password/reveal')) { revealRequests += 1; return { status: 403, body: { code: 'forbidden' } } }
  return { status: 204 }
 }
 try {
  const phone = await openIdentityApp(browser, files, '/unit', respond)
  const signedOutBrowser = await openIdentityApp(browser, files, '/unit', respond)
  try {
   await phone.page.locator('input[name="username"]').waitFor({ state: 'visible' })
   const phoneLogin = phone.page.waitForResponse(response => new URL(response.url()).pathname.endsWith('/auth/unit/sign-in'))
   const phoneView = phone.page.waitForResponse(response => new URL(response.url()).pathname.endsWith('/unit/me'))
   await phone.page.locator('input[name="username"]').fill(unitState.username)
   await phone.page.locator('input[name="password"]').fill(currentPassword)
   await phone.page.locator('form button[type="submit"]').click()
   expect((await phoneLogin).status()).toBe(200)
   expect(await (await phoneView).json()).toEqual({ username: unitState.username, greeting: 'Alex' })
   await expect(phone.page.getByRole('heading', { name: unitState.username })).toBeVisible()
   const linkedPhoneSession = (await phone.context.cookies(identityOrigin)).find(cookie => cookie.name === '__Host-session')?.value
   expect(linkedPhoneSession).toBeTruthy()

   await signedOutBrowser.page.locator('input[name="username"]').waitFor({ state: 'visible' })
   expect((await signedOutBrowser.context.cookies(identityOrigin)).some(cookie => cookie.name === '__Host-session')).toBe(false)
   const help = signedOutBrowser.page.getByRole('link', { name: 'Contact the owner for sign-in help' })
   await expect(help).toHaveAttribute('href', 'https://wa.me/15551234567')
   expect((await help.getAttribute('href'))).not.toContain(unitState.username)

   // Simulate the administrator manually sharing the verified current password once.
   const firstBrowserLogin = signedOutBrowser.page.waitForResponse(response => new URL(response.url()).pathname.endsWith('/auth/unit/sign-in'))
   const firstBrowserView = signedOutBrowser.page.waitForResponse(response => new URL(response.url()).pathname.endsWith('/unit/me'))
   await signedOutBrowser.page.locator('input[name="username"]').fill(unitState.username)
   await signedOutBrowser.page.locator('input[name="password"]').fill(currentPassword)
   await signedOutBrowser.page.locator('form button[type="submit"]').click()
   expect((await firstBrowserLogin).status()).toBe(200)
   expect(await (await firstBrowserView).json()).toEqual({ username: unitState.username, greeting: 'Alex' })
   await expect(signedOutBrowser.page.getByRole('heading', { name: unitState.username })).toBeVisible()

   const signOut = signedOutBrowser.page.waitForResponse(response => new URL(response.url()).pathname.endsWith('/auth/sign-out'))
   await signedOutBrowser.page.getByRole('button', { name: 'Sign out' }).click()
   await signOut
   await signedOutBrowser.page.locator('input[name="username"]').waitFor({ state: 'visible' })
   const secondBrowserLogin = signedOutBrowser.page.waitForResponse(response => new URL(response.url()).pathname.endsWith('/auth/unit/sign-in'))
   const secondBrowserView = signedOutBrowser.page.waitForResponse(response => new URL(response.url()).pathname.endsWith('/unit/me'))
   await signedOutBrowser.page.locator('input[name="username"]').fill(unitState.username)
   await signedOutBrowser.page.locator('input[name="password"]').fill(currentPassword)
   await signedOutBrowser.page.locator('form button[type="submit"]').click()
   expect((await secondBrowserLogin).status()).toBe(200)
   expect(await (await secondBrowserView).json()).toEqual({ username: unitState.username, greeting: 'Alex' })
   await expect(signedOutBrowser.page.getByRole('heading', { name: unitState.username })).toBeVisible()

   expect(signIns).toEqual([
    { username: unitState.username, password: currentPassword, turnstile_token: 'synthetic-widget-proof' },
    { username: unitState.username, password: currentPassword, turnstile_token: 'synthetic-widget-proof' },
    { username: unitState.username, password: currentPassword, turnstile_token: 'synthetic-widget-proof' },
   ])
   expect((await phone.context.cookies(identityOrigin)).find(cookie => cookie.name === '__Host-session')?.value).toBe(linkedPhoneSession)
   await expect(phone.page.getByRole('heading', { name: unitState.username })).toBeVisible()
   expect(unitState).toEqual({ unitId: '101', username: 'PROP001-DEP101', stayId: 'stay-101', moveInDate: '2026-12-01' })
   expect(revealRequests).toBe(0)

   const directReveal = await signedOutBrowser.page.evaluate(async () => {
    const response = await fetch('/api/v1/admin/units/101/password/reveal', { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': 'synthetic-csrf' }, body: JSON.stringify({ expected_version: 1 }) })
    return { status: response.status, body: await response.text() }
   })
   expect(directReveal.status).toBe(403)
   expect(directReveal.body).not.toContain(currentPassword)
   expect(revealRequests).toBe(1)

   await signedOutBrowser.page.getByRole('button', { name: 'Sign out' }).click()
   await signedOutBrowser.page.locator('input[name="username"]').waitFor({ state: 'visible' })
   const replacedCredentialAttempt = signedOutBrowser.page.waitForResponse(response => new URL(response.url()).pathname.endsWith('/auth/unit/sign-in'))
   await signedOutBrowser.page.locator('input[name="username"]').fill(unitState.username)
   await signedOutBrowser.page.locator('input[name="password"]').fill(replacedPassword)
   await signedOutBrowser.page.locator('form button[type="submit"]').click()
   expect((await replacedCredentialAttempt).status()).toBe(401)
   await expect(signedOutBrowser.page.getByRole('alert')).toBeVisible()
   expect((await signedOutBrowser.context.cookies(identityOrigin)).some(cookie => cookie.name === '__Host-session')).toBe(false)
   expect(signIns[3]).toEqual({ username: unitState.username, password: replacedPassword, turnstile_token: 'synthetic-widget-proof' })
  } finally {
   await phone.context.close()
   await signedOutBrowser.context.close()
  }
 } finally { await browser.close() }
})

test('handover revokes the former occupant and the successor can use unit sign-in help', async ({ playwright }) => {
 const files = await buildIdentityApp()
 const browser = await launchBrowser(playwright.chromium, {})
 const unitUsername = 'PROP001-DEP101'
 const sessions = new Map<string, string>()
 let currentPassword = 'synthetic-former-password'
 let credentialVersion = 1
 let activeStay: string | null = 'stay-101'
 let activeOccupant = 'Alex'
 let formerDeparture: string | null = null
 let nextSession = 0

 const sessionId = (cookie: string | undefined) => cookie?.split(';').map(value => value.trim()).find(value => value.startsWith('__Host-session='))?.slice('__Host-session='.length)
 const sessionResponse = (request: import('@playwright/test').Request) => {
  const occupant = sessions.get(sessionId(request.headers()['cookie']) ?? '')
  return occupant
   ? { status: 200, body: { role: 'unit', csrf_token: 'synthetic-csrf', username: unitUsername, greeting: occupant } }
   : { status: 401, body: { code: 'session_required' } }
 }
 const respond = async (request: import('@playwright/test').Request, role: 'admin' | 'unit') => {
  const path = new URL(request.url()).pathname
  if (path.endsWith('/auth/context')) return { status: 200, body: { csrf_token: 'synthetic-csrf' } }
  if (path.endsWith('/auth/session')) return role === 'admin'
   ? { status: 200, body: { role: 'admin', csrf_token: 'synthetic-csrf' } }
   : sessionResponse(request)
  if (role === 'admin') {
   if (path.endsWith('/authenticator')) return { status: 200, body: { generation: 1, remaining_codes: 10 } }
   if (path.endsWith('/admin/session/activity')) return { status: 200, body: { idle_expires_at: '2026-12-16T15:00:00Z', server_time: '2026-12-16T14:00:00Z' } }
   if (path.endsWith('/admin/properties')) return { status: 200, body: [{ property_id: 'p', name: 'House' }] }
   if (path.endsWith('/admin/properties/p')) return { status: 200, body: { property_id: 'p', units: [{ unit_id: '101', unit_number: 101 }] } }
   if (path.endsWith('/admin/units/101/access')) return { status: 200, body: { unit_id: '101', username: unitUsername, has_password: true, credential_version: credentialVersion, occupancy_status: activeStay ? 'occupied' : 'vacant', active_stay_id: activeStay, today: '2026-12-16' } }
   if (path.endsWith('/admin/units/101/history')) return { status: 200, body: { unit_id: '101', periods: [{ stay_id: 'stay-101', move_out_date: formerDeparture }, ...(activeStay && activeStay !== 'stay-101' ? [{ stay_id: activeStay, move_out_date: null }] : [])] } }
   if (path.endsWith('/admin/units/101/stays/stay-101/close')) {
    const command = request.postDataJSON() as { expected_version: number; new_password: string; confirm_end: boolean; move_out_date?: string }
    if (command.expected_version !== credentialVersion || command.confirm_end !== true || !command.new_password) return { status: 409, body: { code: 'stale_credential' } }
    currentPassword = command.new_password
    formerDeparture = command.move_out_date ?? '2026-12-16'
    activeStay = null
    activeOccupant = ''
    credentialVersion += 1
    sessions.clear()
    return { status: 200, body: {} }
   }
   if (path.endsWith('/admin/units/101/password')) {
    const command = request.postDataJSON() as { expected_version: number; new_password: string; occupant_name: string; move_in_date: string }
    if (activeStay || command.expected_version !== credentialVersion) return { status: 409, body: { code: 'stale_credential' } }
    currentPassword = command.new_password
    activeStay = 'stay-102'
    activeOccupant = command.occupant_name
    credentialVersion += 1
    return { status: 200, body: {} }
   }
   if (path.endsWith('/admin/units/101/devices')) return { status: 200, body: { devices: [] } }
   if (path.endsWith('/admin/units/101/sign-in-events')) return { status: 200, body: { events: [], next_cursor: null } }
   return { status: 204 }
  }
  if (path.endsWith('/auth/unit/sign-in')) {
   const fields = request.postDataJSON() as { username: string; password: string }
   if (fields.username !== unitUsername || fields.password !== currentPassword) return { status: 401, body: { code: 'invalid_credentials' } }
   const created = `unit-session-${++nextSession}`
   sessions.set(created, activeOccupant)
   return { status: 200, headers: { 'Set-Cookie': `__Host-session=${created}; Path=/; Max-Age=7200; Secure; HttpOnly; SameSite=Lax` }, body: { role: 'unit', csrf_token: 'synthetic-csrf', username: unitUsername, greeting: activeOccupant } }
  }
  if (path.endsWith('/auth/sign-out')) {
   const id = sessionId(request.headers()['cookie'])
   if (id) sessions.delete(id)
   return { status: 204, headers: { 'Set-Cookie': '__Host-session=; Path=/; Max-Age=0; Expires=Thu, 01 Jan 1970 00:00:00 GMT; Secure; HttpOnly; SameSite=Lax' } }
  }
  if (path.endsWith('/unit/me')) {
   const occupant = sessions.get(sessionId(request.headers()['cookie']) ?? '')
   return occupant ? { status: 200, body: { username: unitUsername, greeting: occupant } } : { status: 401, body: { code: 'session_required' } }
  }
  return { status: 204 }
 }

 try {
  const owner = await openIdentityApp(browser, files, '/admin', request => respond(request, 'admin'))
  const formerOccupant = await openIdentityApp(browser, files, '/unit', request => respond(request, 'unit'))
  const successor = await openIdentityApp(browser, files, '/unit', request => respond(request, 'unit'))
  try {
   await owner.page.getByLabel('Property').selectOption('p')
   await owner.page.getByRole('combobox', { name: 'Unit', exact: true }).selectOption('101')
   await expect(owner.page.getByText(`${unitUsername} — Occupied`)).toBeVisible()

   await formerOccupant.page.locator('input[name="username"]').fill(unitUsername)
   await formerOccupant.page.locator('input[name="password"]').fill(currentPassword)
   const formerLogin = formerOccupant.page.waitForResponse(response => new URL(response.url()).pathname.endsWith('/auth/unit/sign-in'))
   await formerOccupant.page.locator('form button[type="submit"]').click()
   expect((await formerLogin).status()).toBe(200)
   await expect(formerOccupant.page.getByRole('heading', { name: unitUsername })).toBeVisible()

   await owner.page.getByLabel('End stay').check()
   await owner.page.getByLabel('New password').fill('synthetic-transition-password')
   await owner.page.getByRole('button', { name: 'Confirm', exact: true }).click()
   await expect(owner.page.getByText(`${unitUsername} — Vacant`)).toBeVisible()
   await expect(owner.page.getByLabel('Occupant name')).toHaveValue('')

   await owner.page.getByLabel('Occupant name').fill('Sam')
   await owner.page.getByLabel('New password').fill('synthetic-successor-password')
   await owner.page.getByRole('button', { name: 'Confirm', exact: true }).click()
   await expect(owner.page.getByText(`${unitUsername} — Occupied`)).toBeVisible()

   await formerOccupant.page.reload()
   await formerOccupant.page.locator('input[name="username"]').waitFor({ state: 'visible' })
   await formerOccupant.page.locator('input[name="username"]').fill(unitUsername)
   await formerOccupant.page.locator('input[name="password"]').fill('synthetic-former-password')
   const rejectedFormerLogin = formerOccupant.page.waitForResponse(response => new URL(response.url()).pathname.endsWith('/auth/unit/sign-in'))
   await formerOccupant.page.locator('form button[type="submit"]').click()
   expect((await rejectedFormerLogin).status()).toBe(401)

   const help = successor.page.getByRole('link', { name: 'Contact the owner for sign-in help' })
   await expect(help).toHaveAttribute('href', 'https://wa.me/15551234567')
   expect((await help.getAttribute('href'))).not.toContain(unitUsername)
   await successor.page.locator('input[name="username"]').fill(unitUsername)
   await successor.page.locator('input[name="password"]').fill('synthetic-successor-password')
   const successorLogin = successor.page.waitForResponse(response => new URL(response.url()).pathname.endsWith('/auth/unit/sign-in'))
   const successorView = successor.page.waitForResponse(response => new URL(response.url()).pathname.endsWith('/unit/me'))
   await successor.page.locator('form button[type="submit"]').click()
   expect((await successorLogin).status()).toBe(200)
   expect(await (await successorView).json()).toEqual({ username: unitUsername, greeting: 'Sam' })
   await expect(successor.page.getByText('Sam')).toBeVisible()
  } finally {
   await owner.context.close()
   await formerOccupant.context.close()
   await successor.context.close()
  }
 } finally { await browser.close() }
})

