import { test, expect } from '@playwright/test'
import { pathToFileURL } from 'node:url'
test('El laboratorio portátil incluye imágenes y se puede recorrer sin red', async ({
  browser,
}) => {
  const context = await browser.newContext({ offline: true, viewport: { width: 390, height: 844 } })
  const page = await context.newPage()
  const external: string[] = []
  page.on('request', (r) => {
    if (/^https?:/.test(r.url())) external.push(r.url())
  })
  await page.goto(pathToFileURL('out/BH-Lisenhold-P0.html').href)
  const image = page.locator('.listing img')
  for (let i = 0; i < 4; i++) {
    await expect
      .poll(() => image.evaluate((el: HTMLImageElement) => el.naturalWidth))
      .toBeGreaterThan(0)
    await page.getByRole('button', { name: 'Foto siguiente' }).click()
  }
  await page.getByRole('button', { name: 'Biblioteca' }).click()
  await page.getByRole('button', { name: 'Nuevo inmueble' }).click()
  await expect(page.getByText('Validar datos')).toBeVisible()
  expect(external).toHaveLength(0)
  await context.close()
})
