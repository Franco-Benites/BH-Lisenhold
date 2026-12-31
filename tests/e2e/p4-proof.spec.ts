import { expect, test } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'

for (const width of [426, 1400]) {
  test(`proof demonstration recovers from an invalid file at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 })
    await page.goto('/mi/pagos')
    await page.getByRole('button', { name: 'Ingresar', exact: true }).click()
    await expect(page.locator('.p-portal:visible [data-view]')).toHaveAttribute('data-view', 'I401')
    await page
      .locator('.p-detail')
      .getByRole('button', { name: /Cómo pagar/ })
      .click()
    await expect(page.locator('.p-portal:visible [data-view]')).toHaveAttribute('data-view', 'I402')
    await page.getByRole('button', { name: 'Yape o Plin', exact: true }).click()
    await expect(page.locator('.p-portal:visible [data-view]')).toHaveAttribute('data-view', 'I403')
    await expect(page.getByText('No hay una cuenta o número real disponible.')).toBeVisible()
    await page.getByRole('button', { name: 'Transferencia', exact: true }).click()
    await page.goBack()
    await page.goBack()
    await page.goBack()
    await expect(page.locator('.p-portal:visible [data-view]')).toHaveAttribute('data-view', 'I401')
    await page.getByRole('button', { name: 'Enviar comprobante', exact: true }).click()
    const dialog = page.getByRole('dialog')
    await page.keyboard.press('Escape')
    await expect(dialog).toHaveCount(0)
    await expect(
      page.getByRole('button', { name: 'Enviar comprobante', exact: true }),
    ).toBeFocused()
    await page.keyboard.press('Enter')
    const amount = dialog.getByLabel('Monto pagado en soles (obligatorio)')
    await amount.fill('0')
    await dialog.getByRole('button', { name: 'Seleccionar archivo' }).click()
    await expect(dialog.getByRole('alert')).toContainText('Ingresa un monto mayor que cero')
    await expect(amount).toBeFocused()
    await amount.fill('125.50')
    await dialog.getByRole('button', { name: /Método de pago/ }).click()
    await dialog.getByRole('radio', { name: 'Yape' }).check()
    await dialog.getByRole('button', { name: 'Usar este método' }).click()
    await expect(amount).toHaveValue('125.50')
    await page.setViewportSize({ width: width === 426 ? 900 : 426, height: 900 })
    await expect(amount).toHaveValue('125.50')
    await page.setViewportSize({ width, height: 900 })
    await dialog.getByRole('button', { name: 'Seleccionar archivo' }).click()
    const camera = dialog.getByRole('button', { name: 'Cámara', exact: true })
    await expect(camera).toBeFocused()
    let chooser = page.waitForEvent('filechooser')
    await camera.click()
    let file = await chooser
    expect(await file.element().getAttribute('capture')).toBe('environment')
    await file.setFiles([])
    chooser = page.waitForEvent('filechooser')
    await dialog.getByRole('button', { name: 'Fotos', exact: true }).click()
    file = await chooser
    expect(await file.element().getAttribute('capture')).toBeNull()
    expect(await file.element().getAttribute('accept')).not.toContain('application/pdf')
    await file.setFiles([])
    chooser = page.waitForEvent('filechooser')
    await dialog.getByRole('button', { name: 'Archivos', exact: true }).click()
    file = await chooser
    expect(await file.element().getAttribute('accept')).toContain('application/pdf')
    await file.setFiles({
      name: 'incorrecto.txt',
      mimeType: 'text/plain',
      buffer: Buffer.from('example'),
    })
    await expect(dialog.getByRole('alert')).toContainText('Adjunta una imagen o un PDF')
    await dialog.getByLabel('Archivo de comprobante').setInputFiles({
      name: 'ejemplo.pdf',
      mimeType: 'application/pdf',
      buffer: Buffer.from('%PDF-1.4 example'),
    })
    await expect(dialog.getByText('ejemplo.pdf')).toBeVisible()
    await expect(dialog.getByText('S/ 125.50')).toBeVisible()
    await expect(dialog.getByText('Yape', { exact: true })).toBeVisible()
    await dialog.getByRole('button', { name: 'Simular fallo de envío' }).click()
    await expect(dialog.getByText('Selección conservada en esta demostración')).toBeVisible()
    await dialog.getByRole('button', { name: 'Volver a la revisión' }).click()
    await dialog.getByRole('button', { name: 'Simular fallo de envío' }).click()
    await dialog.getByRole('button', { name: 'Reintentar demostración' }).click()
    await expect(dialog.getByRole('status')).toContainText('No se envió ningún comprobante')
    await dialog.getByRole('button', { name: 'Ver seguimiento de ejemplo' }).click()
    await expect(dialog).toHaveCount(0)
    await expect(page.locator('.p-portal:visible [data-view]')).toHaveAttribute('data-view', 'I409')
    await page.getByRole('button', { name: 'Ver ejemplo de corrección' }).click()
    await page.getByRole('button', { name: 'Reemplazar archivo' }).click()
    await page
      .getByRole('dialog')
      .getByLabel('Archivo de comprobante')
      .setInputFiles({
        name: 'corregido.pdf',
        mimeType: 'application/pdf',
        buffer: Buffer.from('%PDF-1.4 example'),
      })
    await page.getByRole('dialog').getByRole('button', { name: 'Ver reenvío de ejemplo' }).click()
    await expect(page.getByRole('dialog').getByRole('status')).toContainText(
      'No se envió ningún comprobante',
    )
    await page
      .getByRole('dialog')
      .getByRole('button', { name: 'Ver seguimiento de ejemplo' })
      .click()
    await page.getByRole('button', { name: 'Ver ejemplo de confirmación' }).click()
    await page.getByRole('button', { name: 'Ver constancia de ejemplo' }).click()
    await expect(page.getByRole('button', { name: 'Descargar constancia' })).toBeDisabled()
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
  })

  test(`admin review demonstrates correction and confirmation at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 })
    await page.goto('/admin/cobros')
    await page.getByRole('button', { name: 'Ingresar', exact: true }).click()
    await page.getByRole('button', { name: 'Usar código de prueba · 123456' }).click()
    await page.getByRole('button', { name: 'Verificar e ingresar' }).click()
    await page
      .locator('.p-detail')
      .getByRole('button', { name: 'Por revisar', exact: true })
      .click()
    await page
      .locator('.p-detail')
      .getByRole('button', { name: /Lucía Torres/ })
      .click()
    if (width === 1400) {
      await page
        .locator('.p-context')
        .getByRole('button', { name: /Andrés Soto/ })
        .click()
      await expect(page.locator('.p-portal:visible [data-view]')).toHaveAttribute(
        'data-view',
        'A723',
      )
      await expect(page.locator('.p-detail')).toContainText('Andrés Soto')
      await page
        .locator('.p-context')
        .getByRole('button', { name: /Lucía Torres/ })
        .click()
      await expect(page.locator('.p-detail')).toContainText('Lucía Torres')
    }
    await page.getByRole('button', { name: 'Pedir corrección de ejemplo' }).click()
    let dialog = page.getByRole('dialog', { name: 'Pedir corrección de ejemplo' })
    await dialog.getByRole('button', { name: 'Ver corrección de ejemplo' }).click()
    await expect(dialog.getByRole('alert')).toContainText('Selecciona un motivo')
    await dialog.getByLabel('Motivo (obligatorio)').selectOption({ label: 'Fecha ilegible' })
    await dialog.getByRole('button', { name: 'Ver corrección de ejemplo' }).click()
    await expect(
      page.getByText('No se envió ningún mensaje ni se modificó un comprobante real.'),
    ).toBeVisible()
    await page.getByRole('button', { name: 'Volver a revisión' }).click()
    await page
      .locator('.p-detail')
      .getByRole('button', { name: /Andrés Soto/ })
      .click()
    await page.getByRole('button', { name: 'Pedir corrección de ejemplo' }).click()
    dialog = page.getByRole('dialog', { name: 'Pedir corrección de ejemplo' })
    await dialog.getByLabel('Motivo (obligatorio)').selectOption({ label: 'Archivo incompleto' })
    await dialog.getByRole('button', { name: 'Ver corrección de ejemplo' }).click()
    await page.getByRole('button', { name: 'Volver a revisión' }).click()
    await page
      .locator('.p-detail')
      .getByRole('button', { name: /Andrés Soto/ })
      .click()
    await page.getByRole('button', { name: 'Confirmar pago de ejemplo' }).click()
    dialog = page.getByRole('dialog', { name: 'Confirmar pago de ejemplo' })
    await dialog.getByRole('button', { name: 'Confirmar demostración' }).click()
    await expect(dialog.getByRole('alert')).toContainText('Marca la verificación')
    await dialog.getByLabel('He revisado el abono de ejemplo').check()
    await dialog.getByRole('button', { name: 'Confirmar demostración' }).click()
    await expect(page.getByText('No se confirmó ni registró ningún pago real.')).toBeVisible()
    await page.getByRole('button', { name: 'Ver pagos confirmados de ejemplo' }).click()
    await expect(page.locator('.p-portal:visible [data-view]')).toHaveAttribute('data-view', 'A717')
  })

  test(`admin collections and tenant home examples at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 })
    await page.goto('/admin/cobros')
    await page.getByRole('button', { name: 'Ingresar', exact: true }).click()
    await page.getByRole('button', { name: 'Usar código de prueba · 123456' }).click()
    await page.getByRole('button', { name: 'Verificar e ingresar' }).click()
    await page.locator('.p-detail').getByRole('button', { name: 'Vencidos', exact: true }).click()
    await page
      .locator('.p-detail')
      .getByRole('button', { name: /Elena Cruz/ })
      .click()
    await page.getByRole('button', { name: 'Registrar pago de ejemplo' }).click()
    await page.getByLabel('Fecha de ejemplo (obligatorio)').fill('')
    await page.getByRole('button', { name: 'Revisar ejemplo' }).click()
    await expect(page.locator('.p-detail').getByRole('alert')).toContainText('Selecciona una fecha')
    await expect(page.getByLabel('Fecha de ejemplo (obligatorio)')).toBeFocused()
    await page.getByLabel('Fecha de ejemplo (obligatorio)').fill('2026-07-05')
    await expect(page.getByText('Fecha seleccionada: 5 jul 2026')).toBeVisible()
    await page.getByLabel('Medio de pago de ejemplo').selectOption({ label: 'Yape' })
    await page.getByLabel('Adjuntar respaldo de ejemplo (opcional)').setInputFiles({
      name: 'respaldo.pdf',
      mimeType: 'application/pdf',
      buffer: Buffer.from('%PDF-1.4 example'),
    })
    await page.getByRole('button', { name: 'Revisar ejemplo' }).click()
    await expect(page.getByRole('dialog')).toContainText('S/ 500')
    await expect(page.getByRole('dialog')).toContainText('Yape')
    await expect(page.getByRole('dialog')).toContainText('respaldo.pdf')
    await page.getByRole('dialog').getByRole('button', { name: 'Ver resultado de ejemplo' }).click()
    await page.getByRole('button', { name: 'Volver a cobros', exact: true }).click()
    await page.locator('.p-detail').getByRole('button', { name: 'Vencidos', exact: true }).click()
    await page
      .locator('.p-detail')
      .getByRole('button', { name: /Elena Cruz/ })
      .click()
    await page
      .getByRole('button', { name: 'Preparar recordatorio de ejemplo', exact: true })
      .click()
    await page.getByRole('dialog').getByRole('button', { name: 'Ver resultado de ejemplo' }).click()
    await expect(page.getByText('No se envió ningún mensaje ni correo.')).toBeVisible()
    await page.getByRole('button', { name: 'Volver a cobros', exact: true }).click()
    await page
      .locator('.p-detail')
      .getByRole('button', { name: 'Registrar pago de ejemplo' })
      .click()
    await page.getByRole('button', { name: 'Revisar ejemplo' }).click()
    await expect(page.getByRole('dialog')).toContainText('S/ 500')
    await page.getByRole('dialog').getByRole('button', { name: 'Ver resultado de ejemplo' }).click()
    await expect(
      page.getByText('No se registró ningún pago ni se envió una constancia.'),
    ).toBeVisible()
    await page.getByRole('button', { name: 'Volver a cobros', exact: true }).click()
    await page.locator('.p-detail').getByRole('button', { name: 'Vencidos', exact: true }).click()
    await page
      .locator('.p-detail')
      .getByRole('button', { name: /Mateo Díaz/ })
      .click()
    await page.getByRole('button', { name: 'Registrar pago de ejemplo' }).click()
    await expect(page.locator('.p-detail')).toContainText('Mateo Díaz')
    await page.getByRole('button', { name: 'Revisar ejemplo' }).click()
    await expect(page.getByRole('dialog')).toContainText('S/ 600')
    await page.context().clearCookies()
    await page.goto('/mi/inicio')
    await page.getByRole('button', { name: 'Ingresar', exact: true }).click()
    await expect(page.locator('.p-portal:visible [data-view]')).toHaveAttribute('data-view', 'I201')
    await page.getByRole('button', { name: 'Ver notificaciones de ejemplo' }).click()
    await page.getByRole('button', { name: 'Marcar ejemplos como leídos' }).click()
    await expect(page.getByText('No hay avisos de ejemplo sin leer.')).toBeVisible()
    await page.getByRole('button', { name: 'Ver todas', exact: true }).click()
    await page.getByRole('button', { name: /Pago del mes de ejemplo/ }).click()
    await expect(page.locator('.p-portal:visible [data-view]')).toHaveAttribute('data-view', 'I417')
    await page
      .locator('.p-detail')
      .getByRole('button', { name: /Cómo pagar/ })
      .click()
    await page.getByRole('button', { name: 'Ver envío de comprobante' }).click()
    await expect(page.getByRole('dialog', { name: 'Enviar comprobante' })).toBeVisible()
  })

  test(`receipt correction and duplicate examples at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 })
    await page.goto('/admin/cobros')
    await page.getByRole('button', { name: 'Ingresar', exact: true }).click()
    await page.getByRole('button', { name: 'Usar código de prueba · 123456' }).click()
    await page.getByRole('button', { name: 'Verificar e ingresar' }).click()
    await page.locator('.p-detail').getByRole('button', { name: 'Pagados', exact: true }).click()
    await page
      .locator('.p-detail')
      .getByRole('button', { name: /Lucía Torres/ })
      .click()
    await expect(page.locator('.p-portal:visible [data-view]')).toHaveAttribute('data-view', 'A711')
    await expect(page.getByRole('button', { name: 'Descargar constancia' })).toBeDisabled()
    await page.getByRole('button', { name: 'Corregir cobro de ejemplo' }).click()
    const correction = page.getByRole('dialog', { name: 'Corregir cobro de ejemplo' })
    await correction.getByRole('button', { name: 'Continuar demostración' }).click()
    await expect(correction.getByRole('alert')).toContainText('Completa la fecha y el motivo')
    await correction.getByLabel('Motivo (obligatorio)').fill('Error de ejemplo')
    await correction.getByRole('button', { name: 'Continuar demostración' }).click()
    await expect(correction).toHaveCount(0)
    await expect(page.getByText('Demostración: no se modificó ningún cobro.')).toBeVisible()
    await page.getByRole('button', { name: 'Volver', exact: true }).last().click()
    await page
      .locator('.p-detail')
      .getByRole('button', { name: 'Registrar pago de ejemplo' })
      .click()
    await page.getByLabel('Escenario de ejemplo').selectOption('duplicado')
    await page.getByRole('button', { name: 'Revisar ejemplo' }).click()
    await page.getByRole('dialog').getByRole('button', { name: 'Ver pago de ejemplo' }).click()
    await expect(page.getByText('No se confirmó ni registró ningún pago real.')).toBeVisible()
  })

  test(`batch reminder requires a sample recipient at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 })
    await page.goto('/admin/cobros')
    await page.getByRole('button', { name: 'Ingresar', exact: true }).click()
    await page.getByRole('button', { name: 'Usar código de prueba · 123456' }).click()
    await page.getByRole('button', { name: 'Verificar e ingresar' }).click()
    await page.getByRole('button', { name: 'Recordar', exact: true }).click()
    const dialog = page.getByRole('dialog', { name: 'Recordatorios de ejemplo' })
    await dialog.getByLabel('Elena Cruz').uncheck()
    await dialog.getByLabel('Mateo Díaz').uncheck()
    await dialog.getByRole('button', { name: 'Ver resultado de ejemplo' }).click()
    await expect(dialog.getByRole('alert')).toContainText('Selecciona al menos un destinatario')
    await dialog.getByLabel('Elena Cruz').check()
    await dialog.getByRole('button', { name: 'Ver resultado de ejemplo' }).click()
    await expect(page.getByText('No se envió ningún mensaje ni correo.')).toBeVisible()
  })

  test(`search, filter and complete payment scenarios at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 })
    await page.goto('/admin/cobros')
    await page.getByRole('button', { name: 'Ingresar', exact: true }).click()
    await page.getByRole('button', { name: 'Usar código de prueba · 123456' }).click()
    await page.getByRole('button', { name: 'Verificar e ingresar' }).click()
    await page.locator('.p-detail').getByRole('button', { name: 'Buscar cobro' }).click()
    await page.getByLabel('Nombre o espacio').fill('Lucía')
    await expect(
      page.locator('.p-detail').getByRole('button', { name: /Andrés Soto/ }),
    ).toHaveCount(0)
    await page
      .locator('.p-detail')
      .getByRole('button', { name: /Lucía Torres/ })
      .click()
    await page
      .getByRole('button', { name: /comprobante.*ejemplo/i })
      .first()
      .click()
    await expect(
      page.getByText('Vista de ejemplo. No hay un archivo real disponible.'),
    ).toBeVisible()
    await page.goBack()
    await page.goBack()
    await page.getByRole('button', { name: 'Volver a cobros' }).click()
    await page.locator('.p-detail').getByRole('button', { name: 'Pagados', exact: true }).click()
    await page.getByLabel('Nombre o espacio').fill('')
    await page.getByRole('button', { name: 'Filtrar cobros' }).click()
    await page.getByRole('dialog').getByLabel('Método').selectOption({ label: 'Yape' })
    await page.getByRole('dialog').getByLabel('Inmueble').selectOption({ label: 'Casa Grau' })
    await page
      .getByRole('dialog')
      .getByLabel('Periodo de ejemplo')
      .selectOption({ label: 'Julio 2026' })
    await page.getByRole('dialog').getByLabel('Solo pagos parciales de ejemplo').check()
    await page.getByRole('dialog').getByRole('button', { name: 'Aplicar filtros' }).click()
    await expect(page.getByRole('dialog')).toHaveCount(0)
    await expect(
      page.locator('.p-detail').getByRole('button', { name: /Andrés Soto/ }),
    ).toBeVisible()
    await expect(
      page.locator('.p-detail').getByRole('button', { name: /Lucía Torres/ }),
    ).toHaveCount(0)
    await page.getByRole('button', { name: 'Filtrar cobros' }).click()
    await page
      .getByRole('dialog')
      .getByLabel('Periodo de ejemplo')
      .selectOption({ label: 'Junio 2026' })
    await page.getByRole('dialog').getByRole('button', { name: 'Aplicar filtros' }).click()
    await expect(page.getByRole('dialog')).toHaveCount(0)
    await expect(page.getByText('No hay resultados de ejemplo para esta búsqueda.')).toBeVisible()
    await page.getByRole('button', { name: 'Filtrar cobros' }).click()
    await page.getByRole('dialog').getByRole('button', { name: 'Limpiar filtros' }).click()
    await expect(
      page.locator('.p-detail').getByRole('button', { name: /Lucía Torres/ }),
    ).toBeVisible()
    await page.getByRole('button', { name: 'Volver a cobros' }).click()
    await page
      .locator('.p-detail')
      .getByRole('button', { name: 'Registrar pago de ejemplo' })
      .click()
    await page.getByLabel('Escenario de ejemplo').selectOption('total')
    await page.getByRole('button', { name: 'Revisar ejemplo' }).click()
    await page.getByRole('button', { name: 'Ver resultado de ejemplo' }).click()
    await expect(page.locator('.p-detail').getByRole('alert')).toContainText(
      'Marca la verificación',
    )
    await page.getByLabel('Abono de ejemplo verificado').check()
    await page.getByRole('button', { name: 'Ver resultado de ejemplo' }).click()
    await expect(page.getByText('Saldo al día · ejemplo')).toBeVisible()
  })

  test(`tenant history and notification settings at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 })
    await page.goto('/mi/inicio')
    await page.getByRole('button', { name: 'Ingresar', exact: true }).click()
    await page.getByRole('button', { name: 'Enviar comprobante', exact: true }).click()
    await expect(page.getByRole('dialog', { name: 'Enviar comprobante' })).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(page.getByRole('dialog')).toHaveCount(0)
    await page.getByRole('button', { name: 'Ver notificaciones de ejemplo' }).click()
    await page.getByRole('button', { name: 'Configurar avisos' }).click()
    await page.getByRole('button', { name: 'Ver avisos' }).click()
    await expect(page.locator('.p-portal:visible [data-view]')).toHaveAttribute('data-view', 'I202')
    await page.getByRole('button', { name: 'Configurar avisos' }).click()
    await page.getByRole('button', { name: 'Guardar preferencias' }).click()
    await expect(page.locator('.p-portal:visible [data-view]')).toHaveAttribute('data-view', 'I808')
    await page.getByRole('button', { name: 'Volver al perfil' }).click()
    await page.getByRole('button', { name: 'Inicio', exact: true }).click()
    await page.getByRole('button', { name: 'Ver ejemplo sin conexión' }).click()
    await expect(
      page.getByText('Esta es una simulación de la pantalla sin conexión.'),
    ).toBeVisible()
    await page.getByRole('button', { name: 'Volver a intentar' }).click()
    await expect(page.locator('.p-portal:visible [data-view]')).toHaveAttribute('data-view', 'I201')
    await page
      .locator('.p-detail')
      .getByRole('button', { name: /Alquiler/ })
      .first()
      .click()
    await expect(page.locator('.p-portal:visible [data-view]')).toHaveAttribute('data-view', 'I305')
    await page.getByRole('button', { name: 'Ver pagos' }).click()
    await expect(page.locator('.p-portal:visible [data-view]')).toHaveAttribute('data-view', 'I401')
    await page.goBack()
    await page.goBack()
    await page.getByRole('button', { name: 'Historial', exact: true }).click()
    await page.getByRole('button', { name: 'Ver historial de pagos de ejemplo' }).click()
    await page.getByRole('button', { name: 'Ver ejemplo sin deuda' }).click()
    await page.getByRole('button', { name: 'Ver historial de ejemplo' }).click()
    await page.getByRole('button', { name: /Pago confirmado · ejemplo/ }).click()
    await page.getByRole('button', { name: /Comprobante de ejemplo/ }).click()
    await expect(page.getByRole('button', { name: 'Descargar archivo' })).toBeDisabled()
  })

  test(`offline example returns an unsigned tenant to sign-in at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 })
    await page.goto('/mi/acceso?vista=I205')
    await expect(
      page.getByText('Esta es una simulación de la pantalla sin conexión.'),
    ).toBeVisible()
    await page.getByRole('button', { name: 'Volver a intentar' }).click()
    await expect(page.locator('.p-portal:visible [data-view]')).toHaveAttribute('data-view', 'I101')
    await page.getByRole('button', { name: 'Ingresar', exact: true }).click()
    await expect(page.locator('.p-portal:visible [data-view]')).toHaveAttribute('data-view', 'I201')
  })

  test(`notification opens the administrator proof example at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 })
    await page.goto('/admin/avisos')
    await page.getByRole('button', { name: 'Ingresar', exact: true }).click()
    await page.getByRole('button', { name: 'Usar código de prueba · 123456' }).click()
    await page.getByRole('button', { name: 'Verificar e ingresar' }).click()
    await page.getByRole('button', { name: /Comprobante de ejemplo/ }).click()
    await expect(page.locator('.p-portal:visible [data-view]')).toHaveAttribute('data-view', 'A707')
    await page.getByRole('button', { name: 'Confirmar pago de ejemplo' }).click()
    const dialog = page.getByRole('dialog', { name: 'Confirmar pago de ejemplo' })
    await dialog.getByLabel('He revisado el abono de ejemplo').check()
    await dialog.getByRole('button', { name: 'Confirmar demostración' }).click()
    await expect(page.getByText('No se confirmó ni registró ningún pago real.')).toBeVisible()
  })

  test(`billing help opens the correction example at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 })
    await page.goto('/admin/ajustes?vista=A1310')
    await page.getByRole('button', { name: 'Ingresar', exact: true }).click()
    await page.getByRole('button', { name: 'Usar código de prueba · 123456' }).click()
    await page.getByRole('button', { name: 'Verificar e ingresar' }).click()
    await page.getByRole('button', { name: '¿Cómo corrijo un cobro?' }).click()
    await expect(page.getByRole('dialog', { name: 'Corregir cobro de ejemplo' })).toBeVisible()
    await expect(page.getByRole('dialog')).toContainText('No se guarda ninguna corrección')
  })

  test(`independent tenant and administrator examples show a complete review sequence at ${width}px`, async ({
    browser,
  }) => {
    const tenantContext = await browser.newContext({
      baseURL: 'http://127.0.0.1:3399',
      viewport: { width, height: 900 },
    })
    const adminContext = await browser.newContext({
      baseURL: 'http://127.0.0.1:3399',
      viewport: { width, height: 900 },
    })
    const tenant = await tenantContext.newPage()
    const admin = await adminContext.newPage()
    try {
      await tenant.goto('/mi/pagos')
      await tenant.getByRole('button', { name: 'Ingresar', exact: true }).click()
      await tenant.getByRole('button', { name: 'Enviar comprobante', exact: true }).click()
      let dialog = tenant.getByRole('dialog')
      await dialog.getByRole('button', { name: 'Seleccionar archivo' }).click()
      await dialog.getByLabel('Archivo de comprobante').setInputFiles({
        name: 'ejemplo.pdf',
        mimeType: 'application/pdf',
        buffer: Buffer.from('%PDF-1.4 example'),
      })
      await dialog.getByRole('button', { name: 'Ver estado de ejemplo' }).click()
      await dialog.getByRole('button', { name: 'Ver seguimiento de ejemplo' }).click()
      await admin.goto('/admin/cobros')
      await admin.getByRole('button', { name: 'Ingresar', exact: true }).click()
      await admin.getByRole('button', { name: 'Usar código de prueba · 123456' }).click()
      await admin.getByRole('button', { name: 'Verificar e ingresar' }).click()
      await admin
        .locator('.p-detail')
        .getByRole('button', { name: 'Por revisar', exact: true })
        .click()
      await admin
        .locator('.p-detail')
        .getByRole('button', { name: /Lucía Torres/ })
        .click()
      await admin.getByRole('button', { name: /Comprobante de ejemplo/ }).click()
      await expect(
        admin.getByText('Vista de ejemplo. No hay un archivo real disponible.'),
      ).toBeVisible()
      await admin.getByRole('button', { name: 'Volver a revisión' }).click()
      await admin.getByRole('button', { name: 'Pedir corrección de ejemplo' }).click()
      dialog = admin.getByRole('dialog')
      await dialog.getByLabel('Motivo (obligatorio)').selectOption({ label: 'Fecha ilegible' })
      await dialog.getByRole('button', { name: 'Ver corrección de ejemplo' }).click()
      await expect(
        admin.getByText('No se envió ningún mensaje ni se modificó un comprobante real.'),
      ).toBeVisible()
      await tenant.getByRole('button', { name: 'Ver ejemplo de corrección' }).click()
      await tenant.getByRole('button', { name: 'Reemplazar archivo' }).click()
      dialog = tenant.getByRole('dialog')
      await dialog.getByLabel('Archivo de comprobante').setInputFiles({
        name: 'corregido.pdf',
        mimeType: 'application/pdf',
        buffer: Buffer.from('%PDF-1.4 example'),
      })
      await dialog.getByRole('button', { name: 'Ver reenvío de ejemplo' }).click()
      await dialog.getByRole('button', { name: 'Ver seguimiento de ejemplo' }).click()
      await admin.getByRole('button', { name: 'Volver a revisión' }).click()
      await admin
        .locator('.p-detail')
        .getByRole('button', { name: /Lucía Torres/ })
        .click()
      await admin.getByRole('button', { name: 'Confirmar pago de ejemplo' }).click()
      dialog = admin.getByRole('dialog')
      await dialog.getByLabel('He revisado el abono de ejemplo').check()
      await dialog.getByRole('button', { name: 'Confirmar demostración' }).click()
      await expect(admin.getByText('No se confirmó ni registró ningún pago real.')).toBeVisible()
      await admin.getByRole('button', { name: 'Ver constancia de ejemplo' }).click()
      await expect(admin.getByRole('button', { name: 'Descargar constancia' })).toBeDisabled()
      await expect(
        tenant.getByText('Estado de ejemplo. No se envió ningún archivo ni se modificó un pago.'),
      ).toBeVisible()
      await tenant.getByRole('button', { name: 'Ver ejemplo de confirmación' }).click()
      await tenant.getByRole('button', { name: 'Ver constancia de ejemplo' }).click()
      await expect(tenant.getByRole('button', { name: 'Descargar constancia' })).toBeDisabled()
    } finally {
      await tenantContext.close()
      await adminContext.close()
    }
  })
}

