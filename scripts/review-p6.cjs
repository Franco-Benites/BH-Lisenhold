const { chromium } = require('playwright')
const fs = require('node:fs')
const path = require('node:path')

const out = path.join(process.env.TEMP, 'bh-p6-routes')
fs.mkdirSync(out, { recursive: true })
const results = []
const ids = {
  admin: Array.from({ length: 21 }, (_, i) => `A${901 + i}`),
  tenant: [
    ...Array.from({ length: 9 }, (_, i) => `I${601 + i}`),
    ...Array.from({ length: 12 }, (_, i) => `I${701 + i}`),
  ],
}
async function goView(page, id) {
  await page.evaluate((screen) => {
    const next = { ...history.state, screen }
    history.pushState(next, '', '?vista=' + screen)
    window.dispatchEvent(new PopStateEvent('popstate', { state: next }))
  }, id)
  await page.locator(`.p-portal:visible [data-view="${id}"]`).waitFor({ state: 'attached' })
  await page.evaluate(
    () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))),
  )
}
async function capture(page, id, width) {
  const base =
    {
      A904: 'A902',
      A905: 'A902',
      A917: 'A902',
      A908: 'A907',
      A909: 'A907',
      A915: 'A913',
      I603: 'I601',
      I604: 'I601',
      I608: 'I601',
      I705: 'I704',
      I706: 'I704',
    }[id] || id
  await goView(page, base)
  const detail = page.locator('.p-detail:visible')
  if (['A904', 'A905', 'A917', 'I603', 'I604', 'I608'].includes(id)) {
    const admin = id.startsWith('A')
    await detail.getByRole('textbox', { name: 'Mensaje', exact: true }).fill('Consulta de ejemplo')
    await detail.getByRole('button', { name: 'Adjuntar', exact: true }).click()
    await page
      .getByRole('dialog')
      .getByLabel(admin ? 'Archivo de ejemplo' : 'Archivo para el ejemplo', { exact: true })
      .setInputFiles({
        name: 'ejemplo.pdf',
        mimeType: 'application/pdf',
        buffer: Buffer.from('ejemplo'),
      })
    if (id === 'A905' || id === 'I604')
      await page
        .getByRole('dialog')
        .getByRole('button', { name: 'Ver resultado de ejemplo' })
        .click()
    if (id === 'A917' || id === 'I608')
      await page.getByRole('dialog').getByRole('button', { name: 'Simular fallo de envío' }).click()
  }
  if (id === 'A908' || id === 'A909') {
    await detail.getByLabel('Asunto').fill('Corte de agua de ejemplo')
    await detail
      .getByRole('textbox', { name: 'Mensaje', exact: true })
      .fill('Aviso ilustrativo de mantenimiento.')
    await detail.getByRole('button', { name: 'Revisar aviso de ejemplo' }).click()
    if (id === 'A909')
      await page
        .getByRole('dialog')
        .getByRole('button', { name: 'Ver resultado de ejemplo' })
        .click()
  }
  if (id === 'A915') {
    await detail.getByRole('button', { name: 'Resolver solicitud de ejemplo' }).click()
    const dialog = page.getByRole('dialog')
    await dialog.getByLabel('Respuesta de ejemplo').fill('Reparación ilustrativa.')
    await dialog.getByRole('button', { name: 'Ver resolución de ejemplo' }).click()
  }
  if (id === 'I705' || id === 'I706') {
    await detail.getByLabel('¿Qué ocurrió?').fill('El caño de la cocina gotea.')
    await detail.getByRole('button', { name: 'Revisar reporte de ejemplo' }).click()
    if (id === 'I706')
      await page
        .getByRole('dialog')
        .getByRole('button', { name: 'Ver resultado de ejemplo' })
        .click()
  }
  if (id === 'I702') await detail.getByLabel('Buscar en ayuda').fill('pago')
  if (id === 'A907') {
    await detail.getByLabel('Asunto').fill('Corte de agua de ejemplo')
    await detail
      .getByRole('textbox', { name: 'Mensaje', exact: true })
      .fill('Aviso ilustrativo de mantenimiento.')
  }
  if (id === 'I605') await detail.getByLabel('Buscar en mensajes de ejemplo').fill('agua')
  if (id === 'A919') await detail.getByLabel('Buscar en mensajes de ejemplo').fill('agua')
  if (id === 'I704') await detail.getByLabel('¿Qué ocurrió?').fill('El caño de la cocina gotea.')
  if (id === 'A916') await detail.getByLabel('Problema').fill('La luz del pasillo no enciende.')
  if (id === 'A921')
    await detail.getByLabel('Respuesta de ejemplo').fill('Te comparto una propuesta ilustrativa.')
  await page.locator(`.p-portal:visible [data-view="${id}"]`).waitFor({ state: 'attached' })
  await page.screenshot({
    path: path.join(out, `${id}-${width}.png`),
    fullPage: true,
    animations: 'disabled',
  })
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)
  const dialogs = await page.getByRole('dialog').count()
  await page.evaluate(() => {
    document.documentElement.style.fontSize = '200%'
  })
  const enlargedOverflow = await page.evaluate(
    () => document.documentElement.scrollWidth - innerWidth,
  )
  const scope = dialogs ? page.getByRole('dialog').last() : page.locator('.p-detail:visible')
  const controls = scope.locator(
    'button:visible:not([disabled]),input:visible:not([disabled]),select:visible:not([disabled]),textarea:visible:not([disabled]),a:visible[href]',
  )
  const count = await controls.count()
  const focusIssues = []
  if (count) {
    await page.evaluate(() => {
      if (document.activeElement instanceof HTMLElement) document.activeElement.blur()
    })
    for (let step = 0; step < 80; step++) {
      await page.keyboard.press('Tab')
      if (await scope.evaluate((root) => root.contains(document.activeElement))) break
    }
    for (let index = 0; index < Math.min(count, 8); index++) {
      await page.evaluate(
        () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))),
      )
      const state = await scope.evaluate((root) => {
        const element = document.activeElement
        if (!root.contains(element)) return { outside: true }
        const rect = element.getBoundingClientRect()
        const x = Math.min(innerWidth - 1, Math.max(0, rect.left + rect.width / 2))
        const y = Math.min(innerHeight - 1, Math.max(0, rect.top + rect.height / 2))
        const hit = document.elementFromPoint(x, y)
        return {
          outside: false,
          visible: rect.bottom > 0 && rect.top < innerHeight,
          covered: !!hit && !(hit === element || element.contains(hit) || hit.contains(element)),
          name: element.getAttribute('aria-label') || element.textContent.trim(),
          top: rect.top,
          bottom: rect.bottom,
          hit: hit?.className,
          hitText: hit?.textContent?.trim()?.slice(0, 80),
          scrollY: window.scrollY,
          scrollHeight: document.documentElement.scrollHeight,
        }
      })
      if (state.outside) {
        if (dialogs) focusIssues.push(state)
        break
      }
      if (!state.visible || state.covered) {
        await page.waitForTimeout(250)
        const updated = await scope.evaluate((root) => {
          const element = document.activeElement
          if (!root.contains(element)) return { outside: true }
          const rect = element.getBoundingClientRect()
          const x = Math.min(innerWidth - 1, Math.max(0, rect.left + rect.width / 2))
          const y = Math.min(innerHeight - 1, Math.max(0, rect.top + rect.height / 2))
          const hit = document.elementFromPoint(x, y)
          return {
            outside: false,
            visible: rect.bottom > 0 && rect.top < innerHeight,
            covered: !!hit && !(hit === element || element.contains(hit) || hit.contains(element)),
          }
        })
        if (updated.outside || !updated.visible || updated.covered) focusIssues.push(state)
      }
      await page.keyboard.press('Tab')
    }
  }
  await page.evaluate(() => {
    document.documentElement.style.fontSize = ''
    window.scrollTo(0, 0)
  })
  return { id, width, overflow, enlargedOverflow, dialogs, focusIssues }
}
;(async () => {
  const browser = await chromium.launch({ headless: true })
  try {
    for (const width of process.env.P6_WIDTHS
      ? process.env.P6_WIDTHS.split(',').map(Number)
      : [390, 1440]) {
      for (const role of ['admin', 'tenant']) {
        const context = await browser.newContext({
          viewport: { width, height: 900 },
          reducedMotion: 'reduce',
        })
        const page = await context.newPage()
        page.setDefaultTimeout(5000)
        await page.goto(`http://127.0.0.1:3401/${role === 'admin' ? 'admin' : 'mi'}/mensajes`)
        await page.getByRole('button', { name: 'Ingresar', exact: true }).click()
        if (role === 'admin') {
          await page.getByRole('button', { name: /123456/ }).click()
          await page.getByRole('button', { name: 'Verificar e ingresar' }).click()
        }
        await page
          .locator(`.p-portal:visible [data-view="${role === 'admin' ? 'A901' : 'I601'}"]`)
          .waitFor()
        for (const id of ids[role].filter(
          (item) => !process.env.P6_IDS || process.env.P6_IDS.split(',').includes(item),
        )) {
          console.log(`Capturing ${id} at ${width}px`)
          try {
            results.push(await capture(page, id, width))
          } catch (error) {
            results.push({ id, width, error: error.message })
          }
        }
        await context.close()
      }
    }
  } finally {
    await browser.close()
    fs.writeFileSync(path.join(out, 'results.json'), JSON.stringify(results, null, 2))
    const problems = results.filter(
      (item) =>
        item.error || item.overflow > 1 || item.enlargedOverflow > 1 || item.focusIssues?.length,
    )
    if (problems.length) process.exitCode = 1
    console.log(
      JSON.stringify(
        {
          out,
          count: results.length,
          problems,
        },
        null,
        2,
      ),
    )
  }
})().catch((error) => {
  console.error(error)
  process.exitCode = 1
})
