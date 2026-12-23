import { expect, test } from '@playwright/test'
import { resolve } from 'node:path'
import { build } from 'vite'
import { launchBrowser } from './browser'
import { buildIdentityApp, identityOrigin, openIdentityApp } from './identity-app'

test('lost closure reply reloads history once and never replays', async ({ playwright }) => {
  const built = await build({ configFile: false, logLevel: 'silent', define: { 'import.meta.env.VITE_APP_ORIGIN': JSON.stringify('https://leases.example.invalid'), 'import.meta.env.VITE_TURNSTILE_SITE_KEY': JSON.stringify('synthetic-site-key') }, build: { write: false, rolldownOptions: { input: resolve('tests/e2e/handover-fixture.tsx'), output: { format: 'iife' } } } })
  const bundle = Array.isArray(built) ? built[0] : built
  if (!('output' in bundle)) throw new Error('missing bundle')
  const js = bundle.output.find(item => item.type === 'chunk' && item.isEntry)
  if (!js || js.type !== 'chunk') throw new Error('missing entry')
  const browser = await launchBrowser(playwright.chromium, {})
  const context = await browser.newContext({ serviceWorkers: 'block' })
  let vacant = false, writes = 0, historyFails = false
  await context.route('**/*', async route => {
    const url = new URL(route.request().url())
    if (url.pathname === '/app.js') return route.fulfill({ contentType: 'text/javascript', body: js.code })
    if (url.pathname === '/fixture/history') return route.fulfill(historyFails ? { status: 503 } : { json: [{ stay_id: 'stay-1', move_out_date: vacant ? '2026-12-16' : null }] })
    if (url.pathname.endsWith('/access')) return route.fulfill({ json: { unit_id: 'unit-101', username: 'PROP001-DEP101', has_password: true, credential_version: vacant ? 2 : 1, occupancy_status: vacant ? 'vacant' : 'occupied', active_stay_id: vacant ? null : 'stay-1', today: '2026-12-16' } })
    if (url.pathname.endsWith('/close')) { writes++; vacant = true; historyFails = true; return route.abort('failed') }
    return route.fulfill({ contentType: 'text/html; charset=utf-8', body: '<div id="root"></div><script src="/app.js"></script>' })
  })
  const page = await context.newPage(); await page.goto('https://leases.example.invalid/')
  await page.getByLabel('End stay').check(); await page.getByLabel('New password').fill('synthetic-new-password'); await page.getByRole('button', { name: 'Confirm' }).click()
  await expect(page.getByText('Unable to confirm the current state. Retry the reads.')).toBeVisible()
  expect(writes).toBe(1); historyFails = false; await page.getByRole('button', { name: 'Retry reads' }).click()
  await expect(page.getByText('PROP001-DEP101 — Vacant')).toBeVisible(); expect(writes).toBe(1)
  await context.close(); await browser.close()
})