test('P4 dialog has a name, supports keyboard dismissal and passes automated accessibility checks', async ({
  page,
}) => {
  await page.setViewportSize({ width: 426, height: 900 })
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/mi/pagos')
  await page.getByRole('button', { name: 'Ingresar', exact: true }).click()
  const trigger = page.getByRole('button', { name: 'Enviar comprobante', exact: true })
  await trigger.focus()
  await page.keyboard.press('Enter')
  const dialog = page.getByRole('dialog', { name: 'Enviar comprobante' })
  await expect(dialog).toBeVisible()
  const { violations } = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
    .analyze()
  expect(
    violations.map((violation) => [violation.id, violation.nodes.map((node) => node.target)]),
  ).toEqual([])
  await page.keyboard.press('Tab')
  await expect(dialog).toContainText('El archivo no se enviará ni se guardará')
  await page.keyboard.press('Escape')
  await expect(dialog).toHaveCount(0)
  await expect(trigger).toBeFocused()
  await page.addStyleTag({ content: 'html { font-size: 200% !important; }' })
  await trigger.click()
  await expect(
    page
      .getByRole('dialog', { name: 'Enviar comprobante' })
      .getByLabel('Monto pagado en soles (obligatorio)'),
  ).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
})

test('a proof draft disappears across tabs when the stay ends', async ({ page, context }) => {
  const other = await context.newPage()
  await page.goto('/mi/pagos')
  await page.getByRole('button', { name: 'Ingresar', exact: true }).click()
  await page.getByRole('button', { name: 'Enviar comprobante', exact: true }).click()
  await page.getByRole('dialog').getByLabel('Monto pagado en soles (obligatorio)').fill('999.99')
  await other.goto('/mi/acceso')
  await other.getByRole('button', { name: 'Ingresar', exact: true }).click()
  await expect(other.locator('.p-portal:visible [data-view]')).toHaveAttribute('data-view', 'I201')
  const demo = () =>
    other
      .locator(
        'button.p-trial:visible,.p-mobile-bar:visible button[aria-label="Opciones de prueba"],.p-side:visible .p-brand',
      )
      .first()
      .click()
  await demo()
  await other.getByRole('dialog').getByText('Simular fin de estancia', { exact: true }).click()
  await expect(page.locator('.p-portal:visible [data-view]')).toHaveAttribute('data-view', 'I905')
  await expect(other.locator('.p-portal:visible [data-view]')).toHaveAttribute('data-view', 'I905')
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(other.getByRole('dialog')).toHaveCount(0)
  await demo()
  await other.getByRole('dialog').getByText('Iniciar nueva estancia', { exact: true }).click()
  await expect(other.locator('.p-portal:visible [data-view]')).toHaveAttribute('data-view', 'I101')
  await other.getByLabel('Contraseña', { exact: true }).fill('Nueva302!')
  await other.getByRole('button', { name: 'Ingresar', exact: true }).click()
  await expect(other.locator('.p-portal:visible [data-view]')).toHaveAttribute('data-view', 'I201')
  await other.getByRole('button', { name: 'Pagos', exact: true }).click()
  await other.getByRole('button', { name: 'Enviar comprobante', exact: true }).click()
  await expect(
    other.getByRole('dialog').getByLabel('Monto pagado en soles (obligatorio)'),
  ).toHaveValue('1310')
  await expect(other.locator('body')).not.toContainText('999.99')
})

