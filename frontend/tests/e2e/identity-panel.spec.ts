import { expect, test } from '@playwright/test'
import { buildIdentityApp, openIdentityApp } from './identity-app'
import { launchBrowser } from './browser'

test('owner controls share selection and discard private views', async ({ playwright }) => {
  test.setTimeout(30000)
  const files = await buildIdentityApp(), browser = await launchBrowser(playwright.chromium, {})
  try {
    let releaseDevices!: () => void
    const devicesPending = new Promise<void>(resolve => { releaseDevices = resolve })
    let releaseEvents!: () => void
    const eventsPending = new Promise<void>(resolve => { releaseEvents = resolve })
    let releasePassword!: () => void
    const passwordPending = new Promise<void>(resolve => { releasePassword = resolve })
    let releaseClose!: () => void
    const closePending = new Promise<void>(resolve => { releaseClose = resolve })
    let activityCalls = 0
    let passwordAssignments = 0
    let deviceRequests = 0, eventRequests = 0, revealRequests = 0, closeAttempts = 0, accessRequests = 0
    let signedOutDevice = false
    let closed = false
    const { context, page } = await openIdentityApp(browser, files, '/admin', async request => {
      const path = new URL(request.url()).pathname
      if (path.endsWith('/admin/session/activity')) {
        activityCalls += 1
        return { status: 200, body: { idle_expires_at: '2026-12-16T15:00:00Z', server_time: '2026-12-16T14:00:00Z' } }
      }
      if (path.endsWith('/auth/session')) return { status: 200, body: { role: 'admin', csrf_token: 'csrf' } }
      if (path.endsWith('/authenticator')) return { status: 200, body: { generation: 1, remaining_codes: 10 } }
      if (path.endsWith('/admin/properties')) return { status: 200, body: [{ property_id: 'p', name: 'House' }] }
      if (path.endsWith('/admin/properties/p')) return { status: 200, body: { property_id: 'p', units: [{ unit_id: '101', unit_number: 101 }, { unit_id: '102', unit_number: 102 }] } }
      const unit = path.includes('/units/102/') ? '102' : '101'
      if (path.endsWith('/access')) { accessRequests += 1; return { status: 200, body: { unit_id: unit, username: `UNIT-${unit}`, has_password: unit === '101', credential_version: closed && unit === '101' ? 2 : unit === '101' ? 1 : 0, occupancy_status: unit === '102' || closed ? 'vacant' : 'occupied', active_stay_id: unit === '102' || closed ? null : `stay-${unit}`, today: '2026-12-16' } } }
      if (path.endsWith('/password')) { passwordAssignments += 1; return { status: 200, body: {} } }
      if (path.endsWith('/history')) return { status: 200, body: { unit_id: unit, periods: unit === '102' ? null : [{ stay_id: `stay-${unit}`, move_out_date: closed ? '2026-12-16' : null }] } }
      if (path.endsWith('/close')) { closeAttempts += 1; if (closeAttempts === 1) return { status: 422, body: { code: 'invalid_request' } }; await closePending; closed = true; return { status: 200, body: {} } }
      if (path.endsWith('/devices/device-101/sign-out')) { signedOutDevice = true; return { status: 204, body: {} } }
      if (path.endsWith('/devices')) { deviceRequests += 1; if (unit === '101' && deviceRequests === 1) return { status: 503, body: {} }; if (unit === '101') await devicesPending; return { status: 200, body: { devices: signedOutDevice && unit === '101' ? [] : [{ device_id: `device-${unit}`, label: `Phone ${unit}`, linked_at: '2026-12-16T14:00:00Z' }] } } }
      if (path.endsWith('/sign-in-events')) { eventRequests += 1; if (unit === '101' && eventRequests === 1) return { status: 503, body: {} }; if (unit === '101') await eventsPending; return { status: 200, body: { events: [{ event_id: unit, stay_id: `stay-${unit}`, occurred_at: '2026-12-16T14:00:00Z', source_ip: '192.0.2.1', outcome: `event-${unit}` }], next_cursor: null } } }
      if (path.endsWith('/password/reveal')) { revealRequests += 1; if (revealRequests === 1) { await passwordPending; return { status: 503, body: {} } } return { status: 200, body: { unit_id: unit, password: `secret-${unit}` } } }
      return { status: 204 }
    })
    await page.getByLabel('Property').selectOption('p')
    await page.getByRole('combobox', { name: 'Unit', exact: true }).selectOption('101', { timeout: 5000 })
    await expect.poll(() => activityCalls).toBe(1)
    await expect(page.getByText('UNIT-101 — Occupied')).toBeVisible()
    await expect(page.getByRole('alert').filter({ hasText: 'Could not load devices.' })).toBeVisible()
    await page.getByRole('button', { name: 'Retry devices' }).click()
    await expect(page.getByRole('status').filter({ hasText: 'Loading devices' })).toBeVisible()
    await expect(page.getByRole('alert').filter({ hasText: 'Could not load sign-in history.' })).toBeVisible()
    await page.getByRole('button', { name: 'Retry sign-in history' }).click()
    await expect(page.getByRole('status').filter({ hasText: 'Loading sign-in history' })).toBeVisible()
    releaseDevices()
    releaseEvents()
    await expect(page.getByText(/Phone 101/)).toBeVisible()
    await expect(page.getByText(/event-101/)).toBeVisible()
    const accessBeforeSignOut = accessRequests
    const signOut = page.getByRole('button', { name: 'Sign out device' })
    await signOut.focus()
    await page.keyboard.press('Enter')
    await page.getByRole('alert').getByRole('button', { name: 'Cancel' }).click()
    await expect(signOut).toBeFocused()
    await signOut.click()
    await page.getByRole('alert').getByRole('button', { name: 'Confirm', exact: true }).click()
    await expect(page.getByRole('heading', { name: 'Signed-in devices' })).toBeFocused()
    await expect(page.getByText('No signed-in devices.')).toBeVisible()
    await expect.poll(() => accessRequests).toBe(accessBeforeSignOut + 1)
    await page.getByRole('button', { name: 'Show', exact: true }).focus()
    await page.keyboard.press('Enter')
    await expect(page.getByRole('status').filter({ hasText: 'Retrieving password' })).toBeVisible()
    releasePassword()
    await expect(page.getByRole('status').filter({ hasText: 'Unable to retrieve password' })).toBeVisible()
    await page.getByRole('button', { name: 'Show', exact: true }).click()
    await expect(page.getByText('secret-101')).toBeVisible()
    await page.getByLabel('End stay').check()
    await page.getByLabel('New password').fill('new-synthetic-password')
    await page.getByRole('button', { name: 'Confirm', exact: true }).click()
    await expect(page.getByRole('alert').filter({ hasText: 'Check the password and date.' })).toBeVisible()
    await page.getByRole('button', { name: 'Confirm', exact: true }).click()
    await expect(page.getByRole('status').filter({ hasText: 'Saving unit access' })).toBeVisible()
    await expect(page.getByRole('button', { name: 'Cancel', exact: true })).toBeDisabled()
    releaseClose()
    await expect(page.getByText('UNIT-101 — Vacant')).toBeVisible()
    await expect(page.getByText('secret-101')).toHaveCount(0)
    await page.getByRole('combobox', { name: 'Unit', exact: true }).selectOption('102')
    await expect(page.getByText('UNIT-102 — Vacant')).toBeVisible()
    await expect(page.getByLabel('Occupant name')).toBeVisible()
    await expect(page.getByText(/Phone 102/)).toBeVisible()
    await expect(page.getByText(/event-102/)).toBeVisible()
    await expect(page.getByText(/secret-101|Phone 101|event-101/)).toHaveCount(0)
    await expect(page.getByRole('button', { name: 'Show', exact: true })).toHaveCount(0)
    await page.locator('form').getByRole('button', { name: 'Cancel', exact: true }).click()
    await expect(page.getByRole('button', { name: 'Set unit password' })).toBeVisible()
    expect(passwordAssignments).toBe(0)
    await page.getByRole('button', { name: 'Set unit password' }).click()
    await expect(page.getByLabel('Occupant name')).toBeVisible()
    expect(activityCalls).toBe(2)
    await context.close()
  } finally { await browser.close() }
})

