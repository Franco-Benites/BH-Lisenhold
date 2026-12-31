import { expect, test } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'

for (const width of [390, 1440]) {
  for (const theme of ['light', 'dark']) {
    for (const slug of ['minidepa', 'habitacion']) {
      test(`${slug} sin fotos conserva su contexto en ${theme} a ${width}px`, async ({ page }) => {
        await page.setViewportSize({ width, height: 900 })
        await page.emulateMedia({ reducedMotion: 'reduce' })
        await page.addInitScript(
          (value) =>
            localStorage.setItem(
              'bh.visitor.reading-preferences',
              JSON.stringify({ theme: value, size: 'very-large', reducedMotion: true }),
            ),
          theme,
        )
        await page.goto(`/espacios/${slug}/visita`)
        await expect(page.locator('.listing-page')).toHaveAttribute('data-theme', theme)
        await expect
          .poll(() => page.evaluate(() => getComputedStyle(document.documentElement).fontSize))
          .toBe('24px')
        const panel = page.locator('.visit-demo')
        await expect(panel.getByText('Sin fotos de ejemplo para este espacio.')).toBeVisible()
        await expect(page.locator('main img[src*="casa-grau"]')).toHaveCount(0)
        const audit = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze()
        expect(audit.violations).toEqual([])
        await panel.getByRole('button', { name: 'Continuar', exact: true }).focus()
        await page.keyboard.press('Enter')
        await page.getByLabel('Nombre y apellido (obligatorio)').fill('Persona de prueba')
        await page.getByLabel('Celular peruano (obligatorio)').fill('987654321')
        await page.getByLabel('Correo (obligatorio)').fill('visita@example.com')
        await page.getByLabel('Acepto continuar con esta visita de ejemplo.').check()
        await page.getByRole('button', { name: 'Revisar solicitud de ejemplo' }).click()
        await expect(panel.getByText('Sin fotos de ejemplo para este espacio.')).toBeVisible()
        await page.getByRole('button', { name: 'Simular solicitud', exact: true }).click()
        await expect(panel.getByRole('status')).toContainText('no se reservó un horario')
        await expect(panel.getByText('Sin fotos de ejemplo para este espacio.')).toBeVisible()
        await expect(page.locator('main img[src*="casa-grau"]')).toHaveCount(0)
        expect(
          await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
        ).toBeTruthy()
      })
    }
  }
}
