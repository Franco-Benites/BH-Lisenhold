import { expect, test } from '@playwright/test'

test('historias de P8 abren en ambos temas y formatos', async ({ page, request }) => {
  test.setTimeout(180000)
  const index = await (await request.get('http://127.0.0.1:6010/index.json')).json()
  const stories = Object.values(index.entries).filter(
    (entry: any) =>
      entry.type === 'story' &&
      ['Administrador/Visitas de ejemplo', 'Visitante/Consultas y visitas'].includes(entry.title),
  ) as { id: string; title: string }[]
  expect(stories.length).toBeGreaterThanOrEqual(20)
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))
  for (const width of [390, 1440]) {
    await page.setViewportSize({ width, height: 900 })
    await page.emulateMedia({ reducedMotion: 'reduce' })
    for (const theme of ['light', 'dark']) {
      for (const story of stories) {
        await page.goto(
          `http://127.0.0.1:6010/iframe.html?id=${story.id}&viewMode=story&globals=theme:${theme}`,
        )
        await expect(page.locator('#storybook-root .sample')).toBeVisible()
        await expect(page.locator('#storybook-error')).not.toBeVisible()
        if (story.title === 'Visitante/Consultas y visitas') {
          await expect(
            page.locator('#storybook-root .sample [data-theme]').first(),
          ).toHaveAttribute('data-theme', theme)
        }
      }
    }
  }
  expect(errors).toEqual([])
})