test('registration fields stay visible while tabbing with 200% text', async ({ page }) => {
  await page.setViewportSize({ width: 426, height: 900 })
  await page.goto('/admin/cobros')
  await page.getByRole('button', { name: 'Ingresar', exact: true }).click()
  await page.getByRole('button', { name: 'Usar código de prueba · 123456' }).click()
  await page.getByRole('button', { name: 'Verificar e ingresar' }).click()
  await page.locator('.p-detail').getByRole('button', { name: 'Registrar pago de ejemplo' }).click()
  await page.addStyleTag({ content: 'html { font-size: 200% !important; }' })
  await page.locator('#payment-lease').focus()
  const visited = new Set<string>()
  for (let i = 0; i < 14; i++) {
    const focus = await page.evaluate(() => {
      const element = document.activeElement as HTMLElement
      const rect = element.getBoundingClientRect()
      return { id: element.id, top: rect.top, bottom: rect.bottom, height: innerHeight }
    })
    if (focus.id.startsWith('payment-')) {
      visited.add(focus.id)
      expect(focus.top, focus.id).toBeGreaterThanOrEqual(0)
      expect(focus.bottom, focus.id).toBeLessThanOrEqual(focus.height)
    }
    await page.keyboard.press('Tab')
  }
  expect([...visited]).toEqual(
    expect.arrayContaining([
      'payment-scenario',
      'payment-method',
      'payment-date',
      'payment-support',
    ]),
  )
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
})

