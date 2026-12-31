import { expect, test } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'

for (const width of [390, 1440]) {
  for (const theme of ['light', 'dark']) {
    test(`agenda administrativa y diálogo accesibles en ${theme} a ${width}px`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height: 900 })
      await page.emulateMedia({ reducedMotion: 'reduce' })
      await page.goto(
        `http://127.0.0.1:6010/iframe.html?id=administrador-visitas-de-ejemplo--confirmada&viewMode=story&globals=theme:${theme}`,
      )
      await page.addStyleTag({ content: 'html { font-size: 150% !important; }' })
      await expect(page.locator('#storybook-root [data-theme]').first()).toHaveAttribute(
        'data-theme',
        theme,
      )
      const cancel = page.getByRole('button', { name: 'Cancelar visita de ejemplo' })
      await cancel.focus()
      await page.keyboard.press('Enter')
      const dialog = page.getByRole('dialog', { name: 'Cancelar visita de ejemplo' })
      await expect(dialog.getByRole('heading')).toBeFocused()
      await expect(dialog).toHaveAttribute('data-theme', theme)
      const result = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze()
      expect(result.violations).toEqual([])
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
      ).toBeTruthy()
      await page.keyboard.press('Escape')
      await expect(cancel).toBeFocused()
    })

    test(`recorridos P8 accesibles con texto ampliado en ${theme} a ${width}px`, async ({
      page,
    }) => {
      test.setTimeout(90000)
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
      const audit = async () => {
        await expect(page.locator('.listing-page')).toHaveAttribute('data-theme', theme)
        await expect
          .poll(() => page.evaluate(() => getComputedStyle(document.documentElement).fontSize))
          .toBe('24px')
        const result = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze()
        expect(result.violations).toEqual([])
        expect(
          await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
        ).toBeTruthy()
      }
      await page.goto('/contacto/otros')
      await page.getByRole('button', { name: 'Consultar por Minidepa de ejemplo' }).focus()
      await page.keyboard.press('Enter')
      const contact = page.getByRole('dialog', { name: 'Consultar por Minidepa de ejemplo' })
      await expect(contact.getByRole('heading')).toBeFocused()
      await audit()
      await page.keyboard.press('Escape')
      await expect(
        page.getByRole('button', { name: 'Consultar por Minidepa de ejemplo' }),
      ).toBeFocused()
      await page.goto('/espacios/casa-grau/visita')
      await audit()
      await page.getByRole('button', { name: 'Elegir un día de ejemplo' }).click()
      await audit()
      const calendar = page.getByRole('dialog', { name: 'Elige un día de ejemplo' })
      await calendar.getByRole('button', { name: 'Mes siguiente' }).click()
      await calendar.getByRole('button', { name: 'Mes siguiente' }).click()
      await expect(
        calendar.getByRole('group', { name: /Días de se(p)?tiembre de 2027/ }),
      ).toBeVisible()
      await audit()
      await page.keyboard.press('Escape')
      await expect(page.getByRole('button', { name: 'Elegir un día de ejemplo' })).toBeFocused()
      await page.getByRole('button', { name: 'Continuar' }).click()
      await page.getByRole('button', { name: 'Revisar solicitud de ejemplo' }).click()
      await expect(page.getByLabel('Nombre y apellido (obligatorio)')).toBeFocused()
      await audit()
      await page.getByLabel('Nombre y apellido (obligatorio)').fill('Nombre de ejemplo')
      const returnLink = page.getByRole('link', { name: 'Volver al anuncio', exact: true })
      await returnLink.focus()
      await page.keyboard.press('Enter')
      const discard = page.getByRole('dialog', { name: 'Descartar solicitud de ejemplo' })
      await expect(discard.getByRole('heading')).toBeFocused()
      await audit()
      await page.keyboard.press('Escape')
      await expect(returnLink).toBeFocused()
      await expect(page.getByLabel('Nombre y apellido (obligatorio)')).toHaveValue(
        'Nombre de ejemplo',
      )
      page.once('dialog', async (dialog) => {
        expect(dialog.type()).toBe('beforeunload')
        await dialog.accept()
      })
      await page.goto('/mis-visitas/recuperar')
      await page.getByRole('button', { name: 'Simular recuperación' }).click()
      await expect(page.getByLabel('Correo de ejemplo (obligatorio)')).toBeFocused()
      await audit()
      await page.goto('/mis-visitas')
      await page.getByRole('button', { name: 'Ver visita confirmada de ejemplo' }).click()
      await page.getByRole('button', { name: 'Cambiar horario de ejemplo' }).click()
      await audit()
    })
  }
}
