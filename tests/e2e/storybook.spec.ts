import { test, expect } from '@playwright/test'
const base = 'http://127.0.0.1:6010'
test('Storybook publica los componentes, los ejemplos y las historias ejecutables', async ({
  page,
  request,
}) => {
  test.setTimeout(180000)
  page.on('console', (m) => {
    if (m.type() === 'error') console.log(m.text().slice(0, 390))
  })
  page.on('pageerror', (e) => console.log(e.message.slice(0, 300)))
  const data = await (await request.get(base + '/index.json')).json()
  const stories = Object.values(data.entries).filter((e: any) => e.type === 'story') as {
    id: string
    title: string
  }[]
  expect(
    new Set(stories.filter((s) => s.title.startsWith('Componentes/')).map((s) => s.title)).size,
  ).toBeGreaterThanOrEqual(29)
  expect(stories.length).toBeGreaterThanOrEqual(95)
  for (const story of stories) {
    await test.step(story.id, async () => {
      await page.goto(base + '/iframe.html?viewMode=story&id=' + story.id, {
        waitUntil: 'domcontentloaded',
      })
      const root = page.locator('#storybook-root')
      await expect(root.locator('.sample')).toBeVisible({ timeout: 6000 })
      if (story.id === 'componentes-u03-button--base') {
        await expect(root.getByRole('button')).toHaveCSS('background-color', 'rgb(6, 107, 238)')
      }
      if (story.id === 'componentes-u14-overlay--adaptable') {
        await expect(root.getByRole('button', { name: 'Abrir diálogo' })).toBeFocused({
          timeout: 5000,
        })
        await expect(page.getByRole('dialog')).toHaveCount(0)
      }
      await expect(page.locator('#storybook-error')).not.toBeVisible()
    })
  }
})