test('enlarged payment controls remain visible above mobile navigation', async ({ page }) => {
  await page.setViewportSize({ width: 426, height: 900 })
  await page.emulateMedia({ reducedMotion: 'reduce' })
  const expectUnobscured = async (control: ReturnType<typeof page.getByRole>) => {
    await expect(control).toBeFocused()
    await expect
      .poll(() =>
        control.evaluate((element) => {
          const rect = element.getBoundingClientRect()
          const hit = document.elementFromPoint(
            rect.left + rect.width / 2,
            rect.top + rect.height / 2,
          )
          return {
            inViewport: rect.top >= 0 && rect.bottom <= innerHeight,
            unobscured:
              !!hit && (hit === element || element.contains(hit) || hit.contains(element)),
          }
        }),
      )
      .toEqual({ inViewport: true, unobscured: true })
  }
  await page.goto('/mi/pagos')
  await page.getByRole('button', { name: 'Ingresar', exact: true }).click()
  await page
    .locator('.p-detail')
    .getByRole('button', { name: /Cómo pagar/ })
    .click()
  await page.addStyleTag({
    content: 'html { font-size: 200% !important; } .p-toast { display: none !important; }',
  })
  await page.locator('.p-mobile-bar').getByRole('button', { name: 'Volver' }).focus()
  await page.keyboard.press('Tab')
  await page.keyboard.press('Tab')
  await expectUnobscured(page.getByRole('button', { name: 'Transferencia', exact: true }))
  await page.keyboard.press('Tab')
  await expectUnobscured(page.getByRole('button', { name: 'Yape o Plin', exact: true }))

  await page.goto('/admin/cobros')
  await page.getByRole('button', { name: 'Ingresar', exact: true }).click()
  await page.getByRole('button', { name: 'Usar código de prueba · 123456' }).click()
  await page.getByRole('button', { name: 'Verificar e ingresar' }).click()
  await page.addStyleTag({
    content: 'html { font-size: 200% !important; } .p-toast { display: none !important; }',
  })
  await page.locator('.p-mobile-bar').getByRole('button', { name: 'Volver' }).focus()
  const review = page.locator('.p-detail').getByRole('button', { name: 'Por revisar', exact: true })
  for (
    let i = 0;
    i < 20 && !(await review.evaluate((element) => document.activeElement === element));
    i++
  ) {
    await page.keyboard.press('Tab')
  }
  await expectUnobscured(review)
})

for (const width of [426, 1400]) {
  test(`billing and tenant home pages pass whole-page accessibility checks at ${width}px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 900 })
    await page.goto('/admin/cobros')
    await page.getByRole('button', { name: 'Ingresar', exact: true }).click()
    await page.getByRole('button', { name: 'Usar código de prueba · 123456' }).click()
    await page.getByRole('button', { name: 'Verificar e ingresar' }).click()
    await expect(page.locator('.p-portal:visible [data-view="A701"]')).toBeVisible()
    await page.mouse.move(0, 0)
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([])

    await page.goto('/mi/inicio')
    await page.getByRole('button', { name: 'Ingresar', exact: true }).click()
    await expect(page.locator('.p-portal:visible [data-view="I201"]')).toBeVisible()
    await page.mouse.move(0, 0)
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([])
  })
}
