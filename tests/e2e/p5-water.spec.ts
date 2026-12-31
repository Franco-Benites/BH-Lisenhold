import { expect, test } from '@playwright/test'

for (const width of [426, 1400]) {
  test(`tenant water example at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 })
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.goto('/mi/inicio')
    await page.getByRole('button', { name: 'Ingresar', exact: true }).click()
    await page
      .locator('.p-detail')
      .getByRole('button', { name: /Agua Reparto de ejemplo/ })
      .click()
    await expect(page.locator('.p-portal:visible [data-view]')).toHaveAttribute('data-view', 'I502')
    await expect(
      page.getByText('Este cálculo es un ejemplo y no representa un cargo real.'),
    ).toBeVisible()
    const receipt = page.getByRole('button', { name: 'Ver recibo de ejemplo' })
    await receipt.focus()
    await page.keyboard.press('Enter')
    await expect(page.locator('.p-portal:visible [data-view]')).toHaveAttribute('data-view', 'I503')
    await expect(page.getByRole('button', { name: 'Descargar recibo' })).toBeDisabled()
    await page.goBack()
    await expect(page.locator('.p-portal:visible [data-view]')).toHaveAttribute('data-view', 'I502')
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
  })
}
