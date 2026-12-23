import { expect, test } from '@playwright/test'
import { resolve } from 'node:path'
import { build } from 'vite'
import react from '@vitejs/plugin-react'
import { launchBrowser } from './browser'
import { buildIdentityApp, identityOrigin, openIdentityApp } from './identity-app'

test('same-address devices, scoped revocation and paginated audit', async ({ playwright }) => {
  const built = await build({ configFile: false, plugins: [react()], logLevel: 'silent', define: { 'import.meta.env.VITE_APP_ORIGIN': JSON.stringify('https://leases.example.invalid'), 'import.meta.env.VITE_TURNSTILE_SITE_KEY': JSON.stringify('synthetic-site-key') }, build: { write: false, rolldownOptions: { input: resolve('tests/e2e/devices-fixture.tsx'), output: { format: 'iife' } } } })
  const bundle = Array.isArray(built) ? built[0] : built
  if (!('output' in bundle)) throw new Error('missing bundle')
  const js = bundle.output.find(item => item.type === 'chunk' && item.isEntry)
  if (!js || js.type !== 'chunk') throw new Error('missing entry')
  const browser = await launchBrowser(playwright.chromium, {})
  try {
    for (const scope of ['single', 'all'] as const) {
      const context = await browser.newContext({ serviceWorkers: 'block' })
      let active = ['phone', 'laptop']; const requests: string[] = []
      await context.route('**/*', async route => {
        const request = route.request(), url = new URL(request.url())
        if (url.pathname === '/app.js') return route.fulfill({ contentType: 'text/javascript', body: js.code })
        if (url.pathname.endsWith('/devices') && request.method() === 'GET') return route.fulfill({ json: { devices: active.map(device_id => ({ device_id, label: 'Phone', linked_at: '2026-12-16T14:00:00Z' })) } })
        if (url.pathname.endsWith('/sign-out')) {
          requests.push(request.postData() ?? '')
          active = url.pathname.includes('/phone/') ? active.filter(id => id !== 'phone') : []
          return route.fulfill({ status: 204 })
        }
        if (url.pathname.endsWith('/sign-in-events')) {
          const next = url.searchParams.get('cursor')
          return route.fulfill({ json: { events: next ? [{ event_id: '2', stay_id: null, occurred_at: '2026-12-16T13:00:00Z', source_ip: '192.0.2.10', outcome: 'throttled' }] : [{ event_id: '1', stay_id: 'stay-101', occurred_at: '2026-12-16T14:00:00Z', source_ip: '192.0.2.10', outcome: 'denied' }], next_cursor: next ? null : 'next' } })
        }
        return route.fulfill({ contentType: 'text/html; charset=utf-8', body: '<div id="root"></div><script src="/app.js"></script>' })
      })
      const page = await context.newPage(); await page.goto('https://leases.example.invalid/')
      await expect(page.getByRole('listitem').filter({ hasText: 'Phone' })).toHaveCount(2)
      await expect(page.getByText(/denied/)).toBeVisible()
      await page.getByRole('button', { name: 'Load more' }).click()
      await expect(page.getByText(/throttled.*No stay/)).toBeVisible()
      if (scope === 'single') await page.getByRole('listitem').filter({ hasText: 'Phone' }).first().getByRole('button', { name: 'Sign out device' }).click()
      else await page.getByRole('button', { name: 'Sign out all devices' }).click()
      await page.getByRole('button', { name: 'Confirm' }).click()
      await expect.poll(() => active.length).toBe(scope === 'single' ? 1 : 0)
      await expect(page.getByRole('listitem').filter({ hasText: 'Phone' })).toHaveCount(scope === 'single' ? 1 : 0)
      expect(JSON.parse(requests[0])).toEqual(scope === 'single' ? { expected_stay_id: 'stay-101' } : { expected_stay_id: 'stay-101', scope: 'all' })
      await context.close()
    }
  } finally { await browser.close() }
})

