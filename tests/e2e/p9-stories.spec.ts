import AxeBuilder from '@axe-core/playwright'
import { expect, test } from '@playwright/test'

const storybook = process.env.P9_STORYBOOK_URL ?? 'http://127.0.0.1:6010'
const base = 'funcionalidades-p9-reportes-de-ejemplo--'
const stories = [
  'balance',
  'ingresos',
  'gastos',
  'registro',
  'detalle',
  'ocupacion',
  'exportar',
  'preparado',
  'filtros',
  'eliminar',
  'movimientos',
  'vista-previa',
]

test('P9 stories render in both themes and sizes', async ({ page }) => {
  test.setTimeout(120000)
  for (const width of [390, 1440]) {
    await page.setViewportSize({ width, height: 900 })
    await page.emulateMedia({ reducedMotion: 'reduce' })
    for (const theme of ['light', 'dark']) {
      for (const story of stories) {
        await page.goto(
          `${storybook}/iframe.html?id=${base}${story}&viewMode=story&globals=theme:${theme}`,
        )
        await expect(page.locator('#storybook-root [data-theme]').first()).toHaveAttribute(
          'data-theme',
          theme,
        )
        await expect(page.locator('#storybook-error')).not.toBeVisible()
        await expect(page.locator('.p9-report')).toBeVisible()
      }
    }
  }
})

for (const width of [320, 600, 960, 1280]) {
  test(`P9 filter keeps keyboard access and fits enlarged text at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 })
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.goto(`${storybook}/iframe.html?id=${base}balance&viewMode=story&globals=theme:light`)
    await page.addStyleTag({ content: 'html { font-size: 200% !important; }' })
    const trigger = page.getByRole('button', { name: 'Filtrar reporte' })
    await trigger.focus()
    await page.keyboard.press('Enter')
    const dialog = page.getByRole('dialog', { name: 'Filtrar reporte' })
    await expect(dialog.getByRole('heading')).toBeFocused()
    expect(
      (await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze()).violations,
    ).toEqual([])
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
    ).toBeTruthy()
    await page.keyboard.press('Escape')
    await expect(trigger).toBeFocused()
  })
}

for (const width of [320, 390]) {
  test(`P9 expense fields remain visible above mobile actions at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 })
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.goto(
      `${storybook}/iframe.html?id=${base}registro&viewMode=story&globals=theme:light`,
    )
    await page.addStyleTag({ content: 'html { font-size: 200% !important; }' })
    const date = page.getByLabel('Fecha')
    await date.focus()
    await expect(date).toBeFocused()
    const visibleAboveActions = await page.evaluate(() => {
      const field = document
        .querySelector<HTMLInputElement>('input[type="date"]')
        ?.getBoundingClientRect()
      const actions = document
        .querySelector<HTMLElement>('.p9-report .p-actions')
        ?.getBoundingClientRect()
      return !!field && !!actions && field.top >= 0 && field.bottom <= actions.top
    })
    expect(visibleAboveActions).toBeTruthy()
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
    ).toBeTruthy()
  })
}