test('current password is removed when the owner session expires', async ({ playwright }) => {
  const files = await buildIdentityApp(), browser = await launchBrowser(playwright.chromium, {})
  let expired = false
  try {
    const { context, page } = await openIdentityApp(browser, files, '/admin', async request => {
      const path = new URL(request.url()).pathname
      if (path.endsWith('/auth/session')) return expired ? { status: 401, body: { code: 'session_required' } } : { status: 200, body: { role: 'admin', csrf_token: 'csrf' } }
      if (path.endsWith('/authenticator')) return { status: 200, body: { generation: 1, remaining_codes: 10 } }
      if (path.endsWith('/admin/properties')) return { status: 200, body: [{ property_id: 'p', name: 'House' }] }
      if (path.endsWith('/admin/properties/p')) return { status: 200, body: { property_id: 'p', units: [{ unit_id: '101', unit_number: 101 }] } }
      if (path.endsWith('/admin/session/activity')) return { status: 200, body: { idle_expires_at: '2026-12-16T15:00:00Z', server_time: '2026-12-16T14:00:00Z' } }
      if (path.endsWith('/access')) return { status: 200, body: { unit_id: '101', username: 'UNIT-101', has_password: true, credential_version: 1, occupancy_status: 'occupied', active_stay_id: 'stay-101', today: '2026-12-16' } }
      if (path.endsWith('/history')) return { status: 200, body: { unit_id: '101', periods: [{ stay_id: 'stay-101', move_out_date: null }] } }
      if (path.endsWith('/devices')) return { status: 200, body: { devices: [] } }
      if (path.endsWith('/sign-in-events')) return { status: 200, body: { events: [], next_cursor: null } }
      if (path.endsWith('/password/reveal')) return { status: 200, body: { unit_id: '101', password: 'synthetic-expiring-password' } }
      return { status: 204 }
    })
    try {
      await page.getByLabel('Property').selectOption('p')
      await page.getByRole('combobox', { name: 'Unit', exact: true }).selectOption('101')
      await page.getByRole('button', { name: 'Show', exact: true }).click()
      await expect(page.getByText('synthetic-expiring-password')).toBeVisible()
      expired = true
      await page.evaluate(() => window.dispatchEvent(new Event('pageshow')))
      await expect(page.locator('input[name="email"]')).toBeVisible()
      await expect(page.getByText('synthetic-expiring-password')).toHaveCount(0)
    } finally { await context.close() }
  } finally { await browser.close() }
})
