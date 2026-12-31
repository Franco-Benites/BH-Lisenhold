import { expect, test, type Page } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'

async function auditStory(page: Page) {
  for (let attempt = 0; ; attempt++) {
    try {
      return await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze()
    } catch (error) {
      if (attempt >= 9 || !String(error).includes('Axe is already running')) throw error
      await page.waitForTimeout(300)
    }
  }
}

test('P6 starting scenarios open in both themes and sizes', async ({ page, request }) => {
  test.setTimeout(480000)
  const index = await (await request.get('http://127.0.0.1:6010/index.json')).json()
  const stories = (
    Object.values(index.entries) as { id: string; title: string; type: string }[]
  ).filter(
    (entry) =>
      entry.type === 'story' && entry.title === 'Funcionalidades/P6 Comunicación de ejemplo',
  )
  expect(stories).toHaveLength(42)
  for (const width of [390, 1440]) {
    await page.setViewportSize({ width, height: 900 })
    await page.emulateMedia({ reducedMotion: 'reduce' })
    for (const theme of ['light', 'dark']) {
      for (const story of stories) {
        await page.goto(
          `http://127.0.0.1:6010/iframe.html?id=${story.id}&viewMode=story&globals=theme:${theme}`,
        )
        await expect(page.locator('.p-detail')).toBeVisible()
        await expect(page.locator('#storybook-error')).not.toBeVisible()
        const result = await auditStory(page)
        expect(
          result.violations.map((item) => ({
            id: item.id,
            nodes: item.nodes.map((node) => node.target),
          })),
          `${story.id} ${width} ${theme}`,
        ).toEqual([])
      }
    }
  }
})

test('the attachment disclosure works in both themes and viewport sizes', async ({
  page,
  request,
}) => {
  const index = await (await request.get('http://127.0.0.1:6010/index.json')).json()
  const entry = (
    Object.values(index.entries) as { id: string; title: string; type: string }[]
  ).find(
    (item) =>
      item.type === 'story' &&
      item.title === 'Componentes/Comunicación de ejemplo' &&
      item.id.endsWith('--attachment'),
  )
  expect(entry).toBeDefined()
  for (const width of [390, 1440]) {
    await page.setViewportSize({ width, height: 900 })
    for (const theme of ['light', 'dark']) {
      await page.goto(
        `http://127.0.0.1:6010/iframe.html?id=${entry!.id}&viewMode=story&globals=theme:${theme}`,
      )
      const toggle = page.getByRole('button', { name: 'Adjuntar foto de ejemplo' })
      await expect(toggle).toHaveAttribute('aria-expanded', 'false')
      await toggle.focus()
      await page.keyboard.press('Enter')
      await expect(toggle).toHaveAttribute('aria-expanded', 'true')
      await expect(page.getByRole('group', { name: 'Origen del archivo de ejemplo' })).toBeVisible()
      expect((await auditStory(page)).violations).toEqual([])
      await toggle.click()
      await expect(toggle).toHaveAttribute('aria-expanded', 'false')
    }
  }
})