test('vacant password can be deferred or assigned with a trimmed arrival', async ({ playwright }) => {
  test.setTimeout(30000)
  const files = await buildIdentityApp(), browser = await launchBrowser(playwright.chromium, {})
  try {
    const units = new Map<string, { has_password: boolean; credential_version: number; occupancy_status: 'vacant' | 'occupied'; active_stay_id: string | null }>([
      ['101', { has_password: false, credential_version: 0, occupancy_status: 'vacant', active_stay_id: null }],
      ['102', { has_password: false, credential_version: 0, occupancy_status: 'vacant', active_stay_id: null }],
    ])
    const assignments: Array<{ unit: string; body: Record<string, unknown> }> = []
    const { context, page } = await openIdentityApp(browser, files, '/admin', async request => {
      const path = new URL(request.url()).pathname
      if (path.endsWith('/auth/session')) return { status: 200, body: { role: 'admin', csrf_token: 'csrf' } }
      if (path.endsWith('/authenticator')) return { status: 200, body: { generation: 1, remaining_codes: 10 } }
      if (path.endsWith('/admin/session/activity')) return { status: 200, body: { idle_expires_at: '2026-12-16T15:00:00Z', server_time: '2026-12-16T14:00:00Z' } }
      if (path.endsWith('/admin/properties')) return { status: 200, body: [{ property_id: 'p', name: 'House' }] }
      if (path.endsWith('/admin/properties/p')) return { status: 200, body: { property_id: 'p', units: [{ unit_id: '101', unit_number: 101 }, { unit_id: '102', unit_number: 102 }] } }
      const unit = path.includes('/units/102/') ? '102' : '101'
      const state = units.get(unit)!
      if (path.endsWith('/access')) return { status: 200, body: { unit_id: unit, username: `PROP001-DEP${unit}`, ...state, today: '2026-12-16' } }
      if (path.endsWith('/history')) return { status: 200, body: { unit_id: unit, periods: state.active_stay_id ? [{ stay_id: state.active_stay_id, move_out_date: null }] : null } }
      if (path.endsWith('/password')) {
        const body = JSON.parse(request.postData() ?? '{}') as Record<string, unknown>
        assignments.push({ unit, body })
        const stay = typeof body.occupant_name === 'string' ? `stay-${unit}` : null
        units.set(unit, { has_password: true, credential_version: state.credential_version + 1, occupancy_status: stay ? 'occupied' : 'vacant', active_stay_id: stay })
        return { status: 200, body: {} }
      }
      if (path.endsWith('/devices')) return { status: 200, body: { devices: [] } }
      if (path.endsWith('/sign-in-events')) return { status: 200, body: { events: [], next_cursor: null } }
      return { status: 204 }
    })
    await page.getByLabel('Property').selectOption('p')
    await page.getByRole('combobox', { name: 'Unit', exact: true }).selectOption('101')
    await page.getByLabel('New password').fill('synthetic-password-101')
    await page.locator('form').getByRole('button', { name: 'Confirm' }).click()
    await expect(page.getByRole('heading', { name: 'Current password' })).toBeVisible()
    await expect(page.getByText('PROP001-DEP101 — Vacant')).toBeVisible()
    expect(assignments[0]).toEqual({ unit: '101', body: { expected_version: 0, new_password: 'synthetic-password-101' } })

    await page.getByRole('combobox', { name: 'Unit', exact: true }).selectOption('102')
    await page.getByLabel('Occupant name').fill('  Sam  ')
    await expect(page.getByLabel('Arrival')).toHaveValue('2026-12-16')
    await page.getByLabel('New password').fill('synthetic-password-102')
    await page.locator('form').getByRole('button', { name: 'Confirm' }).click()
    await expect(page.getByText('PROP001-DEP102 — Occupied')).toBeVisible()
    expect(assignments[1]).toEqual({ unit: '102', body: { expected_version: 0, new_password: 'synthetic-password-102', occupant_name: 'Sam', move_in_date: '2026-12-16' } })
    await context.close()
  } finally { await browser.close() }
})

