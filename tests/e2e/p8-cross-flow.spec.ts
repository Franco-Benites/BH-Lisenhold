import { expect, test } from '@playwright/test'

for (const width of [390, 1440]) {
  test(`QR de catálogo conecta con una visita de ejemplo a ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 })
    await page.goto('/q/catalogo-ejemplo')
    await page.getByRole('link', { name: 'Abrir catálogo de ejemplo' }).click()
    await page.getByRole('link', { name: /Casa Grau · Departamento/ }).click()
    await page.getByRole('button', { name: 'Agendar visita' }).click()
    await page.getByRole('link', { name: 'Explorar solicitud de visita de ejemplo' }).click()
    await expect(page.getByRole('heading', { name: 'Agendar visita de ejemplo' })).toBeVisible()
  })

  test(`catálogo conecta con seguimiento y ubicación ficticia a ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 })
    await page.goto('/catalogo')
    await page.getByRole('button', { name: 'Explorar', exact: true }).click()
    await page.getByRole('link', { name: 'Mis visitas de ejemplo' }).click()
    await page.getByRole('button', { name: 'Ver visita confirmada de ejemplo' }).click()
    await page.getByRole('button', { name: 'Cómo llegar · ejemplo' }).click()
    const location = page.getByRole('dialog', { name: 'Cómo llegar · ejemplo' })
    await expect(location).toContainText('no abre mapas externos')
    await expect(
      location.getByRole('link', { name: 'Ver esquema local de zonas de ejemplo' }),
    ).toHaveAttribute('href', '/mapa?espacio=casa-grau')
  })

  test(`estado reservado conduce a una alerta de ejemplo a ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 })
    await page.goto('/mis-visitas')
    await page.getByRole('button', { name: 'Ver cambio de disponibilidad de ejemplo' }).click()
    await page.getByRole('link', { name: 'Ver anuncio reservado de ejemplo' }).click()
    await page.getByRole('button', { name: 'Avísame si se libera' }).click()
    await page.getByRole('link', { name: 'Explorar alertas de ejemplo' }).click()
    await expect(page.getByRole('heading', { name: 'Crear alerta de ejemplo' })).toBeVisible()
  })

  test(`contacto y alternativas no envían mensajes a ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 })
    await page.goto('/espacios/casa-grau')
    await page.getByRole('link', { name: 'Consultar · ejemplo' }).click()
    await page.getByRole('button', { name: 'Llamar por teléfono' }).click()
    await expect(page.getByRole('dialog', { name: 'Llamar a Diego' })).toContainText(
      'No se abrirá ninguna aplicación',
    )
    await page.getByRole('button', { name: 'Ver otra forma de contacto' }).click()
    await expect(page.getByRole('dialog', { name: 'Otra forma de contacto' })).toContainText(
      'No se abrió ninguna aplicación externa',
    )
    await page.getByRole('button', { name: 'Volver al mensaje' }).click()
    await page.getByLabel('Mensaje de ejemplo para WhatsApp').fill('Consulta de ejemplo')
    await page.getByRole('button', { name: 'Ver alternativa de ejemplo' }).click()
    await page.getByRole('button', { name: 'Enviar consulta de ejemplo' }).click()
    await page.getByRole('button', { name: 'Descartar mensaje' }).click()
    await expect(page.getByLabel('Pregunta (obligatoria)')).toBeVisible()
  })

  test(`alrededores y aviso ficticio llevan a sus destinos a ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 })
    await page.goto('/espacios/casa-grau')
    await page.getByRole('button', { name: 'Ubicación', exact: true }).click()
    await page.getByRole('button', { name: 'Alrededores de ejemplo' }).click()
    await page.getByRole('link', { name: 'Consultar · ejemplo' }).click()
    await expect(page.getByRole('heading', { name: 'Contacto', exact: true })).toBeVisible()
    await page.goto('/alertas')
    await page.getByLabel('Correo (obligatorio)').fill('valeria@example.com')
    await page.getByLabel('Quiero explorar los avisos de ejemplo.').check()
    await page.getByRole('button', { name: 'Continuar con el ejemplo' }).click()
    await page.getByRole('button', { name: 'Simular confirmación' }).click()
    await page.getByRole('button', { name: 'Ver aviso de ejemplo' }).click()
    await expect(
      page.getByText('Este aviso es independiente de tus filtros', { exact: false }),
    ).toBeVisible()
    await page.getByRole('link', { name: 'Ver anuncio de ejemplo' }).click()
    await expect(page).toHaveURL(/\/espacios\/casa-grau$/)
  })

  test(`condiciones conectan con contacto de ejemplo a ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 })
    await page.goto('/espacios/casa-grau')
    await page.getByRole('button', { name: 'Más detalles' }).click()
    await page.getByRole('button', { name: 'Condiciones del alquiler' }).click()
    await page.getByRole('link', { name: 'Consultar por mascotas · ejemplo' }).click()
    await page.getByRole('button', { name: 'Escribir por WhatsApp' }).click()
    await expect(page.getByRole('dialog', { name: 'Escribir a Diego' })).toContainText(
      'No se abrirá WhatsApp',
    )
  })

  test(`alerta editada conserva el distrito hacia el catálogo a ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 })
    await page.goto('/alertas')
    await page.getByLabel('Correo (obligatorio)').fill('valeria@example.com')
    await page.getByLabel('Quiero explorar los avisos de ejemplo.').check()
    await page.getByRole('button', { name: 'Continuar con el ejemplo' }).click()
    await page.getByRole('button', { name: 'Simular confirmación' }).click()
    await page.getByRole('button', { name: 'Editar preferencias' }).click()
    await page.getByLabel('Distrito').selectOption('Miraflores')
    await page.getByLabel('Correo (obligatorio)').fill('valeria@example.com')
    await page.getByRole('button', { name: 'Continuar con el ejemplo' }).click()
    await page.getByRole('button', { name: 'Simular confirmación' }).click()
    await page.getByRole('link', { name: 'Ver catálogo de ejemplo' }).click()
    await expect(page.getByLabel('Buscar por espacio o distrito')).toHaveValue('Miraflores')
    await expect(page.getByRole('heading', { name: 'No hay coincidencias' })).toBeVisible()
  })

  test(`de la ficha a la solicitud y seguimiento simulados a ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 })
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.goto('/espacios/casa-grau')
    await page.getByRole('button', { name: 'Más detalles' }).click()
    await page.getByRole('button', { name: 'Disponibilidad' }).click()
    await page.getByRole('link', { name: 'Elegir horario de ejemplo' }).click()
    await page.getByRole('button', { name: 'Continuar', exact: true }).click()
    await page.getByLabel('Nombre y apellido (obligatorio)').fill('Valeria Paz')
    await page.getByLabel('Celular peruano (obligatorio)').fill('987654321')
    await page.getByLabel('Correo (obligatorio)').fill('valeria@example.com')
    await page.getByRole('button', { name: 'Añadir una pregunta' }).click()
    await page.getByLabel('Mensaje opcional').fill('¿Se puede ver el balcón?')
    await page.getByRole('button', { name: 'Guardar nota temporal' }).click()
    await page.getByLabel('Acepto continuar con esta visita de ejemplo.').check()
    await page.getByRole('button', { name: 'Revisar solicitud de ejemplo' }).click()
    await expect(page.getByText('Pregunta de ejemplo: ¿Se puede ver el balcón?')).toBeVisible()
    await page.getByRole('button', { name: 'Simular solicitud', exact: true }).click()
    await expect(page.getByRole('status')).toContainText('no se reservó un horario')
    await page.getByRole('link', { name: 'Explorar seguimiento independiente' }).click()
    await expect(page.getByRole('heading', { name: 'Solicitud de ejemplo' })).toBeVisible()
    await page.getByRole('button', { name: 'Simular confirmación' }).click()
    await expect(page.getByRole('heading', { name: 'Visita confirmada de ejemplo' })).toBeVisible()
    await expect(page.locator('.tracking-demo')).toContainText('No corresponden a visitas reales')
  })

  test(`la solicitud virtual enlaza a una videollamada independiente a ${width}px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 900 })
    await page.goto('/espacios/casa-grau/visita')
    await page.getByRole('radio', { name: 'Videollamada' }).check()
    await page.getByRole('button', { name: 'Continuar', exact: true }).click()
    await page.getByLabel('Nombre y apellido (obligatorio)').fill('Valeria Paz')
    await page.getByLabel('Celular peruano (obligatorio)').fill('987654321')
    await page.getByLabel('Correo (obligatorio)').fill('valeria@example.com')
    await page.getByLabel('Acepto continuar con esta visita de ejemplo.').check()
    await page.getByRole('button', { name: 'Revisar solicitud de ejemplo' }).click()
    await page.getByRole('button', { name: 'Simular solicitud', exact: true }).click()
    await page.getByRole('link', { name: 'Explorar videollamada independiente' }).click()
    await expect(page.getByRole('heading', { name: 'Videollamada de ejemplo' })).toBeVisible()
    await page.getByRole('button', { name: 'Preparar videollamada de ejemplo' }).click()
    await expect(page.getByRole('dialog', { name: 'Antes de entrar · ejemplo' })).toContainText(
      'No se accede a la cámara, el micrófono ni al audio del dispositivo',
    )
  })

  test(`el interés de ejemplo abre los requisitos de la ficha a ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 })
    await page.goto('/mis-visitas')
    await page.getByRole('button', { name: 'Ver historial de ejemplo' }).click()
    await page.getByRole('button', { name: 'Explorar interés por alquilar' }).click()
    await page.getByRole('button', { name: 'Ver ficha y requisitos de ejemplo' }).click()
    await expect(page.getByRole('dialog', { name: 'Para alquilar' })).toContainText(
      'Estos requisitos son ejemplos',
    )
  })

  test(`una solicitud repetida abre un seguimiento independiente a ${width}px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 900 })
    await page.goto('/espacios/casa-grau/visita')
    await page.getByRole('button', { name: 'Continuar', exact: true }).click()
    await page.getByLabel('Nombre y apellido (obligatorio)').fill('Nombre privado de prueba')
    await page.getByLabel('Celular peruano (obligatorio)').fill('987654321')
    await page.getByLabel('Correo (obligatorio)').fill('visita@example.com')
    await page.getByLabel('Acepto continuar con esta visita de ejemplo.').check()
    await page.getByRole('button', { name: 'Revisar solicitud de ejemplo' }).click()
    await page.getByRole('button', { name: 'Simular solicitud repetida' }).click()
    await page.getByRole('link', { name: 'Explorar seguimiento independiente' }).click()
    const discard = page.getByRole('dialog', { name: 'Descartar solicitud de ejemplo' })
    await discard.getByRole('button', { name: 'Seguir editando' }).click()
    await expect(page.getByRole('dialog', { name: 'Solicitud repetida de ejemplo' })).toBeVisible()
    await page.getByRole('link', { name: 'Explorar seguimiento independiente' }).click()
    await discard.getByRole('button', { name: 'Descartar y salir' }).click()
    await expect(page.getByRole('heading', { name: 'Solicitud de ejemplo' })).toBeVisible()
    await expect(page.locator('main')).not.toContainText('Nombre privado de prueba')
    expect(page.url()).not.toContain('visita@example.com')
  })

  test(`salir de una solicitud protege el borrador temporal a ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 })
    await page.goto('/espacios/casa-grau/visita')
    await page.getByRole('button', { name: 'Continuar', exact: true }).click()
    await page.getByLabel('Nombre y apellido (obligatorio)').fill('Nombre privado de prueba')
    await page.getByRole('link', { name: 'Volver al anuncio' }).click()
    const discard = page.getByRole('dialog', { name: 'Descartar solicitud de ejemplo' })
    await expect(discard.getByRole('heading')).toBeFocused()
    await discard.getByRole('button', { name: 'Seguir editando' }).click()
    await expect(page.getByLabel('Nombre y apellido (obligatorio)')).toHaveValue(
      'Nombre privado de prueba',
    )
    const reloadConfirmation = page.waitForEvent('dialog')
    const reload = page.reload({ waitUntil: 'commit', timeout: 5000 }).catch(() => null)
    const reloadDialog = await reloadConfirmation
    expect(reloadDialog.type()).toBe('beforeunload')
    await reloadDialog.dismiss()
    await reload
    await expect(page.getByLabel('Nombre y apellido (obligatorio)')).toHaveValue(
      'Nombre privado de prueba',
    )
    await page.getByRole('link', { name: 'Volver al anuncio' }).click()
    await discard.getByRole('button', { name: 'Descartar y salir' }).click()
    await expect(page).toHaveURL(/\/espacios\/casa-grau$/)
  })

  test(`volver con el navegador protege el borrador a ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 })
    await page.goto('/espacios/casa-grau')
    await page.goto('/espacios/casa-grau/visita')
    await page.getByRole('button', { name: 'Continuar', exact: true }).click()
    await page.getByLabel('Nombre y apellido (obligatorio)').fill('Nombre privado de prueba')
    const confirmation = page.waitForEvent('dialog')
    const back = page.goBack({ waitUntil: 'commit', timeout: 5000 }).catch(() => null)
    const dialog = await confirmation
    expect(dialog.type()).toBe('beforeunload')
    await dialog.dismiss()
    await back
    await expect(page.getByLabel('Nombre y apellido (obligatorio)')).toHaveValue(
      'Nombre privado de prueba',
    )
    await page.getByRole('link', { name: 'Volver al anuncio' }).click()
    await page
      .getByRole('dialog', { name: 'Descartar solicitud de ejemplo' })
      .getByRole('button', { name: 'Descartar y salir' })
      .click()
    await expect(page).toHaveURL(/\/espacios\/casa-grau$/)
  })

  for (const id of ['minidepa', 'habitacion']) {
    test(`la ficha de ${id} conserva su contexto en la solicitud a ${width}px`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height: 900 })
      await page.emulateMedia({ reducedMotion: 'reduce' })
      await page.goto(`/espacios/${id}`)
      await page.getByRole('button', { name: 'Más detalles' }).click()
      await page.getByRole('button', { name: 'Precio y gastos' }).click()
      await page.getByRole('link', { name: 'Agendar visita de ejemplo' }).click()
      await expect(page).toHaveURL(new RegExp(`/espacios/${id}/visita$`))
      await page.getByRole('button', { name: 'Continuar', exact: true }).click()
      await page.getByLabel('Nombre y apellido (obligatorio)').fill('Valeria Paz')
      await page.getByLabel('Celular peruano (obligatorio)').fill('987654321')
      await page.getByLabel('Correo (obligatorio)').fill('valeria@example.com')
      await page.getByLabel('Acepto continuar con esta visita de ejemplo.').check()
      await page.getByRole('button', { name: 'Revisar solicitud de ejemplo' }).click()
      await page.getByRole('button', { name: 'Simular solicitud', exact: true }).click()
      await expect(page.getByRole('status')).toContainText('no se reservó un horario')
      await expect(page.locator('main')).not.toContainText('Casa Grau')
    })
  }
}
