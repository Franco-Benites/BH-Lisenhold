import { expect, test, type Page } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'

const button = (p: Page, name: string) => p.getByRole('button', { name, exact: true })
async function audit(page: Page) {
  const results = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
    .analyze()
  expect(
    results.violations.map((v) => ({ rule: v.id, items: v.nodes.map((n) => n.target) })),
  ).toEqual([])
}
test.beforeEach(async ({ page }) => {
  await page.goto('/studio', { waitUntil: 'networkidle' })
})

test('Ficha pública, guardado, control de disponibilidad y los dos temas', async ({ page }) => {
  await expect(page.locator('.listing img')).toHaveJSProperty('complete', true)
  await expect(page.locator('.sample')).toHaveAttribute('data-theme', 'dark')
  await button(page, 'Foto siguiente').click()
  await expect(page.locator('.listing img')).toHaveAttribute('src', /cocina/)
  await button(page, 'Guardar inmueble').click()
  await expect(button(page, 'Guardar inmueble')).toHaveAttribute('aria-pressed', 'true')
  await page.getByRole('switch', { name: 'Disponible' }).click()
  await expect(button(page, 'Sin horarios')).toBeDisabled()
  await button(page, 'Claro').click()
  await expect(page.locator('.sample')).toHaveAttribute('data-theme', 'light')
  await button(page, 'Restablecer').click()
  await expect(button(page, 'Agendar visita')).toBeEnabled()
  await button(page, 'Usar interfaz oscura').click()
  await expect(page.locator('.studio')).toHaveAttribute('data-theme', 'dark')
  await audit(page)
})
test('Menú de ambientes con teclado y foto sincronizada', async ({ page }) => {
  const trigger = button(page, 'Sala')
  await trigger.focus()
  await page.keyboard.press('Enter')
  await expect(page.getByRole('menu')).toBeVisible()
  await expect(page.getByRole('menuitem', { name: 'Sala' })).toBeFocused()
  await page.keyboard.press('End')
  await expect(page.getByRole('menuitem', { name: 'Balcón' })).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(page.locator('.listing img')).toHaveAttribute('src', /balcon/)
  await expect(button(page, 'Balcón')).toBeFocused()
})
test('Diálogo, ciclo de foco, error, borrador al rotar y retorno con Escape', async ({ page }) => {
  await button(page, 'Enviar comprobante').click()
  const trigger = page.locator('main').getByRole('button', { name: 'Enviar comprobante' })
  await trigger.focus()
  await page.keyboard.press('Enter')
  const dialog = page.getByRole('dialog')
  const input = dialog.getByRole('textbox')
  await expect(input).toBeFocused()
  await input.fill('0')
  await page.keyboard.press('Enter')
  await expect(input).toHaveAttribute('aria-invalid', 'true')
  await expect(input).toHaveAccessibleDescription(/mayor a cero/)
  await page.setViewportSize({ width: 390, height: 844 })
  await expect(input).toHaveValue('0')
  await expect(input).toBeFocused()
  await expect(dialog).toHaveCSS('width', '390px')
  await input.fill('1310')
  await page.setViewportSize({ width: 1300, height: 800 })
  await expect(input).toHaveValue('1310')
  await expect(dialog).toHaveCSS('width', '564px')
  for (let i = 0; i < 6; i++) {
    await page.keyboard.press('Tab')
    expect(await dialog.evaluate((el) => el.contains(document.activeElement))).toBe(true)
  }
  await page.keyboard.press('Escape')
  await expect(dialog).toBeHidden()
  await expect(trigger).toBeFocused()
})
test('Recorrido completo de una hoja por teclado y retorno', async ({ page }) => {
  const target = button(page, 'Agendar visita')
  await target.focus()
  await page.keyboard.press('Enter')
  const d = page.getByRole('dialog')
  await expect(d).toHaveAccessibleName('Agendar visita')
  await expect(d.getByRole('heading', { level: 2 })).toBeFocused()
  await page.keyboard.press('Tab')
  await expect(d.getByRole('button', { name: 'Cerrar' })).toBeFocused()
  await page.keyboard.press('Tab')
  await page.keyboard.press('Space')
  await expect(d.getByRole('button', { name: '10:00 a. m.' })).toHaveAttribute(
    'aria-pressed',
    'true',
  )
  await page.keyboard.press('End')
  await page.keyboard.press('Tab')
  await page.keyboard.press('Tab')
  await page.keyboard.press('Tab')
  await page.keyboard.press('Enter')
  await expect(d.getByText('Horario seleccionado')).toBeFocused()
  await page.keyboard.press('Tab')
  await page.keyboard.press('Enter')
  await expect(d).toBeHidden()
  await expect(target).toBeFocused()
})
test('Validación del ejemplo de inmueble y reutilización del glifo', async ({ page }) => {
  await button(page, 'Nuevo inmueble').click()
  const input = page.getByLabel('Nombre', { exact: false })
  await input.fill('a')
  await button(page, 'Validar datos').click()
  await expect(input).toHaveAccessibleDescription(/tres caracteres/)
  await expect(input).toBeFocused()
  const icons = page.locator('[data-icon=property]')
  const glyphs = await icons.evaluateAll((nodes) => nodes.map((n) => n.innerHTML))
  expect(glyphs.length).toBeGreaterThan(1)
  expect(new Set(glyphs).size).toBe(1)
  await input.fill('Casa Prado')
  await button(page, 'Validar datos').click()
  await expect(page.getByText('Datos validados')).toBeVisible()
})
test('Móvil, selección desde la biblioteca y movimiento reducido', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.setViewportSize({ width: 360, height: 800 })
  await button(page, 'Biblioteca').click()
  const dialog = page.getByRole('dialog')
  await dialog.getByRole('searchbox').fill('agua')
  await dialog.getByRole('button', { name: 'Repartir agua' }).click()
  await expect(dialog).toBeHidden()
  await page.locator('main').getByRole('button', { name: 'Repartir agua' }).click()
  await expect(dialog.getByText(/48 por departamento/)).toBeVisible()
  await expect(dialog).toHaveCSS('animation-duration', /^(0\.00001s|1e-05s)$/)
  await audit(page)
})
test('Anchos compactos, ampliados y diseño sin desborde horizontal', async ({ page }) => {
  for (const width of [
    320, 360, 390, 426, 599, 600, 768, 801, 959, 960, 1024, 1100, 1279, 1280, 1400, 1600,
  ]) {
    await page.setViewportSize({ width, height: 850 })
    const extra = await page.evaluate(() =>
      Math.max(
        ...[document.documentElement, ...document.querySelectorAll('main,.listing,.studio')].map(
          (el) => el.scrollWidth - el.clientWidth,
        ),
      ),
    )
    expect(extra, 'ancho ' + width).toBeLessThanOrEqual(1)
  }
})
test('Análisis de accesibilidad del laboratorio y la reserva simulada', async ({ page }) => {
  await audit(page)
  await button(page, 'Agendar visita').click()
  await page.waitForTimeout(260)
  await audit(page)
})
