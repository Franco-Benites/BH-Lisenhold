import { expect, test } from '@playwright/test'

for (const width of [390, 1440]) {
  test(`tenant message example validates and recovers at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 })
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.goto('/mi/mensajes')
    await page.getByRole('button', { name: 'Ingresar', exact: true }).click()
    const detail = page.locator('.p-detail')
    const shell = page.locator('.p-portal:visible [data-view]')
    await expect(shell).toHaveAttribute('data-view', 'I601')
    await detail.getByRole('button', { name: 'Revisar mensaje' }).click()
    await expect(detail.getByRole('alert')).toContainText('Escribe un mensaje')
    await detail.getByRole('textbox', { name: 'Mensaje', exact: true }).fill('Consulta de ejemplo')
    await detail.getByRole('button', { name: 'Revisar mensaje' }).click()
    await expect(shell).toHaveAttribute('data-view', 'I603')
    await page.getByRole('dialog').getByRole('button', { name: 'Simular fallo de envío' }).click()
    await expect(shell).toHaveAttribute('data-view', 'I608')
    await detail.getByRole('button', { name: 'Reintentar demostración' }).click()
    await expect(shell).toHaveAttribute('data-view', 'I604')
    await expect(detail.getByText('Consulta de ejemplo')).toHaveCount(1)
    await expect(detail.getByText('Resultado simulado · no enviado')).toBeVisible()
    await detail.getByRole('button', { name: 'Buscar en mensajes' }).click()
    await detail.getByLabel('Buscar en mensajes de ejemplo').fill('agua')
    await detail.getByRole('button', { name: /Agua de julio/ }).click()
    await expect(detail.locator('#tenant-message-sample')).toBeFocused()
    await detail.getByRole('button', { name: 'Ver archivos compartidos de ejemplo' }).click()
    await detail.getByRole('button', { name: 'Fotos', exact: true }).click()
    await expect(detail.getByText('No hay fotos compartidas en este ejemplo.')).toBeVisible()
    await detail.getByRole('button', { name: 'Volver al chat' }).click()
    await detail.getByRole('button', { name: 'Adjuntar' }).click()
    const attachmentDialog = page.getByRole('dialog', { name: 'Enviar un archivo de ejemplo' })
    await expect(attachmentDialog).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(attachmentDialog).toHaveCount(0)
    await expect(detail.getByRole('button', { name: 'Adjuntar' })).toBeFocused()
    await page.keyboard.press('Enter')
    const chooserPromise = page.waitForEvent('filechooser')
    await attachmentDialog.getByRole('button', { name: 'Cámara' }).click()
    const chooser = await chooserPromise
    expect(await chooser.element().getAttribute('capture')).toBe('environment')
    await chooser.setFiles([])
    await attachmentDialog.getByLabel('Archivo para el ejemplo').setInputFiles({
      name: 'ejemplo.txt',
      mimeType: 'text/plain',
      buffer: Buffer.from('ejemplo'),
    })
    await expect(attachmentDialog.getByRole('alert')).toContainText('JPG, PNG o PDF')
    await attachmentDialog.getByLabel('Archivo para el ejemplo').setInputFiles({
      name: 'ejemplo.pdf',
      mimeType: 'application/pdf',
      buffer: Buffer.from('ejemplo'),
    })
    await expect(shell).toHaveAttribute('data-view', 'I603')
    await expect(page.getByRole('dialog').getByText(/ejemplo.pdf/)).toBeVisible()
    await page.getByRole('dialog').getByRole('button', { name: 'Ver resultado de ejemplo' }).click()
    await expect(shell).toHaveAttribute('data-view', 'I604')
    await expect(detail.getByText(/ejemplo.pdf · selección temporal/)).toBeVisible()
  })

  test(`tenant help and payment entry remain separate at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 })
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.goto('/mi/ayuda')
    await page.getByRole('button', { name: 'Ingresar', exact: true }).click()
    const detail = page.locator('.p-detail')
    const shell = page.locator('.p-portal:visible [data-view]')
    await detail.getByRole('button', { name: 'Reportar un problema' }).click()
    const attachment = detail.getByRole('button', { name: 'Adjuntar foto opcional de ejemplo' })
    await expect(attachment).toHaveAttribute('aria-expanded', 'false')
    await attachment.focus()
    await page.keyboard.press('Enter')
    await expect(attachment).toHaveAttribute('aria-expanded', 'true')
    const invalidChoice = page.waitForEvent('filechooser')
    await detail.getByRole('button', { name: 'Fotos', exact: true }).click()
    await (
      await invalidChoice
    ).setFiles({
      name: 'invalido.pdf',
      mimeType: 'application/pdf',
      buffer: Buffer.from('ejemplo'),
    })
    await expect(detail.getByRole('alert')).toContainText('imagen JPG o PNG')
    const validChoice = page.waitForEvent('filechooser')
    await detail.getByRole('button', { name: 'Fotos', exact: true }).click()
    await (
      await validChoice
    ).setFiles({
      name: 'foto.png',
      mimeType: 'image/png',
      buffer: Buffer.from('ejemplo'),
    })
    await expect(attachment).toHaveAttribute('aria-expanded', 'false')
    await expect(attachment).toBeFocused()
    await expect(detail.getByText(/foto.png.*No se lee ni se guarda/)).toBeVisible()
    await detail.getByRole('button', { name: 'Revisar reporte de ejemplo' }).click()
    await expect(detail.getByRole('alert')).toContainText('Describe el problema')
    await detail.getByLabel('¿Qué ocurrió?').fill('El caño gotea')
    await detail.getByRole('button', { name: 'Revisar reporte de ejemplo' }).click()
    await expect(shell).toHaveAttribute('data-view', 'I705')
    await expect(page.getByRole('dialog').getByText(/foto.png/)).toBeVisible()
    await page.getByRole('dialog').getByRole('button', { name: 'Volver a editar' }).click()
    await expect(detail.getByLabel('¿Qué ocurrió?')).toHaveValue('El caño gotea')
    await detail.getByRole('button', { name: 'Revisar reporte de ejemplo' }).click()
    await page.getByRole('dialog').getByRole('button', { name: 'Ver resultado de ejemplo' }).click()
    await expect(detail.getByText(/No se envió ninguna solicitud/)).toBeVisible()
    await detail.getByRole('button', { name: 'Ver seguimiento de ejemplo' }).click()
    await detail.getByRole('button', { name: 'Escribir a Diego' }).click()
    await detail.getByRole('button', { name: 'Adjuntar' }).click()
    await page
      .getByRole('dialog')
      .getByRole('button', { name: 'Adjuntar un comprobante desde Pagos' })
      .click()
    await expect(shell).toHaveAttribute('data-view', 'I401')
    await detail.getByRole('button', { name: 'Enviar comprobante', exact: true }).click()
    const proof = page.getByRole('dialog')
    await expect(proof).toHaveAccessibleName('Enviar comprobante')
    await proof.getByRole('button', { name: 'Seleccionar archivo' }).click()
    await proof.getByLabel('Archivo de comprobante').setInputFiles({
      name: 'pago.pdf',
      mimeType: 'application/pdf',
      buffer: Buffer.from('ejemplo'),
    })
    await expect(proof.getByText('pago.pdf')).toBeVisible()
    await expect(proof.getByText(/no envía archivos ni registra pagos/i)).toBeVisible()
  })

  test(`administrator follows a simulated request at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 })
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.goto('/admin/mensajes')
    await page.getByRole('button', { name: 'Ingresar', exact: true }).click()
    await page.getByRole('button', { name: 'Usar código de prueba · 123456' }).click()
    await page.getByRole('button', { name: 'Verificar e ingresar' }).click()
    const detail = page.locator('.p-detail')
    const shell = page.locator('.p-portal:visible [data-view]')
    await detail.getByRole('button', { name: 'Solicitudes de ejemplo' }).click()
    await detail.getByRole('button', { name: /Caño de cocina/ }).click()
    await detail.getByRole('button', { name: 'Programar atención de ejemplo' }).click()
    await detail.getByLabel('Responsable de ejemplo').fill('')
    await detail.getByRole('button', { name: 'Ver seguimiento de ejemplo' }).click()
    await expect(detail.getByRole('alert')).toContainText('responsable')
    await detail.getByLabel('Responsable de ejemplo').fill('Equipo de ejemplo')
    await detail.getByRole('button', { name: 'Ver seguimiento de ejemplo' }).click()
    await detail.getByRole('button', { name: 'Resolver solicitud de ejemplo' }).click()
    const resolution = page.getByRole('dialog', { name: 'Resolver solicitud de ejemplo' })
    await resolution.getByRole('button', { name: 'Ver resolución de ejemplo' }).click()
    await expect(resolution.getByRole('alert')).toContainText('respuesta')
    await resolution.getByLabel('Respuesta de ejemplo').fill('Reparación ilustrativa')
    await expect(resolution.getByText('Caño de cocina · ejemplo')).toBeVisible()
    await resolution.getByRole('button', { name: 'Adjuntar foto de ejemplo' }).click()
    await resolution.getByLabel('Foto de resolución de ejemplo').setInputFiles({
      name: 'resolucion.png',
      mimeType: 'image/png',
      buffer: Buffer.from('ejemplo'),
    })
    await expect(resolution.getByText(/resolucion.png.*No se guarda ni transmite/)).toBeVisible()
    await resolution.getByRole('button', { name: 'Ver resolución de ejemplo' }).click()
    await expect(shell).toHaveAttribute('data-view', 'A915')
    await expect(detail.getByText('Resuelta · ejemplo')).toBeVisible()
  })

  test(`administrator keeps example conversations separate at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 })
    await page.goto('/admin/mensajes')
    await page.getByRole('button', { name: 'Ingresar', exact: true }).click()
    await page.getByRole('button', { name: 'Usar código de prueba · 123456' }).click()
    await page.getByRole('button', { name: 'Verificar e ingresar' }).click()
    const detail = page.locator('.p-detail')
    await detail.getByRole('button', { name: /Lucía Torres/ }).click()
    await detail.getByRole('textbox', { name: 'Mensaje' }).fill('Texto solo para Lucía')
    await detail.getByRole('button', { name: 'Revisar mensaje' }).click()
    await page.getByRole('dialog').getByRole('button', { name: 'Ver resultado de ejemplo' }).click()
    await expect(detail.getByText('Texto solo para Lucía')).toBeVisible()
    if (width < 960) {
      await page.locator('.p-mobile-bar').getByRole('button', { name: 'Volver' }).click()
      await page.locator('.p-mobile-bar').getByRole('button', { name: 'Volver' }).click()
    } else
      await page.locator('.p-side').getByRole('button', { name: 'Mensajes', exact: true }).click()
    await detail.getByRole('button', { name: /Elena Cruz/ }).click()
    await expect(detail.getByText('Texto solo para Lucía')).toHaveCount(0)
    await expect(detail.getByText('Hola, Diego. ¿Cómo se calculó el agua?')).toHaveCount(0)
    if (width < 960)
      await page.locator('.p-mobile-bar').getByRole('button', { name: 'Volver' }).click()
    else
      await page.locator('.p-side').getByRole('button', { name: 'Mensajes', exact: true }).click()
    await detail.getByRole('button', { name: /Andrés Soto/ }).click()
    await detail.getByRole('button', { name: 'Adjuntar propuesta de ejemplo' }).click()
    await detail.getByLabel('Propuesta de renovación de ejemplo').setInputFiles({
      name: 'propuesta.pdf',
      mimeType: 'application/pdf',
      buffer: Buffer.from('ejemplo'),
    })
    await expect(detail.getByText(/propuesta.pdf.*No se guarda ni transmite/)).toBeVisible()
    await detail.getByRole('button', { name: 'Preparar renovación de ejemplo' }).click()
    await expect(detail.getByText('Andrés Soto · ejemplo')).toBeVisible()
    await detail.getByRole('textbox', { name: 'Inicio' }).fill('2026-08-01')
    await detail.getByRole('textbox', { name: 'Fin' }).fill('2027-07-31')
    await detail.getByRole('button', { name: 'Confirmar demostración' }).click()
    await expect(
      detail.getByText('No se renovó ningún contrato ni se enviaron avisos.'),
    ).toBeVisible()
  })

  test(`resident entry opens only that example conversation at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 })
    await page.goto('/admin/inquilinos')
    await page.getByRole('button', { name: 'Ingresar', exact: true }).click()
    await page.getByRole('button', { name: 'Usar código de prueba · 123456' }).click()
    await page.getByRole('button', { name: 'Verificar e ingresar' }).click()
    const detail = page.locator('.p-detail')
    await detail.getByRole('button', { name: /Inquilino de ejemplo/ }).click()
    await detail.getByRole('button', { name: 'Enviar mensaje' }).click()
    await expect(
      detail.getByText('Conversación de ejemplo para Inquilino de ejemplo.'),
    ).toBeVisible()
    await expect(detail.getByText('Hola, Diego. ¿Cómo se calculó el agua?')).toHaveCount(0)
    await detail.getByRole('button', { name: 'Adjuntar' }).click()
    await expect(
      page.getByRole('dialog', { name: /Adjuntar al chat de Inquilino de ejemplo/ }),
    ).toBeVisible()
  })

  test(`end-of-stay page opens the isolated example chat at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 })
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.goto('/mi/inicio')
    await page.getByRole('button', { name: 'Ingresar', exact: true }).click()
    if (width < 960) await page.getByRole('button', { name: 'Perfil', exact: true }).click()
    else await page.locator('.p-side:visible .p-who').click()
    await page
      .locator('.p-detail')
      .getByRole('button', { name: /Mi alquiler/ })
      .click()
    const shell = page.locator('.p-portal:visible [data-view]')
    await expect(shell).toHaveAttribute('data-view', 'I907')
    await page.locator('.p-lease').getByRole('button', { name: 'Escribir a Diego' }).click()
    await expect(shell).toHaveAttribute('data-view', 'I601')
    await expect(page.locator('.p-detail')).toContainText('No se envían mensajes')
  })

  test(`utility consultation enters the contextual example at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 })
    await page.goto('/mi/servicios')
    await page.getByRole('button', { name: 'Ingresar', exact: true }).click()
    const detail = page.locator('.p-detail')
    const shell = page.locator('.p-portal:visible [data-view]')
    await detail.getByRole('button', { name: /Agua.*Reparto/ }).click()
    await detail.getByRole('button', { name: 'Consultar al administrador' }).click()
    await expect(shell).toHaveAttribute('data-view', 'I607')
    const dialog = page.getByRole('dialog', { name: 'Consulta a Diego' })
    await dialog.getByRole('button', { name: 'Ver resultado de ejemplo' }).click()
    await expect(dialog.getByRole('alert')).toContainText('Escribe un mensaje')
    await dialog.getByLabel('Mensaje').fill('Consulta ilustrativa por agua')
    await dialog.getByRole('button', { name: 'Ver resultado de ejemplo' }).click()
    await expect(shell).toHaveAttribute('data-view', 'I604')
    await expect(detail.getByText('Resultado simulado · no enviado')).toBeVisible()
  })

  test(`batch reminder and broadcast stay simulated at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 })
    await page.goto('/admin/cobros')
    await page.getByRole('button', { name: 'Ingresar', exact: true }).click()
    await page.getByRole('button', { name: 'Usar código de prueba · 123456' }).click()
    await page.getByRole('button', { name: 'Verificar e ingresar' }).click()
    await page.getByRole('button', { name: 'Recordar', exact: true }).click()
    await page
      .getByRole('dialog', { name: 'Recordatorios de ejemplo' })
      .getByRole('button', { name: 'Ver resultado de ejemplo' })
      .click()
    await page.getByRole('button', { name: 'Ver mensajes de ejemplo' }).click()
    const detail = page.locator('.p-detail')
    const shell = page.locator('.p-portal:visible [data-view]')
    await expect(shell).toHaveAttribute('data-view', 'A901')
    await detail.getByRole('button', { name: 'Aviso grupal de ejemplo' }).click()
    await detail.getByRole('button', { name: 'Revisar aviso de ejemplo' }).click()
    await expect(detail.getByRole('alert')).toContainText('Completa el asunto y el mensaje')
    await detail.getByLabel('Asunto').fill('Aviso ilustrativo')
    await detail.getByLabel('Mensaje', { exact: true }).fill('Contenido de ejemplo')
    await detail.getByRole('button', { name: 'Añadir archivo de ejemplo' }).click()
    await detail.getByLabel('Archivo del aviso de ejemplo').setInputFiles({
      name: 'aviso.pdf',
      mimeType: 'application/pdf',
      buffer: Buffer.from('ejemplo'),
    })
    await detail.getByRole('button', { name: 'Revisar aviso de ejemplo' }).click()
    const dialog = page.getByRole('dialog', { name: 'Confirmar aviso de ejemplo' })
    await expect(dialog.getByText(/aviso.pdf/)).toBeVisible()
    await dialog.getByRole('switch', { name: 'Simular aviso por correo' }).click()
    await dialog.getByRole('button', { name: 'Ver resultado de ejemplo' }).click()
    await expect(shell).toHaveAttribute('data-view', 'A909')
    await expect(detail.getByText('No se enviaron mensajes ni correos.')).toBeVisible()
  })

  test(`administrator searches, retries and opens shared water example at ${width}px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 900 })
    await page.goto('/admin/mensajes')
    await page.getByRole('button', { name: 'Ingresar', exact: true }).click()
    await page.getByRole('button', { name: 'Usar código de prueba · 123456' }).click()
    await page.getByRole('button', { name: 'Verificar e ingresar' }).click()
    const detail = page.locator('.p-detail')
    const shell = page.locator('.p-portal:visible [data-view]')
    await detail.getByRole('button', { name: 'Nuevo mensaje' }).click()
    await detail.getByLabel('Para', { exact: true }).fill('Lucía')
    await detail.getByRole('button', { name: /Lucía Torres/ }).click()
    await detail.getByRole('textbox', { name: 'Mensaje' }).fill('Consulta de ejemplo')
    await detail.getByRole('button', { name: 'Adjuntar' }).click()
    await page.getByRole('dialog').getByRole('button', { name: 'Usar recibo ilustrativo' }).click()
    await page.getByRole('dialog').getByRole('button', { name: 'Simular fallo de envío' }).click()
    await expect(shell).toHaveAttribute('data-view', 'A917')
    await detail.getByRole('button', { name: 'Reintentar demostración' }).click()
    await expect(shell).toHaveAttribute('data-view', 'A905')
    await expect(detail.getByText('Consulta de ejemplo')).toHaveCount(1)
    await detail.getByRole('button', { name: 'Buscar en el chat' }).click()
    await detail.getByLabel('Buscar en mensajes de ejemplo').fill('Consulta')
    await detail.getByRole('button', { name: 'Mensaje local de ejemplo' }).click()
    await expect(detail.locator('#admin-message-local')).toBeFocused()
    await detail.getByRole('button', { name: 'Archivos compartidos de ejemplo' }).click()
    await detail.getByRole('button', { name: /Agua-julio.pdf/ }).click()
    await expect(shell).toHaveAttribute('data-view', 'A824')
  })

  test(`help guides connect to local payment, water and lease examples at ${width}px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 900 })
    await page.goto('/mi/ayuda')
    await page.getByRole('button', { name: 'Ingresar', exact: true }).click()
    const detail = page.locator('.p-detail')
    const shell = page.locator('.p-portal:visible [data-view]')
    await detail.getByLabel('Buscar en ayuda').fill('pago')
    await detail.getByRole('button', { name: '¿Cómo registro un pago?' }).click()
    await detail.getByRole('button', { name: 'Ir a pagos' }).click()
    await expect(shell).toHaveAttribute('data-view', 'I401')
    await page.goto('/mi/ayuda')
    await page.getByRole('button', { name: 'Ingresar', exact: true }).click()
    await detail.getByRole('button', { name: '¿Cómo se reparte el agua?' }).click()
    await detail.getByRole('button', { name: 'Ir al detalle del agua' }).click()
    await expect(shell).toHaveAttribute('data-view', 'I502')
    await page.goto('/mi/ayuda')
    await page.getByRole('button', { name: 'Ingresar', exact: true }).click()
    await detail.getByRole('button', { name: '¿Dónde veo mi contrato?' }).click()
    await detail.getByRole('button', { name: 'Ver contrato de ejemplo' }).click()
    await expect(shell).toHaveAttribute('data-view', 'I302')
  })
}

