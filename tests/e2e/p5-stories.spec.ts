import { expect, test } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'

test('P5 examples open in both themes and viewport sizes', async ({ page, request }, testInfo) => {
  test.setTimeout(480000)
  const data = await (await request.get('http://127.0.0.1:6010/index.json')).json()
  const stories = (
    Object.values(data.entries) as { id: string; title: string; type: string }[]
  ).filter(
    (entry) => entry.type === 'story' && entry.title === 'Funcionalidades/P5 Servicios de ejemplo',
  )
  expect(stories).toHaveLength(38)
  for (const width of [426, 1400]) {
    await page.setViewportSize({ width, height: 900 })
    await page.emulateMedia({ reducedMotion: 'reduce' })
    for (const theme of ['light', 'dark']) {
      for (const story of stories) {
        await page.goto(
          `http://127.0.0.1:6010/iframe.html?id=${story.id}&viewMode=story&globals=theme:${theme}`,
        )
        await expect(page.locator('.p-detail')).toBeVisible()
        await expect(page.locator('#storybook-error')).not.toBeVisible()
        if (theme === 'light')
          await page.screenshot({
            path: testInfo.outputPath(`${story.id}-${width}.png`),
            fullPage: true,
          })
        // Storybook's accessibility addon may still be running its own scan.
        let result: Awaited<ReturnType<AxeBuilder['analyze']>> | undefined
        for (let attempt = 0; attempt < 10; attempt++) {
          try {
            result = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze()
            break
          } catch (error) {
            if (
              !(error instanceof Error) ||
              !error.message.includes('Axe is already running') ||
              attempt === 9
            )
              throw error
            await page.waitForTimeout(300)
          }
        }
        if (!result) throw new Error('Accessibility scan did not complete')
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
