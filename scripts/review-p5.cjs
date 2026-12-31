const { chromium } = require('playwright')
const AxeBuilder = require('@axe-core/playwright').default
const fs = require('node:fs')
const path = require('node:path')

const out = path.join(process.env.TEMP, 'bh-p5-routes')
fs.mkdirSync(out, { recursive: true })
const checked = []
const issues = []
async function openView(page, id) {
  const sheets = {
    A803: 'A801',
    A804: 'A801',
    A811: 'A810',
    A812: 'A810',
    A815: 'A814',
    A818: 'A817',
    A821: 'A805',
    A827: 'A805',
    A828: 'A806',
    A830: 'A826',
  }
  if (sheets[id]) {
    await openView(page, sheets[id])
    const detail = page.locator('.p-detail:visible')
    if (id === 'A803' || id === 'A804') {
      await detail.getByRole('button', { name: /^Agua compartida/ }).click()
      if (id === 'A804')
        await page
          .getByRole('dialog', { name: 'Repartir agua de ejemplo' })
          .getByRole('button', { name: /Departamentos/ })
          .click()
    } else if (id === 'A811' || id === 'A812') {
      await detail
        .getByLabel('Lectura de ejemplo')
        .selectOption(id === 'A811' ? 'invalid' : 'valid')
      await detail.getByRole('button', { name: 'Revisar lectura de ejemplo' }).click()
    } else if (id === 'A815')
      await detail.getByRole('button', { name: 'Revisar distribución' }).click()
    else if (id === 'A818')
      await detail.getByRole('button', { name: 'Revisar ajuste de ejemplo' }).click()
    else if (id === 'A821') await detail.getByRole('button', { name: 'Ver residentes' }).click()
    else if (id === 'A827') await detail.getByRole('button', { name: 'Revisar reparto' }).click()
    else if (id === 'A828') {
      await detail.getByRole('button', { name: 'Ver lectura incompleta' }).click()
      await detail.getByLabel('Usar lectura de ejemplo de 12 m³').check()
      await detail.getByRole('button', { name: 'Volver a calcular el ejemplo' }).click()
      await detail.getByRole('button', { name: 'Revisar reparto' }).click()
    } else if (id === 'A830')
      await detail.getByRole('button', { name: 'Opciones de exportación' }).click()
    await page.locator(`.p-portal:visible [data-view="${id}"]`).waitFor({ state: 'attached' })
    return
  }
  await page.evaluate((screen) => {
    const state = { ...history.state, screen }
    history.pushState(state, '', '?vista=' + screen)
    window.dispatchEvent(new PopStateEvent('popstate', { state }))
  }, id)
  await page.locator(`.p-portal:visible [data-view="${id}"]`).waitFor({ state: 'attached' })
}
async function audit(page, id, width) {
  await openView(page, id)
  await page.mouse.move(0, 0)
  await page.screenshot({
    path: path.join(out, `${id}-${width}.png`),
    animations: 'disabled',
    fullPage: true,
  })
  await page.evaluate(() => {
    document.documentElement.style.fontSize = '200%'
  })
  const dialog = page.getByRole('dialog').last()
  const scope = (await dialog.isVisible()) ? dialog : page.locator('.p-detail:visible')
  const controls = scope.locator(
    'button:visible:not([disabled]),input:visible:not([disabled]),select:visible:not([disabled]),textarea:visible:not([disabled]),a:visible[href]',
  )
  const count = await controls.count()
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)
  if (overflow > 1) issues.push({ id, width, type: 'overflow', value: overflow })
  if (count) {
    await controls.first().focus()
    await controls.first().scrollIntoViewIfNeeded()
    for (let index = 0; index < Math.min(count, 30); index++) {
      await page.evaluate(
        () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))),
      )
      const state = await scope.evaluate((root) => {
        const element = document.activeElement
        if (!root.contains(element)) return { outside: true }
        const rect = element.getBoundingClientRect()
        const hit = document.elementFromPoint(
          Math.min(innerWidth - 1, Math.max(0, rect.left + rect.width / 2)),
          Math.min(innerHeight - 1, Math.max(0, rect.top + rect.height / 2)),
        )
        return {
          tag: element.tagName,
          name: element.getAttribute('aria-label') || element.id || element.textContent.trim(),
          top: rect.top,
          bottom: rect.bottom,
          visible: rect.bottom > 0 && rect.top < innerHeight,
          covered: !!hit && !(hit === element || element.contains(hit) || hit.contains(element)),
        }
      })
      if (state.outside) break
      if (!state.visible || state.covered) issues.push({ id, width, type: 'focus', state })
      await page.keyboard.press('Tab')
    }
  }
  const result = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze()
  for (const violation of result.violations)
    issues.push({
      id,
      width,
      type: 'axe',
      rule: violation.id,
      nodes: violation.nodes.map((node) => node.target),
    })
  checked.push({ id, width, controls: count })
  await page.evaluate(() => {
    document.documentElement.style.fontSize = ''
    window.scrollTo(0, 0)
  })
}
;(async () => {
  const browser = await chromium.launch({ headless: true })
  try {
    for (const width of [320, 426, 600, 960, 1280, 1400]) {
      for (const role of ['admin', 'tenant']) {
        const context = await browser.newContext({
          viewport: { width, height: width === 426 ? 923 : width === 1400 ? 880 : 900 },
          reducedMotion: 'reduce',
        })
        const page = await context.newPage()
        page.setDefaultTimeout(6000)
        await page.goto(`http://127.0.0.1:3401/${role === 'admin' ? 'admin' : 'mi'}/servicios`)
        await page.getByRole('button', { name: 'Ingresar', exact: true }).click()
        if (role === 'admin') {
          await page.getByRole('button', { name: /123456/ }).click()
          await page.getByRole('button', { name: 'Verificar e ingresar' }).click()
        }
        await page
          .locator(`.p-portal:visible [data-view="${role === 'admin' ? 'A801' : 'I501'}"]`)
          .waitFor()
        const ids = Array.from(
          { length: role === 'admin' ? 30 : 8 },
          (_, index) => `${role === 'admin' ? 'A' : 'I'}${(role === 'admin' ? 801 : 501) + index}`,
        )
        for (const id of ids) {
          console.log(`Revisando ${id} a ${width}px`)
          try {
            await audit(page, id, width)
          } catch (error) {
            console.error(`${id}: ${error.message}`)
            issues.push({ id, width, type: 'execution', message: error.message })
          }
        }
        await context.close()
      }
    }
  } finally {
    await browser.close()
    fs.writeFileSync(path.join(out, 'results.json'), JSON.stringify({ checked, issues }, null, 2))
    console.log(JSON.stringify({ out, checked: checked.length, issues }, null, 2))
    if (issues.length || checked.length !== 228) process.exitCode = 1
  }
})().catch((error) => {
  console.error(error)
  process.exitCode = 1
})