test('message drafts stay in their own tab and do not survive sign-out', async ({
  page,
  context,
}) => {
  await page.goto('/mi/mensajes')
  await page.getByRole('button', { name: 'Ingresar', exact: true }).click()
  await page
    .locator('.p-detail')
    .getByRole('textbox', { name: 'Mensaje', exact: true })
    .fill('Borrador privado de prueba')
  const second = await context.newPage()
  await second.goto('/mi/mensajes')
  await second.getByRole('button', { name: 'Ingresar', exact: true }).click()
  await expect(
    second.locator('.p-detail').getByRole('textbox', { name: 'Mensaje', exact: true }),
  ).toHaveValue('')
  await second.close()
  await page
    .locator('.p-side')
    .getByRole('button', { name: /Lucía Torres/ })
    .click()
  await page.locator('.p-detail').getByRole('button', { name: 'Cerrar sesión' }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Cerrar sesión', exact: true }).click()
  await page.getByRole('button', { name: 'Ingresar', exact: true }).click()
  await page.locator('.p-side').getByRole('button', { name: 'Mensajes', exact: true }).click()
  await expect(
    page.locator('.p-detail').getByRole('textbox', { name: 'Mensaje', exact: true }),
  ).toHaveValue('')
})

test('a new stay does not inherit the previous example conversation', async ({ page }) => {
  await page.goto('/mi/mensajes')
  await page.getByRole('button', { name: 'Ingresar', exact: true }).click()
  const detail = page.locator('.p-detail')
  await detail
    .getByRole('textbox', { name: 'Mensaje', exact: true })
    .fill('Mensaje privado de la estancia anterior')
  await detail.getByRole('button', { name: 'Revisar mensaje' }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Ver resultado de ejemplo' }).click()
  await expect(detail.getByText('Mensaje privado de la estancia anterior')).toBeVisible()
  await page.locator('.p-side:visible .p-brand').click()
  await page.getByRole('dialog').getByText('Simular fin de estancia', { exact: true }).click()
  await expect(page.locator('.p-portal:visible [data-view]')).toHaveAttribute('data-view', 'I905')
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await page.locator('button.p-trial:visible').click()
  await page.getByRole('dialog').getByText('Iniciar nueva estancia', { exact: true }).click()
  await page.getByLabel('Contraseña', { exact: true }).fill('Lima2026!')
  await page.getByRole('button', { name: 'Ingresar', exact: true }).click()
  await page.getByLabel('Contraseña', { exact: true }).fill('Nueva302!')
  await page.getByRole('button', { name: 'Volver a intentar', exact: true }).click()
  await page.locator('.p-side').getByRole('button', { name: 'Mensajes', exact: true }).click()
  await expect(page.locator('.p-detail')).not.toContainText(
    'Mensaje privado de la estancia anterior',
  )
  await expect(
    page.locator('.p-detail').getByRole('textbox', { name: 'Mensaje', exact: true }),
  ).toHaveValue('')
})
