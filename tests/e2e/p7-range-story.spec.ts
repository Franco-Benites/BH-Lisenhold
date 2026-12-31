import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'

async function audit(page: Page) {
  for (let attempt = 0; ; attempt++) {
    try {
      return await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze()
    } catch (error) {
      if (attempt >= 9 || !String(error).includes('Axe is already running')) throw error
      await page.waitForTimeout(300)
    }
  }
}

test('rango de presupuesto accesible en ambos temas, tamaños y estados', async ({
  page,
  request,
}) => {
  test.setTimeout(120000)
  const index = await (await request.get('http://127.0.0.1:6010/index.json')).json()
  const stories = (
    Object.values(index.entries) as { id: string; title: string; type: string }[]
  ).filter((entry) => entry.type === 'story' && entry.title === 'Componentes/U38 RangeField')
  expect(stories).toHaveLength(2)
  await page.emulateMedia({ reducedMotion: 'reduce' })
  for (const width of [390, 1440]) {
    await page.setViewportSize({ width, height: 900 })
    for (const theme of ['light', 'dark']) {
      for (const story of stories) {
        await page.goto(
          `http://127.0.0.1:6010/iframe.html?id=${story.id}&viewMode=story&globals=theme:${theme}`,
        )
        await page.addStyleTag({ content: 'html { font-size: 200% !important; }' })
        await expect(page.locator('[data-theme]').first()).toHaveAttribute('data-theme', theme)
        const minimum = page.getByLabel('Alquiler mínimo en soles')
        const slider = page.getByRole('slider', { name: 'Deslizar límite inferior' })
        await slider.focus()
        if (story.id.endsWith('--invertido')) {
          await expect(minimum).toHaveAttribute('aria-invalid', 'true')
          await expect(page.getByText('El mínimo debe ser menor o igual al máximo.')).toBeVisible()
        } else {
          await page.keyboard.press('Home')
          await expect(minimum).toHaveValue('0.00')
          await page.keyboard.press('ArrowRight')
          await expect(minimum).toHaveValue('0.01')
        }
        expect((await audit(page)).violations).toEqual([])
        expect(
          await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
        ).toBeTruthy()
      }
    }
  }
})