test('offline device revocation preserves other sessions and permits unchanged-password reconnect', async ({ playwright }) => {
  const files = await buildIdentityApp()
  const browser = await launchBrowser(playwright.chromium, {})
  const username = (unit: string) => `PROP001-DEP${unit}`
  const password = 'synthetic-current-password'

  try {
    for (const scope of ['single', 'all'] as const) {
      const sessions = new Map<string, { unit: string; greeting: string; device: string }>()
      const devices = new Map<string, { device_id: string; label: string; linked_at: string }[]>([
        ['101', [
          { device_id: 'offline-phone', label: 'Offline phone', linked_at: '2026-12-16T13:00:00Z' },
          { device_id: 'laptop', label: 'Laptop', linked_at: '2026-12-16T13:05:00Z' },
        ]],
        ['102', [{ device_id: 'unit-102-phone', label: 'Unit 102 phone', linked_at: '2026-12-16T13:10:00Z' }]],
      ])
      sessions.set('offline-phone-session', { unit: '101', greeting: 'Alex', device: 'offline-phone' })
      sessions.set('laptop-session', { unit: '101', greeting: 'Alex', device: 'laptop' })
      sessions.set('unit-102-session', { unit: '102', greeting: 'Lee', device: 'unit-102-phone' })
      let nextSession = 0

      const sessionId = (cookie: string | undefined) => cookie?.split(';').map(value => value.trim()).find(value => value.startsWith('__Host-session='))?.slice('__Host-session='.length)
      const respond = async (request: import('@playwright/test').Request, role: 'admin' | 'unit') => {
        const path = new URL(request.url()).pathname
        if (path.endsWith('/auth/context')) return { status: 200, body: { csrf_token: 'synthetic-csrf' } }
        if (path.endsWith('/auth/session')) {
          if (role === 'admin') return { status: 200, body: { role: 'admin', csrf_token: 'synthetic-csrf' } }
          const current = sessions.get(sessionId(request.headers()['cookie']) ?? '')
          return current ? { status: 200, body: { role: 'unit', csrf_token: 'synthetic-csrf', username: username(current.unit), greeting: current.greeting } } : { status: 401, body: { code: 'session_required' } }
        }
        if (role === 'admin') {
          if (path.endsWith('/authenticator')) return { status: 200, body: { generation: 1, remaining_codes: 10 } }
          if (path.endsWith('/admin/session/activity')) return { status: 200, body: { idle_expires_at: '2026-12-16T15:00:00Z', server_time: '2026-12-16T14:00:00Z' } }
          if (path.endsWith('/admin/properties')) return { status: 200, body: [{ property_id: 'p', name: 'House' }] }
          if (path.endsWith('/admin/properties/p')) return { status: 200, body: { property_id: 'p', units: [{ unit_id: '101', unit_number: 101 }, { unit_id: '102', unit_number: 102 }] } }
          const unit = path.includes('/units/102/') ? '102' : '101'
          if (path.endsWith('/access')) return { status: 200, body: { unit_id: unit, username: username(unit), has_password: true, credential_version: 1, occupancy_status: 'occupied', active_stay_id: `stay-${unit}`, today: '2026-12-16' } }
          if (path.endsWith('/history')) return { status: 200, body: { unit_id: unit, periods: [{ stay_id: `stay-${unit}`, move_out_date: null }] } }
          if (path.endsWith('/devices') && request.method() === 'GET') return { status: 200, body: { devices: devices.get(unit) ?? [] } }
          if (path.endsWith('/sign-in-events')) return { status: 200, body: { events: [
            { event_id: 'denied-1', stay_id: `stay-${unit}`, occurred_at: '2026-12-16T14:00:00Z', source_ip: '192.0.2.10', outcome: 'denied' },
            { event_id: 'throttled-1', stay_id: null, occurred_at: '2026-12-16T14:01:00Z', source_ip: '192.0.2.10', outcome: 'throttled' },
          ], next_cursor: null } }
          if (path.includes('/admin/units/') && path.endsWith('/sign-out')) {
            const parts = path.split('/')
            const selectedUnit = parts[5]
            const device = parts[7] === 'sign-out' ? undefined : parts[7]
            const current = devices.get(selectedUnit) ?? []
            const removed = device ? current.filter(item => item.device_id === device) : current
            devices.set(selectedUnit, device ? current.filter(item => item.device_id !== device) : [])
            for (const [id, value] of sessions) if (value.unit === selectedUnit && (!device || removed.some(item => item.device_id === value.device))) sessions.delete(id)
            return { status: 204 }
          }
          return { status: 204 }
        }
        if (path.endsWith('/auth/unit/sign-in')) {
          const fields = request.postDataJSON() as { username: string; password: string }
          const unit = fields.username === username('101') ? '101' : fields.username === username('102') ? '102' : ''
          if (!unit || fields.password !== password) return { status: 401, body: { code: 'invalid_credentials' } }
          const created = `reconnected-session-${++nextSession}`
          const greeting = unit === '101' ? 'Alex' : 'Lee'
          sessions.set(created, { unit, greeting, device: `reconnected-${nextSession}` })
          devices.set(unit, [...(devices.get(unit) ?? []), { device_id: `reconnected-${nextSession}`, label: 'Reconnected device', linked_at: '2026-12-16T14:20:00Z' }])
          return { status: 200, headers: { 'Set-Cookie': `__Host-session=${created}; Path=/; Max-Age=7200; Secure; HttpOnly; SameSite=Lax` }, body: { role: 'unit', csrf_token: 'synthetic-csrf', username: username(unit), greeting } }
        }
        if (path.endsWith('/unit/me')) {
          const current = sessions.get(sessionId(request.headers()['cookie']) ?? '')
          return current ? { status: 200, body: { username: username(current.unit), greeting: current.greeting } } : { status: 401, body: { code: 'session_required' } }
        }
        if (path.endsWith('/auth/sign-out')) {
          const id = sessionId(request.headers()['cookie'])
          if (id) sessions.delete(id)
          return { status: 204, headers: { 'Set-Cookie': '__Host-session=; Path=/; Max-Age=0; Expires=Thu, 01 Jan 1970 00:00:00 GMT; Secure; HttpOnly; SameSite=Lax' } }
        }
        return { status: 204 }
      }

      const owner = await openIdentityApp(browser, files, '/admin', request => respond(request, 'admin'))
      const openUnit = async (unit: string, id: string) => {
        const client = await openIdentityApp(browser, files, '/unit', request => respond(request, 'unit'))
        await client.context.addCookies([{ name: '__Host-session', value: id, url: identityOrigin, secure: true, httpOnly: true, sameSite: 'Lax' }])
        await client.page.reload()
        await expect(client.page.getByText(`Welcome, ${unit === '102' ? 'Lee' : 'Alex'}`)).toBeVisible()
        return client
      }
      const offlinePhone = await openUnit('101', 'offline-phone-session')
      const laptop = await openUnit('101', 'laptop-session')
      const unit102 = await openUnit('102', 'unit-102-session')
      try {
        await owner.page.getByLabel('Property').selectOption('p')
        await owner.page.getByRole('combobox', { name: 'Unit', exact: true }).selectOption('101')
        await expect(owner.page.getByRole('listitem').filter({ hasText: 'Offline phone' })).toBeVisible()
        await expect(owner.page.getByRole('listitem').filter({ hasText: 'Laptop' })).toBeVisible()
        await expect(owner.page.getByText(/denied/)).toBeVisible()
        await expect(owner.page.getByText(/throttled.*No stay/)).toBeVisible()

        if (scope === 'single') {
          const device = owner.page.getByRole('listitem').filter({ hasText: 'Offline phone' })
          await device.getByRole('button', { name: 'Sign out device' }).click()
        } else {
          await owner.page.getByRole('button', { name: 'Sign out all devices' }).click()
        }
        await owner.page.getByRole('alert').getByRole('button', { name: 'Confirm', exact: true }).click()
        await expect(owner.page.getByRole('listitem').filter({ hasText: 'Offline phone' })).toHaveCount(0)
        if (scope === 'single') {
          await expect(owner.page.getByRole('listitem').filter({ hasText: 'Laptop' })).toBeVisible()
          await offlinePhone.page.reload()
          await offlinePhone.page.locator('input[name="username"]').waitFor({ state: 'visible' })
          await expect(laptop.page.getByRole('heading', { name: username('101') })).toBeVisible()
        } else {
          await expect(owner.page.getByRole('listitem').filter({ hasText: 'Laptop' })).toHaveCount(0)
          await offlinePhone.page.reload()
          await offlinePhone.page.locator('input[name="username"]').waitFor({ state: 'visible' })
          await laptop.page.reload()
          await laptop.page.locator('input[name="username"]').waitFor({ state: 'visible' })
        }

        for (const client of scope === 'single' ? [offlinePhone] : [offlinePhone, laptop]) {
          await client.page.locator('input[name="username"]').fill(username('101'))
          await client.page.locator('input[name="password"]').fill(password)
          const login = client.page.waitForResponse(response => new URL(response.url()).pathname.endsWith('/auth/unit/sign-in'))
          await client.page.locator('form button[type="submit"]').click()
          expect((await login).status()).toBe(200)
          await expect(client.page.getByRole('heading', { name: username('101') })).toBeVisible()
        }
        await expect(unit102.page.getByRole('heading', { name: username('102') })).toBeVisible()
        await expect(owner.page.getByRole('heading', { name: 'Administrator', exact: true })).toBeVisible()
      } finally {
        await owner.context.close()
        await offlinePhone.context.close()
        await laptop.context.close()
        await unit102.context.close()
      }
    }
  } finally { await browser.close() }
})
