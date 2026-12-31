const AxeBuilder = require('@axe-core/playwright').default
const { chromium } = require('playwright')
const fs = require('fs'),
  path = require('path')
const out = path.join(process.env.TEMP, 'bh-p4-states')
fs.mkdirSync(out, { recursive: true })
async function view(p, id) {
  await p.evaluate((id) => {
    const s = { ...history.state, screen: id }
    history.pushState(s, '', '?vista=' + id)
    window.dispatchEvent(new PopStateEvent('popstate', { state: s }))
  }, id)
  await p.locator('.p-portal:visible [data-view="' + id + '"]').waitFor({ timeout: 5000 })
}
const issues = [],
  checked = [],
  axeIssues = []
async function snap(p, id, w) {
  await p.evaluate(() => {
    document.documentElement.style.fontSize = '200%'
    if (!document.getElementById('p4-audit-toast-style')) {
      const style = document.createElement('style')
      style.id = 'p4-audit-toast-style'
      style.textContent = '.p-toast{display:none!important}'
      document.head.append(style)
    }
    window.scrollTo(0, 0)
  })
  const dialog = p.getByRole('dialog')
  const modal = (await dialog.count()) > 0
  const scope = modal
    ? dialog
    : (await p.locator('.p-detail:visible').count())
      ? p.locator('.p-detail:visible')
      : p.locator('.p-access:visible')
  const controls = scope.locator(
    'button:visible:not([disabled]),input:visible:not([disabled]),select:visible:not([disabled]),textarea:visible:not([disabled]),a:visible[href]',
  )
  const count = await controls.count()
  const overflow = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth)
  if (overflow > 1) issues.push({ id, width: w, kind: 'overflow', detail: overflow })
  let visited = 0
  if (count) {
    await controls.first().focus()
    await controls.first().scrollIntoViewIfNeeded()
    let first = null
    for (let i = 0; i < 45; i++) {
      await p.evaluate(
        () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))),
      )
      const state = await scope.evaluate((root) => {
        const e = document.activeElement
        if (!root.contains(e)) return { outside: true }
        const r = e.getBoundingClientRect(),
          x = Math.min(innerWidth - 1, Math.max(0, r.left + r.width / 2)),
          y = Math.min(innerHeight - 1, Math.max(0, r.top + r.height / 2)),
          h = document.elementFromPoint(x, y)
        return {
          name: e.getAttribute('aria-label') || e.id || e.textContent.trim().slice(0, 35),
          top: r.top,
          bottom: r.bottom,
          height: innerHeight,
          covered: !!h && !(e === h || e.contains(h) || h.contains(e)),
          identity:
            e.tagName + ':' + (e.id || e.getAttribute('aria-label') || e.textContent.trim()),
        }
      })
      if (state.outside) {
        if (modal) issues.push({ id, width: w, kind: 'modal-trap' })
        break
      }
      if (i && state.identity === first) break
      if (!first) first = state.identity
      visited++
      if (state.bottom <= 0 || state.top >= state.height || state.covered)
        issues.push({ id, width: w, kind: 'focus', detail: state })
      await p.keyboard.press('Tab')
    }
  }
  const axe = await new AxeBuilder({ page: p }).analyze()
  for (const v of axe.violations)
    axeIssues.push({
      id,
      width: w,
      rule: v.id,
      nodes: v.nodes.map((n) => ({ target: n.target, html: n.html })),
    })
  checked.push({ id, width: w, controls: count, visited })
  await p.evaluate(() => {
    document.documentElement.style.fontSize = ''
    window.scrollTo(0, 0)
  })
  await p.screenshot({
    path: path.join(out, id + '-' + w + '.png'),
    animations: 'disabled',
    style: '.p-toast{display:none!important}',
  })
}
async function close(p) {
  await p.keyboard.press('Escape')
  await p.getByRole('dialog').waitFor({ state: 'hidden' })
}
;(async () => {
  const b = await chromium.launch({ headless: true })
  for (const w of [426, 1400]) {
    let c = await b.newContext({ viewport: { width: w, height: 900 }, reducedMotion: 'reduce' }),
      p = await c.newPage()
    p.setDefaultTimeout(6000)
    await p.addStyleTag({ content: '.p-toast{display:none!important}' })
    await p.goto('http://127.0.0.1:3401/admin/cobros')
    await p.getByRole('button', { name: 'Ingresar', exact: true }).click()
    await p.getByRole('button', { name: /123456/ }).click()
    await p.getByRole('button', { name: 'Verificar e ingresar' }).click()
    await p.locator('.p-portal:visible [data-view="A701"]').waitFor()
    for (const id of [
      'A701',
      'A702',
      'A703',
      'A705',
      'A706',
      'A707',
      'A708',
      'A710',
      'A711',
      'A713',
      'A714',
      'A716',
      'A717',
      'A721',
      'A722',
      'A726',
      'A727',
    ]) {
      await view(p, id)
      await snap(p, id, w)
    }
    for (const [id, base, button] of [
      ['A704', 'A702', /Preparar recordatorios/],
      ['A709', 'A707', /Confirmar pago/],
      ['A712', 'A707', /Pedir correcci/],
      ['A715', 'A714', /Revisar ejemplo/],
      ['A718', 'A717', /Filtrar cobros/],
      ['A720', 'A703', /Preparar recordatorio de ejemplo/],
      ['A728', 'A711', /Corregir cobro/],
    ]) {
      await view(p, base)
      await p.locator('.p-detail').getByRole('button', { name: button }).click()
      await p.getByRole('dialog').waitFor()
      await snap(p, id, w)
      await close(p)
    }
    await view(p, 'A714')
    await p.getByLabel('Escenario de ejemplo').selectOption('duplicado')
    await p.getByRole('button', { name: 'Revisar ejemplo' }).click()
    await p.getByRole('dialog').waitFor()
    await snap(p, 'A719', w)
    await close(p)
    await view(p, 'A706')
    await p.locator('.p-detail').getByRole('button', { name: /Andr/ }).click()
    await p.locator('.p-portal:visible [data-view="A723"]').waitFor()
    await snap(p, 'A723', w)
    await p
      .locator('.p-detail')
      .getByRole('button', { name: /Confirmar pago/ })
      .click()
    await p.getByRole('dialog').waitFor()
    await snap(p, 'A724', w)
    await close(p)
    await p
      .locator('.p-detail')
      .getByRole('button', { name: /Pedir correcci/ })
      .click()
    await p.getByRole('dialog').waitFor()
    await snap(p, 'A725', w)
    await close(p)
    await c.close()
    c = await b.newContext({ viewport: { width: w, height: 900 }, reducedMotion: 'reduce' })
    p = await c.newPage()
    p.setDefaultTimeout(6000)
    await p.addStyleTag({ content: '.p-toast{display:none!important}' })
    await p.goto('http://127.0.0.1:3401/mi/inicio')
    await p.getByRole('button', { name: 'Ingresar', exact: true }).click()
    await p.locator('.p-portal:visible [data-view="I201"]').waitFor()
    for (const id of [
      'I201',
      'I202',
      'I204',
      'I401',
      'I402',
      'I403',
      'I409',
      'I410',
      'I412',
      'I413',
      'I414',
      'I415',
      'I416',
      'I417',
    ]) {
      await view(p, id)
      await snap(p, id, w)
    }
    await view(p, 'I202')
    await p.getByRole('button', { name: /Marcar ejemplos/ }).click()
    await p.locator('.p-portal:visible [data-view="I203"]').waitFor()
    await snap(p, 'I203', w)
    await view(p, 'I201')
    await p.getByRole('button', { name: /Ver ejemplo sin conexi/ }).click()
    await p.locator('.p-portal:visible [data-view="I205"]').waitFor()
    await snap(p, 'I205', w)
    await p.getByRole('button', { name: 'Volver a intentar' }).click()
    await view(p, 'I401')
    await p
      .locator('.p-detail')
      .getByRole('button', { name: 'Enviar comprobante', exact: true })
      .click()
    const d = p.getByRole('dialog')
    await d.waitFor()
    await snap(p, 'I404', w)
    await d.getByRole('button', { name: /M.todo de pago/ }).click()
    await snap(p, 'I405', w)
    await d.getByRole('button', { name: /Usar este m.todo/ }).click()
    await d.getByRole('button', { name: 'Seleccionar archivo' }).click()
    await snap(p, 'I406', w)
    await d.getByLabel('Archivo de comprobante').setInputFiles({
      name: 'invalido.txt',
      mimeType: 'text/plain',
      buffer: Buffer.from('example'),
    })
    await d.getByRole('alert').waitFor()
    await snap(p, 'I407', w)
    await d.getByLabel('Archivo de comprobante').setInputFiles({
      name: 'ejemplo.pdf',
      mimeType: 'application/pdf',
      buffer: Buffer.from('%PDF-1.4 example'),
    })
    await d.getByRole('button', { name: /Simular fallo/ }).waitFor()
    await snap(p, 'I408', w)
    await d.getByRole('button', { name: /Simular fallo/ }).click()
    await d.getByRole('button', { name: /Reintentar demostraci/ }).waitFor()
    await snap(p, 'I418', w)
    await close(p)
    await view(p, 'I410')
    await p.getByRole('button', { name: 'Reemplazar archivo' }).click()
    await p.getByRole('dialog').waitFor()
    await p
      .getByRole('dialog')
      .getByLabel('Archivo de comprobante')
      .setInputFiles({
        name: 'ejemplo.pdf',
        mimeType: 'application/pdf',
        buffer: Buffer.from('%PDF-1.4 example'),
      })
    await p
      .getByRole('dialog')
      .getByRole('button', { name: /Ver reenv/ })
      .waitFor()
    await snap(p, 'I411', w)
    await close(p)
    await c.close()
    console.log('captured ' + w)
  }
  fs.writeFileSync(
    path.join(out, 'full-axe.json'),
    JSON.stringify({ checked, issues, axeIssues }, null, 2),
  )
  console.log(
    JSON.stringify({
      views: checked.length,
      controls: checked.reduce((n, x) => n + x.visited, 0),
      issues,
      axeIssues,
    }),
  )
  if (issues.length || axeIssues.length || checked.length !== 102) process.exitCode = 1
  await b.close()
})().catch((e) => {
  console.error(e)
  process.exit(1)
})
