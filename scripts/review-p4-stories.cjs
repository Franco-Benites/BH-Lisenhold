const { chromium } = require('playwright')
const AxeBuilder = require('@axe-core/playwright').default
const fs = require('fs')
const index = JSON.parse(fs.readFileSync('storybook-static/index.json', 'utf8'))
const ids = Object.values(index.entries)
  .filter(
    (e) =>
      e.type === 'story' &&
      (e.title === 'Funcionalidades/P4 Cobros de ejemplo' ||
        e.title === 'Funcionalidades/F084 Comprobante de ejemplo'),
  )
  .map((e) => e.id)
const expected = {
  datos: 'Monto pagado en soles',
  metodo: 'Elige el método de pago',
  adjuntar: 'Cámara',
  'formato-invalido': 'Revisa el archivo',
  revisar: 'Simular fallo',
  corregir: 'Ver reenvío',
  fallo: 'Reintentar demostración',
  resultado: 'No se envió ningún comprobante',
}
;(async () => {
  const browser = await chromium.launch({ headless: true })
  const issues = []
  let audits = 0
  for (const width of [426, 1400])
    for (const theme of ['light', 'dark']) {
      const context = await browser.newContext({
        viewport: { width, height: 900 },
        reducedMotion: 'reduce',
      })
      const page = await context.newPage()
      for (const id of ids) {
        const errors = []
        page.on('pageerror', (e) => errors.push(e.message))
        await page.goto(
          `http://127.0.0.1:3402/iframe.html?id=${id}&viewMode=story&globals=theme:${theme}`,
        )
        await page.locator('#storybook-root').waitFor()
        const suffix = id.split('--')[1]
        if (id.includes('f084') && expected[suffix])
          await page
            .getByText(expected[suffix], { exact: false })
            .first()
            .waitFor({ timeout: 12000 })
        else
          await page
            .locator('#storybook-root')
            .locator('> :not(style)')
            .first()
            .waitFor({ timeout: 12000 })
        let result
        for (let n = 0; n < 5; n++) {
          try {
            result = await new AxeBuilder({ page })
              .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
              .analyze()
            break
          } catch (e) {
            if (!String(e).includes('already running') || n === 4) throw e
            await page.waitForTimeout(500)
          }
        }
        audits++
        if (result.violations.length || errors.length)
          issues.push({ id, width, theme, errors, violations: result.violations.map((v) => v.id) })
        page.removeAllListeners('pageerror')
      }
      await context.close()
      console.log(`checked ${width} ${theme}: ${ids.length}`)
    }
  await browser.close()
  console.log(JSON.stringify({ stories: ids.length, audits, issues }))
  if (issues.length || ids.length !== 51) process.exitCode = 1
})().catch((e) => {
  console.error(e)
  process.exit(1)
})