test('invalid and cancelled changes preserve the stay; a blank-name replacement stays vacant', async ({ playwright }) => {
  const files = await buildIdentityApp()
  const browser = await launchBrowser(playwright.chromium, {})
  const writes: string[] = []
  let occupied = true
  let version = 1
  let currentPassword = 'synthetic-current-password'
  let departure: string | null = null
  let devices = ['phone', 'laptop']
  const username = 'PROP001-DEP101'
  const respond = async (request: import('@playwright/test').Request) => {
    const path = new URL(request.url()).pathname
    if (path.endsWith('/auth/context')) return { status: 200, body: { csrf_token: 'synthetic-csrf' } }
    if (path.endsWith('/auth/session')) return { status: 200, body: { role: 'admin', csrf_token: 'synthetic-csrf' } }
    if (path.endsWith('/authenticator')) return { status: 200, body: { generation: 1, remaining_codes: 10 } }
    if (path.endsWith('/admin/session/activity')) return { status: 200, body: { idle_expires_at: '2026-12-16T15:00:00Z', server_time: '2026-12-16T14:00:00Z' } }
    if (path.endsWith('/admin/properties')) return { status: 200, body: [{ property_id: 'p', name: 'House' }] }
    if (path.endsWith('/admin/properties/p')) return { status: 200, body: { property_id: 'p', units: [{ unit_id: '101', unit_number: 101 }] } }
    if (path.endsWith('/admin/units/101/access')) return { status: 200, body: { unit_id: '101', username, has_password: true, credential_version: version, occupancy_status: occupied ? 'occupied' : 'vacant', active_stay_id: occupied ? 'stay-101' : null, today: '2026-12-16' } }
    if (path.endsWith('/admin/units/101/history')) return { status: 200, body: { unit_id: '101', periods: [{ stay_id: 'stay-101', move_out_date: departure }] } }
    if (path.endsWith('/admin/units/101/devices')) return { status: 200, body: { devices: devices.map(device_id => ({ device_id, label: device_id, linked_at: '2026-12-16T13:00:00Z' })) } }
    if (path.endsWith('/admin/units/101/sign-in-events')) return { status: 200, body: { events: [], next_cursor: null } }
    if (path.endsWith('/admin/units/101/password')) {
      const command = request.postDataJSON() as { expected_version: number; new_password: string; occupant_name?: string; move_in_date?: string }
      if (occupied) return { status: 422, body: { code: command.occupant_name ? 'combined_handover' : 'closure_required' } }
      if (command.expected_version !== version) return { status: 409, body: { code: 'stale_credential' } }
      writes.push('blank-name-replacement')
      currentPassword = command.new_password
      version += 1
      return { status: 200, body: {} }
    }
    if (path.endsWith('/admin/units/101/stays/stay-101/close')) {
      const command = request.postDataJSON() as { expected_version: number; new_password: string; confirm_end: boolean; move_out_date?: string }
      if (!occupied || command.expected_version !== version) return { status: 409, body: { code: 'stale_stay' } }
      if (command.new_password === currentPassword) return { status: 422, body: { code: 'password_unchanged' } }
      writes.push('closure')
      currentPassword = command.new_password
      departure = command.move_out_date ?? '2026-12-16'
      occupied = false
      version += 1
      devices = []
      return { status: 200, body: {} }
    }
    return { status: 204 }
  }

  try {
    const owner = await openIdentityApp(browser, files, '/admin', respond)
    try {
      await owner.page.getByLabel('Property').selectOption('p')
      await owner.page.getByRole('combobox', { name: 'Unit', exact: true }).selectOption('101')
      await expect(owner.page.getByText(`${username} — Occupied`)).toBeVisible()
      const direct = await owner.page.evaluate(async () => {
        const result = []
        for (const body of [
          { expected_version: 1, new_password: 'synthetic-next-password' },
          { expected_version: 1, new_password: 'synthetic-next-password', occupant_name: 'Sam', move_in_date: '2026-12-16' },
        ]) {
          const response = await fetch('/api/v1/admin/units/101/password', { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': 'synthetic-csrf' }, body: JSON.stringify(body) })
          result.push({ status: response.status, body: await response.text() })
        }
        return result
      })
      expect(direct.map(item => item.status)).toEqual([422, 422])
      expect(direct.every(item => !item.body.includes('synthetic-next-password'))).toBe(true)
      expect(occupied).toBe(true)
      expect(version).toBe(1)
      expect(devices).toEqual(['phone', 'laptop'])
      expect(writes).toEqual([])

      await owner.page.getByLabel('End stay').check()
      await owner.page.getByLabel('New password').fill(currentPassword)
      await owner.page.getByRole('button', { name: 'Confirm', exact: true }).click()
      await expect(owner.page.getByRole('alert').filter({ hasText: 'Choose a password that has not been used for this unit.' })).toBeVisible()
      await owner.page.getByRole('button', { name: 'Cancel', exact: true }).click()
      await expect(owner.page.getByRole('button', { name: 'Manage unit password' })).toBeVisible()
      await expect(owner.page.getByRole('listitem').filter({ hasText: 'phone' })).toBeVisible()
      expect(occupied).toBe(true)
      expect(version).toBe(1)
      expect(writes).toEqual([])

      await owner.page.getByRole('button', { name: 'Manage unit password' }).click()
      await owner.page.getByLabel('End stay').check()
      await owner.page.getByLabel('New password').fill('synthetic-closure-password')
      await owner.page.getByRole('button', { name: 'Confirm', exact: true }).click()
      await expect(owner.page.getByText(`${username} — Vacant`)).toBeVisible()
      await expect(owner.page.getByLabel('Occupant name')).toHaveValue('')
      await owner.page.getByLabel('New password').fill('synthetic-vacant-replacement')
      await owner.page.getByRole('button', { name: 'Confirm', exact: true }).click()
      await expect(owner.page.getByText(`${username} — Vacant`)).toBeVisible()
      expect(writes).toEqual(['closure', 'blank-name-replacement'])
      expect(version).toBe(3)
      expect(departure).toBe('2026-12-16')
      expect(occupied).toBe(false)
      await expect(owner.page.getByLabel('Occupant name')).toHaveValue('')
    } finally { await owner.context.close() }
  } finally { await browser.close() }
})

test('handover dates are inclusive and retired passwords stay scoped to one unit', async ({ playwright }) => {
  const files = await buildIdentityApp()
  const browser = await launchBrowser(playwright.chromium, {})
  type Stay = { stay_id: string; occupant_name: string; move_in_date: string; move_out_date: string | null }
  type UnitState = { version: number; currentPassword: string; usedPasswords: string[]; stays: Stay[] }
  const states = new Map<string, UnitState>([
    ['101', { version: 1, currentPassword: 'synthetic-A', usedPasswords: ['synthetic-A'], stays: [{ stay_id: 'stay-101', occupant_name: 'Alex', move_in_date: '2026-12-01', move_out_date: null }] }],
    ['102', { version: 1, currentPassword: 'synthetic-D', usedPasswords: ['synthetic-D'], stays: [{ stay_id: 'stay-102', occupant_name: 'Lee', move_in_date: '2026-12-01', move_out_date: null }] }],
  ])
  const accepted: Array<{ unit: string; operation: string; body: Record<string, unknown> }> = []
  const username = (unit: string) => `PROP001-DEP${unit}`
  const activeStay = (state: UnitState) => state.stays.find(stay => stay.move_out_date === null) ?? null
  const respond = async (request: import('@playwright/test').Request) => {
    const path = new URL(request.url()).pathname
    if (path.endsWith('/auth/context')) return { status: 200, body: { csrf_token: 'synthetic-csrf' } }
    if (path.endsWith('/auth/session')) return { status: 200, body: { role: 'admin', csrf_token: 'synthetic-csrf' } }
    if (path.endsWith('/authenticator')) return { status: 200, body: { generation: 1, remaining_codes: 10 } }
    if (path.endsWith('/admin/session/activity')) return { status: 200, body: { idle_expires_at: '2026-12-16T15:00:00Z', server_time: '2026-12-16T14:00:00Z' } }
    if (path.endsWith('/admin/properties')) return { status: 200, body: [{ property_id: 'p', name: 'House' }] }
    if (path.endsWith('/admin/properties/p')) return { status: 200, body: { property_id: 'p', units: [{ unit_id: '101', unit_number: 101 }, { unit_id: '102', unit_number: 102 }] } }
    const unit = path.includes('/units/102/') ? '102' : '101'
    const state = states.get(unit)!
    const open = activeStay(state)
    if (path.endsWith('/access')) return { status: 200, body: { unit_id: unit, username: username(unit), has_password: true, credential_version: state.version, occupancy_status: open ? 'occupied' : 'vacant', active_stay_id: open?.stay_id ?? null, today: '2026-12-16' } }
    if (path.endsWith('/history')) return { status: 200, body: { unit_id: unit, periods: state.stays.map(stay => ({ stay_id: stay.stay_id, move_out_date: stay.move_out_date })) } }
    if (path.endsWith('/devices')) return { status: 200, body: { devices: [] } }
    if (path.endsWith('/sign-in-events')) return { status: 200, body: { events: [], next_cursor: null } }
    if (path.endsWith('/stays/stay-101/close') || path.endsWith('/stays/stay-102/close')) {
      const command = request.postDataJSON() as { expected_version: number; new_password: string; confirm_end: boolean; move_out_date: string }
      const stay = activeStay(state)
      if (!stay || command.expected_version !== state.version || !command.confirm_end) return { status: 409, body: { code: 'stale_stay' } }
      if (command.move_out_date < stay.move_in_date || command.move_out_date > '2026-12-16') return { status: 422, body: { code: 'invalid_stay_date' } }
      if (state.usedPasswords.includes(command.new_password)) return { status: 422, body: { code: 'password_reused' } }
      stay.move_out_date = command.move_out_date
      state.currentPassword = command.new_password
      state.usedPasswords.push(command.new_password)
      state.version += 1
      accepted.push({ unit, operation: 'close', body: command })
      return { status: 200, body: {} }
    }
    if (path.endsWith('/password')) {
      const command = request.postDataJSON() as { expected_version: number; new_password: string; occupant_name?: string; move_in_date?: string }
      if (activeStay(state)) return { status: 422, body: { code: command.occupant_name ? 'combined_handover' : 'closure_required' } }
      if (command.expected_version !== state.version) return { status: 409, body: { code: 'stale_credential' } }
      if (state.usedPasswords.includes(command.new_password)) return { status: 422, body: { code: 'password_reused' } }
      if (command.occupant_name) {
        const previousDeparture = [...state.stays].reverse().find(stay => stay.move_out_date)?.move_out_date
        if (!command.move_in_date || (previousDeparture && command.move_in_date < previousDeparture) || command.move_in_date > '2026-12-16') return { status: 422, body: { code: 'invalid_stay_date' } }
        state.stays.push({ stay_id: `stay-${unit}-successor`, occupant_name: command.occupant_name, move_in_date: command.move_in_date, move_out_date: null })
      }
      state.currentPassword = command.new_password
      state.usedPasswords.push(command.new_password)
      state.version += 1
      accepted.push({ unit, operation: 'assign', body: command })
      return { status: 200, body: {} }
    }
    return { status: 204 }
  }

  try {
    const owner = await openIdentityApp(browser, files, '/admin', respond)
    try {
      await owner.page.getByLabel('Property').selectOption('p')
      await owner.page.getByRole('combobox', { name: 'Unit', exact: true }).selectOption('101')
      await owner.page.getByLabel('End stay').check()
      await expect(owner.page.getByLabel('Departure')).toHaveValue('2026-12-16')

      const invalidDepartures = await owner.page.evaluate(async () => Promise.all(['2026-11-30', '2026-12-17'].map(async move_out_date => {
        const response = await fetch('/api/v1/admin/units/101/stays/stay-101/close', { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': 'synthetic-csrf' }, body: JSON.stringify({ expected_version: 1, new_password: 'synthetic-B', confirm_end: true, move_out_date }) })
        return response.status
      })))
      expect(invalidDepartures).toEqual([422, 422])
      expect(activeStay(states.get('101')!)?.move_out_date).toBeNull()
      expect(states.get('101')!.version).toBe(1)

      await owner.page.getByLabel('Departure').fill('2026-12-12')
      await owner.page.getByLabel('New password').fill('synthetic-B')
      await owner.page.getByRole('button', { name: 'Confirm', exact: true }).click()
      await expect(owner.page.getByText(`${username('101')} — Vacant`)).toBeVisible()
      expect(states.get('101')!.stays[0].move_out_date).toBe('2026-12-12')

      await owner.page.getByLabel('Occupant name').fill('Sam')
      await expect(owner.page.getByLabel('Arrival')).toHaveValue('2026-12-16')
      await owner.page.getByLabel('Arrival').fill('2026-12-11')
      await owner.page.getByLabel('New password').fill('synthetic-C')
      await owner.page.getByRole('button', { name: 'Confirm', exact: true }).click()
      await expect(owner.page.getByRole('alert').filter({ hasText: 'Check the password and date.' })).toBeVisible()
      expect(activeStay(states.get('101')!)?.stay_id).toBeUndefined()
      expect(states.get('101')!.currentPassword).toBe('synthetic-B')

      await owner.page.getByLabel('Arrival').fill('2026-12-12')
      await owner.page.getByLabel('New password').fill('synthetic-A')
      await owner.page.getByRole('button', { name: 'Confirm', exact: true }).click()
      await expect(owner.page.getByRole('alert').filter({ hasText: 'Choose a password that has not been used for this unit.' })).toBeVisible()
      expect(activeStay(states.get('101')!)?.stay_id).toBeUndefined()
      expect(states.get('101')!.currentPassword).toBe('synthetic-B')

      await owner.page.getByLabel('New password').fill('synthetic-C')
      await owner.page.getByRole('button', { name: 'Confirm', exact: true }).click()
      await expect(owner.page.getByText(`${username('101')} — Occupied`)).toBeVisible()
      expect(activeStay(states.get('101')!)?.move_in_date).toBe('2026-12-12')

      await owner.page.getByRole('combobox', { name: 'Unit', exact: true }).selectOption('102')
      await expect(owner.page.getByText(`${username('102')} — Occupied`)).toBeVisible()
      await owner.page.getByLabel('End stay').check()
      await owner.page.getByLabel('Departure').fill('2026-12-01')
      await owner.page.getByLabel('New password').fill('synthetic-E')
      await owner.page.getByRole('button', { name: 'Confirm', exact: true }).click()
      await expect(owner.page.getByText(`${username('102')} — Vacant`)).toBeVisible()
      await owner.page.getByLabel('Occupant name').fill('Sam')
      await expect(owner.page.getByLabel('Arrival')).toHaveValue('2026-12-16')
      await owner.page.getByLabel('Arrival').fill('2026-12-05')
      await owner.page.getByLabel('New password').fill('synthetic-A')
      await owner.page.getByRole('button', { name: 'Confirm', exact: true }).click()
      await expect(owner.page.getByText(`${username('102')} — Occupied`)).toBeVisible()
      expect(activeStay(states.get('102')!)?.move_in_date).toBe('2026-12-05')
      expect(states.get('101')!.currentPassword).toBe('synthetic-C')
      expect(states.get('102')!.currentPassword).toBe('synthetic-A')
      expect(accepted.map(item => `${item.unit}:${item.operation}`)).toEqual(['101:close', '101:assign', '102:close', '102:assign'])
    } finally { await owner.context.close() }
  } finally { await browser.close() }
})

test('closing a stay revokes connected and offline clients, preserves unit 102 and blocks vacant sign-in', async ({ playwright }) => {
  const files = await buildIdentityApp()
  const browser = await launchBrowser(playwright.chromium, {})
  const username = (unit: string) => `PROP001-DEP${unit}`
  const sessions = new Map<string, { unit: string; greeting: string; device: string }>([
    ['phone-session', { unit: '101', greeting: 'Alex', device: 'phone' }],
    ['laptop-session', { unit: '101', greeting: 'Alex', device: 'laptop' }],
    ['unit-102-session', { unit: '102', greeting: 'Lee', device: 'unit-102-phone' }],
  ])
  const devices = new Map<string, { device_id: string; label: string; linked_at: string }[]>([
    ['101', [
      { device_id: 'phone', label: 'Phone', linked_at: '2026-12-16T13:00:00Z' },
      { device_id: 'laptop', label: 'Laptop', linked_at: '2026-12-16T13:05:00Z' },
    ]],
    ['102', [{ device_id: 'unit-102-phone', label: 'Unit 102 phone', linked_at: '2026-12-16T13:10:00Z' }]],
  ])
  let active101 = true
  let currentPassword101 = 'synthetic-former-password'
  let version101 = 1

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
      if (path.endsWith('/admin/units/101/access')) return { status: 200, body: { unit_id: '101', username: username('101'), has_password: true, credential_version: version101, occupancy_status: active101 ? 'occupied' : 'vacant', active_stay_id: active101 ? 'stay-101' : null, today: '2026-12-16' } }
      if (path.endsWith('/admin/units/101/history')) return { status: 200, body: { unit_id: '101', periods: [{ stay_id: 'stay-101', move_out_date: active101 ? null : '2026-12-16' }] } }
      if (path.endsWith('/admin/units/101/devices')) return { status: 200, body: { devices: devices.get('101') ?? [] } }
      if (path.endsWith('/admin/units/101/sign-in-events')) return { status: 200, body: { events: [], next_cursor: null } }
      if (path.endsWith('/admin/units/101/stays/stay-101/close')) {
        const command = request.postDataJSON() as { expected_version: number; new_password: string; confirm_end: boolean; move_out_date: string }
        if (command.expected_version !== version101 || !command.confirm_end) return { status: 409, body: { code: 'stale_stay' } }
        currentPassword101 = command.new_password
        active101 = false
        version101 += 1
        devices.set('101', [])
        for (const [id, current] of sessions) if (current.unit === '101') sessions.delete(id)
        return { status: 200, body: {} }
      }
      if (path.endsWith('/admin/units/102/access')) return { status: 200, body: { unit_id: '102', username: username('102'), has_password: true, credential_version: 1, occupancy_status: 'occupied', active_stay_id: 'stay-102', today: '2026-12-16' } }
      if (path.endsWith('/admin/units/102/history')) return { status: 200, body: { unit_id: '102', periods: [{ stay_id: 'stay-102', move_out_date: null }] } }
      if (path.endsWith('/admin/units/102/devices')) return { status: 200, body: { devices: devices.get('102') ?? [] } }
      if (path.endsWith('/admin/units/102/sign-in-events')) return { status: 200, body: { events: [], next_cursor: null } }
      return { status: 204 }
    }
    if (path.endsWith('/auth/unit/sign-in')) {
      const fields = request.postDataJSON() as { username: string; password: string }
      if (fields.username === username('101') && (!active101 || fields.password !== currentPassword101)) return { status: 401, body: { code: 'invalid_credentials' } }
      return { status: 401, body: { code: 'invalid_credentials' } }
    }
    if (path.endsWith('/unit/me')) {
      const current = sessions.get(sessionId(request.headers()['cookie']) ?? '')
      return current ? { status: 200, body: { username: username(current.unit), greeting: current.greeting } } : { status: 401, body: { code: 'session_required' } }
    }
    return { status: 204 }
  }

  const openSignedInUnit = async (unit: string, id: string) => {
    const client = await openIdentityApp(browser, files, '/unit', request => respond(request, 'unit'))
    await client.context.addCookies([{ name: '__Host-session', value: id, url: identityOrigin, secure: true, httpOnly: true, sameSite: 'Lax' }])
    await client.page.reload()
    await expect(client.page.getByText(`Welcome, ${unit === '102' ? 'Lee' : 'Alex'}`)).toBeVisible()
    return client
  }

  try {
    const owner = await openIdentityApp(browser, files, '/admin', request => respond(request, 'admin'))
    const phone = await openSignedInUnit('101', 'phone-session')
    const laptop = await openSignedInUnit('101', 'laptop-session')
    const unit102 = await openSignedInUnit('102', 'unit-102-session')
    try {
      await owner.page.getByLabel('Property').selectOption('p')
      await owner.page.getByRole('combobox', { name: 'Unit', exact: true }).selectOption('101')
      await expect(owner.page.getByText(`${username('101')} — Occupied`)).toBeVisible()
      await expect(owner.page.getByRole('listitem').filter({ hasText: 'Phone' })).toBeVisible()
      await expect(owner.page.getByRole('listitem').filter({ hasText: 'Laptop' })).toBeVisible()
      await phone.context.setOffline(true)

      await owner.page.getByLabel('End stay').check()
      await owner.page.getByLabel('New password').fill('synthetic-closure-password')
      await owner.page.getByRole('button', { name: 'Confirm', exact: true }).click()
      await expect(owner.page.getByText(`${username('101')} — Vacant`)).toBeVisible()
      await expect(owner.page.getByText('No signed-in devices.')).toBeVisible()

      for (const formerClient of [phone, laptop]) {
        if (formerClient === phone) await phone.context.setOffline(false)
        const sessionCheck = formerClient.page.waitForResponse(response => new URL(response.url()).pathname.endsWith('/auth/session'))
        await formerClient.page.reload()
        expect((await sessionCheck).status()).toBe(401)
        await formerClient.page.locator('input[name="username"]').waitFor({ state: 'visible' })
        for (const oldPassword of ['synthetic-former-password', 'synthetic-closure-password']) {
          await formerClient.page.locator('input[name="username"]').fill(username('101'))
          await formerClient.page.locator('input[name="password"]').fill(oldPassword)
          const login = formerClient.page.waitForResponse(response => new URL(response.url()).pathname.endsWith('/auth/unit/sign-in'))
          await formerClient.page.locator('form button[type="submit"]').click()
          expect((await login).status()).toBe(401)
          await expect(formerClient.page.getByRole('alert')).toBeVisible()
        }
      }
      await expect(unit102.page.getByRole('heading', { name: username('102') })).toBeVisible()
      await expect(owner.page.getByRole('heading', { name: 'Administrator', exact: true })).toBeVisible()
      expect([...sessions.values()].filter(current => current.unit === '101')).toHaveLength(0)
      expect([...sessions.values()].filter(current => current.unit === '102')).toHaveLength(1)
    } finally {
      await owner.context.close()
      await phone.context.close()
      await laptop.context.close()
      await unit102.context.close()
    }
  } finally { await browser.close() }
})

test('deferred 101 and blank first assignment to 102 stay vacant until Alex is assigned', async ({ playwright }) => {
  const files = await buildIdentityApp()
  const browser = await launchBrowser(playwright.chromium, {})
  type UnitState = { version: number; password: string | null; activeStay: string | null; stays: Array<{ stay_id: string; occupant_name: string; move_in_date: string; move_out_date: string | null }> }
  const states = new Map<string, UnitState>([
    ['101', { version: 0, password: null, activeStay: null, stays: [] }],
    ['102', { version: 0, password: null, activeStay: null, stays: [] }],
  ])
  const sessions = new Map<string, string>()
  let nextSession = 0
  const username = (unit: string) => `PROP001-DEP${unit}`
  const respond = async (request: import('@playwright/test').Request, role: 'admin' | 'unit') => {
    const path = new URL(request.url()).pathname
    if (path.endsWith('/auth/context')) return { status: 200, body: { csrf_token: 'synthetic-csrf' } }
    if (path.endsWith('/auth/session')) {
      if (role === 'admin') return { status: 200, body: { role: 'admin', csrf_token: 'synthetic-csrf' } }
      const id = request.headers()['cookie']?.split(';').map(value => value.trim()).find(value => value.startsWith('__Host-session='))?.slice('__Host-session='.length)
      const unit = sessions.get(id ?? '')
      return unit ? { status: 200, body: { role: 'unit', csrf_token: 'synthetic-csrf', username: username(unit), greeting: 'Alex' } } : { status: 401, body: { code: 'session_required' } }
    }
    if (role === 'admin') {
      if (path.endsWith('/authenticator')) return { status: 200, body: { generation: 1, remaining_codes: 10 } }
      if (path.endsWith('/admin/session/activity')) return { status: 200, body: { idle_expires_at: '2026-12-16T15:00:00Z', server_time: '2026-12-16T14:00:00Z' } }
      if (path.endsWith('/admin/properties')) return { status: 200, body: [{ property_id: 'p', name: 'House' }] }
      if (path.endsWith('/admin/properties/p')) return { status: 200, body: { property_id: 'p', units: [{ unit_id: '101', unit_number: 101 }, { unit_id: '102', unit_number: 102 }] } }
      const unit = path.includes('/units/102/') ? '102' : '101'
      const state = states.get(unit)!
      if (path.endsWith('/access')) return { status: 200, body: { unit_id: unit, username: username(unit), has_password: state.password !== null, credential_version: state.version, occupancy_status: state.activeStay ? 'occupied' : 'vacant', active_stay_id: state.activeStay, today: '2026-12-16' } }
      if (path.endsWith('/history')) return { status: 200, body: { unit_id: unit, periods: state.stays.map(stay => ({ stay_id: stay.stay_id, move_out_date: stay.move_out_date })) } }
      if (path.endsWith('/devices')) return { status: 200, body: { devices: [] } }
      if (path.endsWith('/sign-in-events')) return { status: 200, body: { events: [], next_cursor: null } }
      if (path.endsWith('/password/reveal')) return state.password === null ? { status: 409, body: { code: 'password_unset' } } : { status: 200, body: { unit_id: unit, password: state.password } }
      if (path.endsWith('/password')) {
        const command = request.postDataJSON() as { expected_version: number; new_password: string; occupant_name?: string; move_in_date?: string }
        if (command.expected_version !== state.version || state.activeStay) return { status: 409, body: { code: 'stale_credential' } }
        state.password = command.new_password
        state.version += 1
        if (command.occupant_name) {
          state.activeStay = `stay-${unit}-first`
          state.stays.push({ stay_id: state.activeStay, occupant_name: command.occupant_name, move_in_date: command.move_in_date ?? '2026-12-16', move_out_date: null })
        }
        return { status: 200, body: {} }
      }
      return { status: 204 }
    }
    if (path.endsWith('/auth/unit/sign-in')) {
      const fields = request.postDataJSON() as { username: string; password: string }
      const unit = fields.username === username('101') ? '101' : fields.username === username('102') ? '102' : ''
      const state = unit ? states.get(unit)! : null
      if (!state?.activeStay || state.password !== fields.password) return { status: 401, body: { code: 'invalid_credentials' } }
      const id = `unit-session-${++nextSession}`
      sessions.set(id, unit)
      return { status: 200, headers: { 'Set-Cookie': `__Host-session=${id}; Path=/; Max-Age=7200; Secure; HttpOnly; SameSite=Lax` }, body: { role: 'unit', csrf_token: 'synthetic-csrf', username: username(unit), greeting: 'Alex' } }
    }
    if (path.endsWith('/unit/me')) {
      const id = request.headers()['cookie']?.split(';').map(value => value.trim()).find(value => value.startsWith('__Host-session='))?.slice('__Host-session='.length)
      const unit = sessions.get(id ?? '')
      return unit ? { status: 200, body: { username: username(unit), greeting: 'Alex' } } : { status: 401, body: { code: 'session_required' } }
    }
    return { status: 204 }
  }

  try {
    const owner = await openIdentityApp(browser, files, '/admin', request => respond(request, 'admin'))
    const unit101 = await openIdentityApp(browser, files, '/unit', request => respond(request, 'unit'))
    const unit102 = await openIdentityApp(browser, files, '/unit', request => respond(request, 'unit'))
    try {
      await owner.page.getByLabel('Property').selectOption('p')
      await owner.page.getByRole('combobox', { name: 'Unit', exact: true }).selectOption('101')
      await expect(owner.page.getByText(`${username('101')} — Vacant`)).toBeVisible()
      await expect(owner.page.getByRole('button', { name: 'Show', exact: true })).toHaveCount(0)
      await owner.page.getByRole('button', { name: 'Cancel', exact: true }).click()
      await expect(owner.page.getByRole('button', { name: 'Set unit password' })).toBeVisible()
      expect(states.get('101')).toEqual({ version: 0, password: null, activeStay: null, stays: [] })

      await owner.page.getByRole('combobox', { name: 'Unit', exact: true }).selectOption('102')
      await owner.page.getByLabel('New password').fill('synthetic-102-first')
      await owner.page.getByRole('button', { name: 'Confirm', exact: true }).click()
      await expect(owner.page.getByText(`${username('102')} — Vacant`)).toBeVisible()
      expect(states.get('102')).toEqual({ version: 1, password: 'synthetic-102-first', activeStay: null, stays: [] })

      await unit102.page.locator('input[name="username"]').fill(username('102'))
      await unit102.page.locator('input[name="password"]').fill('synthetic-102-first')
      const vacantLogin = unit102.page.waitForResponse(response => new URL(response.url()).pathname.endsWith('/auth/unit/sign-in'))
      await unit102.page.locator('form button[type="submit"]').click()
      expect((await vacantLogin).status()).toBe(401)
      await expect(unit102.page.getByRole('alert')).toBeVisible()
      expect(sessions.size).toBe(0)

      await owner.page.getByRole('combobox', { name: 'Unit', exact: true }).selectOption('101')
      await owner.page.getByLabel('Occupant name').fill('Alex')
      await expect(owner.page.getByLabel('Arrival')).toHaveValue('2026-12-16')
      await owner.page.getByLabel('New password').fill('synthetic-101-first')
      await owner.page.getByRole('button', { name: 'Confirm', exact: true }).click()
      await expect(owner.page.getByText(`${username('101')} — Occupied`)).toBeVisible()
      expect(states.get('101')?.stays).toEqual([{ stay_id: 'stay-101-first', occupant_name: 'Alex', move_in_date: '2026-12-16', move_out_date: null }])
      expect(states.get('102')?.stays).toEqual([])

      await unit101.page.locator('input[name="username"]').fill(username('101'))
      await unit101.page.locator('input[name="password"]').fill('synthetic-101-first')
      const firstStayLogin = unit101.page.waitForResponse(response => new URL(response.url()).pathname.endsWith('/auth/unit/sign-in'))
      const currentView = unit101.page.waitForResponse(response => new URL(response.url()).pathname.endsWith('/unit/me'))
      await unit101.page.locator('form button[type="submit"]').click()
      expect((await firstStayLogin).status()).toBe(200)
      expect(await (await currentView).json()).toEqual({ username: username('101'), greeting: 'Alex' })
      expect([...sessions.values()]).toEqual(['101'])
      await expect(owner.page.getByText(`${username('101')} — Occupied`)).toBeVisible()
    } finally {
      await owner.context.close()
      await unit101.context.close()
      await unit102.context.close()
    }
  } finally { await browser.close() }
})



