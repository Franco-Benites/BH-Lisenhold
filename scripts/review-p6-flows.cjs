const { chromium } = require(process.cwd() + '/node_modules/playwright')
const assert = require('node:assert/strict')
;(async () => {
  const browser = await chromium.launch({ headless: true })
  let failed = 0
  for (const width of [390, 1440]) {
    const context = await browser.newContext({
      viewport: { width, height: 900 },
      reducedMotion: 'reduce',
    })
    const page = await context.newPage()
    page.setDefaultTimeout(7000)
    const detail = page.locator('.p-detail')
    const shell = page.locator('.p-portal:visible [data-view]')
    async function start(path, admin = false) {
      await page.goto('http://127.0.0.1:3399' + path)
      await page.getByRole('button', { name: 'Ingresar', exact: true }).click()
      if (admin) {
        await page.getByRole('button', { name: /123456/ }).click()
        await page.getByRole('button', { name: 'Verificar e ingresar' }).click()
      }
    }
    async function run(name, fn) {
      try {
        await fn()
        console.log('PASS ' + width + ' ' + name)
      } catch (e) {
        failed++
        console.log('FAIL ' + width + ' ' + name + ': ' + e.message.split('\n')[0])
      }
    }
    await run('I07.02', async () => {
      await start('/mi/ayuda')
      await detail.getByLabel('Buscar en ayuda').fill('pago')
      await detail.getByRole('button', { name: '¿Cómo corrijo un comprobante?' }).click()
      await detail.getByRole('button', { name: 'Ir al pago observado de ejemplo' }).click()
      assert.equal(await shell.getAttribute('data-view'), 'I410')
      await detail.getByRole('button', { name: 'Reemplazar archivo' }).click()
      await page.getByRole('dialog', { name: 'Corregir comprobante' }).waitFor()
      await page.keyboard.press('Escape')
      await detail.getByRole('button', { name: 'Consultar al administrador' }).click()
      assert.equal(await shell.getAttribute('data-view'), 'I601')
    })
    await run('I02.03', async () => {
      await start('/mi/avisos')
      await detail.getByRole('button', { name: /Mensaje de ejemplo/ }).click()
      assert.equal(await shell.getAttribute('data-view'), 'I601')
    })
    await run('I03.03', async () => {
      await start('/mi/alquiler')
      await detail.getByRole('button', { name: 'Ver contrato', exact: true }).click()
      await detail.getByRole('button', { name: 'Consultar al administrador' }).click()
      await detail.getByRole('button', { name: 'Preguntar por mi contrato' }).click()
      assert.equal(await shell.getAttribute('data-view'), 'I601')
    })
    await run('I03.04', async () => {
      await start('/mi/alquiler')
      await detail.getByRole('button', { name: /Administrador.*Contacto de ejemplo/ }).click()
      await detail.getByRole('button', { name: 'Enviar un mensaje' }).click()
      assert.equal(await shell.getAttribute('data-view'), 'I601')
    })
    await run('I03.06', async () => {
      await start('/mi/alquiler')
      await detail.getByRole('button', { name: /Administrador.*Contacto de ejemplo/ }).click()
      await detail.getByRole('button', { name: 'Reportar un problema' }).click()
      await detail.getByLabel('¿Qué ocurrió?').fill('Ejemplo de incidencia')
      await detail.getByRole('button', { name: 'Revisar reporte de ejemplo' }).click()
      await page
        .getByRole('dialog')
        .getByRole('button', { name: 'Ver resultado de ejemplo' })
        .click()
      assert.equal(await shell.getAttribute('data-view'), 'I706')
    })
    await run('I07.07', async () => {
      await start('/mi/ayuda')
      await detail.getByRole('button', { name: 'Mis solicitudes' }).click()
      await detail.getByRole('button', { name: 'Ver seguimiento de ejemplo' }).click()
      assert.equal(await shell.getAttribute('data-view'), 'I708')
      await detail.getByRole('button', { name: 'Mis solicitudes' }).click()
      await detail.getByRole('button', { name: 'Resueltas' }).click()
      assert.equal(await shell.getAttribute('data-view'), 'I709')
    })
    await run('I07.08', async () => {
      await start('/mi/ayuda')
      await detail.getByRole('button', { name: 'Escribir a Diego' }).click()
      assert.equal(await shell.getAttribute('data-view'), 'I601')
    })
    await run('I05.07 I06.05', async () => {
      await start('/mi/mensajes')
      await detail.getByRole('button', { name: 'Ver archivos compartidos de ejemplo' }).click()
      await detail.getByRole('button', { name: /Agua-julio.pdf/ }).click()
      assert.equal(await shell.getAttribute('data-view'), 'I503')
      assert.equal(
        await detail.getByRole('button', { name: 'Descargar recibo' }).isDisabled(),
        true,
      )
    })
    await run('A09.11', async () => {
      await start('/admin/inicio', true)
      await page
        .getByRole('button', { name: 'Registrar', exact: true })
        .filter({ visible: true })
        .first()
        .click()
      await page.getByRole('dialog').getByRole('button', { name: 'Incidencia' }).click()
      await detail.getByRole('button', { name: 'Ver incidencia de ejemplo' }).click()
      await detail.getByLabel('Problema').fill('Ejemplo de incidencia')
      await detail.getByRole('button', { name: 'Ver incidencia de ejemplo' }).click()
      assert.equal(await shell.getAttribute('data-view'), 'A920')
      await detail.getByRole('button', { name: 'Abiertas', exact: true }).click()
      assert.equal(await shell.getAttribute('data-view'), 'A910')
    })
    await run('A07.08', async () => {
      await start('/admin/cobros', true)
      await detail.getByRole('button', { name: 'Vencidos', exact: true }).click()
      await detail.getByRole('button', { name: 'Preparar recordatorios de ejemplo' }).click()
      await page
        .getByRole('dialog')
        .getByRole('button', { name: 'Ver resultado de ejemplo' })
        .click()
      await detail.getByRole('button', { name: 'Ver mensajes de ejemplo' }).click()
      assert.equal(await shell.getAttribute('data-view'), 'A901')
    })
    await run('A02.01', async () => {
      await start('/admin/inicio', true)
      const navigation = page.locator(width < 960 ? '.p2-bottom:visible' : '.p-side:visible')
      await navigation.getByRole('button', { name: 'Inmuebles', exact: true }).click()
      assert.equal(await shell.getAttribute('data-view'), 'A301')
      await navigation.getByRole('button', { name: 'Cobros', exact: true }).click()
      assert.equal(await shell.getAttribute('data-view'), 'A701')
      await navigation.getByRole('button', { name: 'Mensajes', exact: true }).click()
      assert.equal(await shell.getAttribute('data-view'), 'A901')
    })
    await run('A02.04', async () => {
      await start('/admin/inicio', true)
      if (width < 960) {
        await detail.getByRole('button', { name: 'Crear inmueble', exact: true }).click()
        await detail.getByRole('textbox', { name: 'Nombre', exact: true }).fill('Casa de ejemplo')
        await detail.getByLabel('Tipo de inmueble').selectOption('Casa')
        await detail.getByLabel('Distrito').fill('Pueblo Libre')
        await detail.getByLabel('Dirección privada').fill('Dirección de ejemplo')
        await detail.getByRole('button', { name: 'Continuar', exact: true }).click()
        await detail.getByRole('button', { name: 'Guardar sin foto' }).click()
        await detail.getByRole('button', { name: 'Ver inmuebles' }).click()
        await page
          .locator('.p2-bottom')
          .getByRole('button', { name: 'Inicio', exact: true })
          .click()
      }
      await page
        .getByRole('button', { name: 'Gestionar cuenta desde foto' })
        .filter({ visible: true })
        .first()
        .click()
      await page
        .getByRole('dialog', { name: 'Mi gestión' })
        .getByRole('button', { name: 'Solicitudes', exact: true })
        .click()
      assert.equal(await shell.getAttribute('data-view'), 'A910')
    })
    await context.close()
  }
  await browser.close()
  if (failed) process.exitCode = 1
})().catch((e) => {
  console.error(e)
  process.exitCode = 1
})
