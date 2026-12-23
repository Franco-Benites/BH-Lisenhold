import { expect, test } from '@playwright/test'
import { launchBrowser } from './browser'
import { buildIdentityApp, identityOrigin, openIdentityApp } from './identity-app'

test('public listing keeps its approved content and link while live rental status changes', async ({ playwright }) => {
  const files = await buildIdentityApp()
  const browser = await launchBrowser(playwright.chromium, {})
  const publicId = 'public-unit-101'
  const listing = {
    public_id: publicId,
    revision: 3,
    property: { name: 'Casa Prado', district: 'Prado Azul' },
    unit: { name: 'Patio', unit_number: '101', bedroom_count: 1 },
    rental_status: 'vacant' as 'vacant' | 'rented',
    tags: ['Espacio para bicicletas'],
    gallery: [],
  }
  const requests: { path: string; cookie?: string }[] = []
  const snapshots: { public_id: string; revision: number; rental_status: string }[] = []
  try {
    const app = await openIdentityApp(browser, files, `/l/${publicId}`, request => {
      const url = new URL(request.url())
      requests.push({ path: url.pathname, cookie: request.headers().cookie })
      snapshots.push({ public_id: listing.public_id, revision: listing.revision, rental_status: listing.rental_status })
      return { status: 200, body: listing }
    })
    try {
      await expect(app.page.getByRole('heading', { name: 'Casa Prado' })).toBeVisible()
      await expect(app.page.getByText('Libre', { exact: true })).toBeVisible()
      await expect(app.page.getByText('Prado Azul, Patio', { exact: true })).toBeVisible()
      await expect(app.page.getByText('Espacio para bicicletas', { exact: true })).toBeVisible()
      await expect(app.page.getByText(/PROP001|Private Occupant|2026-12-01/)).toHaveCount(0)

      await app.context.addCookies([{
        name: '__Host-session', value: 'synthetic-private-session', url: identityOrigin,
        httpOnly: true, secure: true, sameSite: 'Lax',
      }])
      listing.rental_status = 'rented'
      await app.page.reload()

      await expect(app.page.getByText('Alquilado', { exact: true })).toBeVisible()
      await expect(app.page.getByRole('heading', { name: 'Casa Prado' })).toBeVisible()
      await expect(app.page).toHaveURL(`${identityOrigin}/l/${publicId}`)
      expect(listing.revision).toBe(3)
      expect(requests.map(request => request.path)).toEqual([
        `/api/v1/catalog/listings/${publicId}`,
        `/api/v1/catalog/listings/${publicId}`,
      ])
      expect(requests.every(request => !request.cookie?.includes('synthetic-private-session'))).toBe(true)
      expect(snapshots).toEqual([
        { public_id: publicId, revision: 3, rental_status: 'vacant' },
        { public_id: publicId, revision: 3, rental_status: 'rented' },
      ])
    } finally {
      await app.context.close()
    }
  } finally {
    await browser.close()
  }
})

test('public listing fails closed when live occupancy is unavailable', async ({ playwright }) => {
  const files = await buildIdentityApp()
  const browser = await launchBrowser(playwright.chromium, {})
  try {
    const app = await openIdentityApp(browser, files, '/l/public-unit-101', request => {
      if (new URL(request.url()).pathname !== '/api/v1/catalog/listings/public-unit-101') {
        return { status: 404, body: { code: 'not_found' } }
      }
      return { status: 503, body: { code: 'identity_unavailable' } }
    })
    try {
      await expect(app.page.getByRole('alert')).toContainText('No se pudo determinar el estado del alquiler')
      await expect(app.page.getByText('Libre', { exact: true })).toHaveCount(0)
    } finally {
      await app.context.close()
    }
  } finally {
    await browser.close()
  }
})
