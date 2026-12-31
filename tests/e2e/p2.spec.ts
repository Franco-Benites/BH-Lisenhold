import { expect, test } from '@playwright/test'

test('the initial administrator sign-in opens the first-property welcome', async ({ page }) => {
  await page.goto('/admin/acceso')
  await page.getByRole('button', { name: 'Ingresar', exact: true }).click()
  await page.getByRole('button', { name: 'Usar código de prueba · 123456' }).click()
  await page.getByRole('button', { name: 'Verificar e ingresar' }).click()
  await expect(page.locator('.p-portal:visible [data-view]')).toHaveAttribute('data-view', 'A211', {
    timeout: 5000,
  })
})

test('search history does not carry text into a later session', async ({ page }) => {
  await page.setViewportSize({ width: 1400, height: 880 })
  await page.goto('/admin/acceso')
  const signIn = async () => {
    await page.getByRole('button', { name: 'Ingresar', exact: true }).click()
    await page.getByRole('button', { name: 'Usar código de prueba · 123456' }).click()
    await page.getByRole('button', { name: 'Verificar e ingresar' }).click()
  }
  await signIn()
  await page.locator('.p-top').getByRole('button', { name: 'Notificaciones' }).click()
  await page
    .locator('.p-detail')
    .getByRole('button', { name: 'Volver', exact: true })
    .last()
    .click()
  await expect(page.locator('.p-portal:visible [data-view]')).toHaveAttribute('data-view', 'A211')
  await page.locator('.p-top').getByRole('button', { name: 'Buscar', exact: true }).click()
  await page
    .getByRole('searchbox', { name: 'Busca un inmueble, persona o espacio' })
    .fill('Inquilino de ejemplo')
  await page.getByRole('button', { name: 'Personas', exact: true }).click()
  await page.getByRole('button', { name: /Inquilino de ejemplo/ }).click()
  await expect(page.locator('.p-portal:visible [data-view]')).toHaveAttribute('data-view', 'A602')
  await page.goBack()
  await expect(
    page.getByRole('searchbox', { name: 'Busca un inmueble, persona o espacio' }),
  ).toHaveValue('Inquilino de ejemplo')
  await page.getByRole('button', { name: 'Todo', exact: true }).click()
  await page.getByRole('searchbox', { name: 'Busca un inmueble, persona o espacio' }).fill('101')
  await page.getByRole('button', { name: /Contrato de ejemplo/ }).click()
  await expect(page.locator('.p-portal:visible [data-view]')).toHaveAttribute('data-view', 'A510')
  await expect(
    page.getByText('Vista de demostración. No hay ningún archivo adjunto.'),
  ).toBeVisible()
  await page.goBack()
  await page
    .getByRole('searchbox', { name: 'Busca un inmueble, persona o espacio' })
    .fill('consulta privada')
  const oldEntry = await page.evaluate(() => ({ state: history.state, url: location.href }))
  expect(JSON.stringify(oldEntry.state)).not.toContain('consulta privada')
  await page.locator('.p-side').getByRole('button', { name: 'Ajustes', exact: true }).click()
  await page.getByRole('button', { name: 'Cerrar sesión', exact: true }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Cerrar sesión', exact: true }).click()
  await signIn()
  await expect(page.locator('.p-portal:visible [data-view]')).toHaveAttribute('data-view', 'A211')
  await page.evaluate(({ state, url }) => {
    const current = { state: history.state, url: location.href }
    history.pushState(state, '', url)
    history.pushState(current.state, '', current.url)
  }, oldEntry)
  await page.goBack()
  await expect(
    page.getByRole('searchbox', { name: 'Busca un inmueble, persona o espacio' }),
  ).toHaveValue('')
})

test('mobile portfolio search opens a demo resident and keeps the query on return', async ({
  page,
}) => {
  await page.setViewportSize({ width: 426, height: 923 })
  await page.goto('/admin/acceso')
  await page.getByRole('button', { name: 'Ingresar', exact: true }).click()
  await page.getByRole('button', { name: 'Usar código de prueba · 123456' }).click()
  await page.getByRole('button', { name: 'Verificar e ingresar' }).click()
  await page.getByRole('button', { name: 'Crear inmueble', exact: true }).click()
  await page.getByRole('textbox', { name: 'Nombre', exact: true }).fill('Casa Prado')
  await page.getByLabel('Tipo de inmueble').selectOption('Casa')
  await page.getByLabel('Distrito').fill('Pueblo Libre')
  await page.getByLabel('Dirección privada').fill('Jr. El Prado 420')
  await page.getByRole('button', { name: 'Continuar', exact: true }).click()
  await page.getByRole('button', { name: 'Guardar sin foto' }).click()
  await page.getByRole('button', { name: 'Ver inmuebles' }).click()
  await page.locator('.p2-bottom').getByRole('button', { name: 'Inicio', exact: true }).click()
  await page.getByRole('button', { name: 'Buscar en mi cartera' }).click()
  const search = page.getByRole('searchbox', { name: 'Busca un inmueble, persona o espacio' })
  await search.fill('sin coincidencias')
  await expect(page.getByRole('status').filter({ hasText: 'Sin resultados' })).toBeVisible()
  await page.getByRole('button', { name: 'Limpiar búsqueda' }).click()
  await expect(search).toHaveValue('')
  await search.fill('Inquilino de ejemplo')
  await page.getByRole('button', { name: 'Personas', exact: true }).click()
  await page.getByRole('button', { name: /Inquilino de ejemplo/ }).click()
  await expect(page.locator('.p-portal:visible [data-view]')).toHaveAttribute('data-view', 'A602')
  await page.goBack()
  await expect(search).toHaveValue('Inquilino de ejemplo')
  await page.getByRole('button', { name: 'Todo', exact: true }).click()
  await search.fill('101')
  await page.getByRole('button', { name: /Contrato de ejemplo/ }).click()
  await expect(page.locator('.p-portal:visible [data-view]')).toHaveAttribute('data-view', 'A510')
  await expect(
    page.getByText('Vista de demostración. No hay ningún archivo adjunto.'),
  ).toBeVisible()
})

test('an unread session cannot restore the read-notifications view', async ({ page }) => {
  await page.goto('/admin/avisos?vista=A207')
  await page.getByRole('button', { name: 'Ingresar', exact: true }).click()
  await page.getByRole('button', { name: 'Usar código de prueba · 123456' }).click()
  await page.getByRole('button', { name: 'Verificar e ingresar' }).click()
  await expect(page.locator('.p-portal:visible [data-view]')).toHaveAttribute('data-view', 'A206')
  await expect(page.getByText('Sin leer · Cobros')).toBeVisible()
})

for (const width of [426, 1400]) {
  test(`notification empty state returns to all examples at ${width}`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 })
    await page.goto('/admin/avisos')
    await page.getByRole('button', { name: 'Ingresar', exact: true }).click()
    await page.getByRole('button', { name: 'Usar código de prueba · 123456' }).click()
    await page.getByRole('button', { name: 'Verificar e ingresar' }).click()
    await page.getByRole('button', { name: 'Marcar todas como leídas' }).click()
    await expect(page.getByText('No tienes avisos sin leer.')).toBeVisible()
    await page.getByRole('button', { name: 'Ver todas', exact: true }).click()
    await expect(page.getByRole('button', { name: /Reporte de ejemplo/ })).toBeVisible()
    await expect(page.getByRole('button', { name: /Alquiler de ejemplo por vencer/ })).toBeVisible()
  })
}

test('stale occupied and history views return to the portfolio', async ({ page }) => {
  await page.goto('/admin/acceso')
  await page.getByRole('button', { name: 'Ingresar', exact: true }).click()
  await page.getByRole('button', { name: 'Usar código de prueba · 123456' }).click()
  await page.getByRole('button', { name: 'Verificar e ingresar' }).click()
  await expect(page.locator('.p-portal:visible [data-view]')).toHaveAttribute('data-view', 'A211')
  for (const view of ['A403', 'A420', 'A412', 'A413']) {
    await page.evaluate((screen) => {
      const current = { state: history.state, url: location.href }
      history.pushState(
        { ...current.state, screen, selectedUnit: 'missing', selectedProperty: 'missing' },
        '',
        `/admin/espacios?vista=${screen}`,
      )
      history.pushState(current.state, '', current.url)
    }, view)
    await page.goBack()
    await expect(page.locator('.p-portal:visible [data-view]')).toHaveAttribute('data-view', 'A301')
  }
})

test('browser history distinguishes two spaces of the same type', async ({ page }) => {
  await page.setViewportSize({ width: 1400, height: 880 })
  await page.goto('/admin/acceso')
  await page.getByRole('button', { name: 'Ingresar', exact: true }).click()
  await page.getByRole('button', { name: 'Usar código de prueba · 123456' }).click()
  await page.getByRole('button', { name: 'Verificar e ingresar' }).click()
  await page.getByRole('button', { name: 'Crear inmueble' }).click()
  await page.getByRole('textbox', { name: 'Nombre', exact: true }).fill('Casa Jardín')
  await page.getByRole('combobox', { name: 'Tipo de inmueble' }).selectOption('Casa')
  await page.getByRole('textbox', { name: 'Distrito' }).fill('Surco')
  await page.getByRole('textbox', { name: 'Dirección privada' }).fill('Calle Jardín 100')
  await page.getByRole('button', { name: 'Continuar', exact: true }).click()
  await page.getByRole('button', { name: 'Guardar sin foto' }).click()
  await page.getByRole('button', { name: 'Añadir primer espacio' }).click()
  const createRoom = async (number: string) => {
    await page.getByRole('button', { name: 'Elegir tipo de espacio' }).click()
    await page.getByRole('dialog').getByLabel('Habitación').check()
    await page.getByRole('dialog').getByRole('button', { name: 'Usar selección' }).click()
    await page.getByRole('textbox', { name: 'Número o nombre' }).fill(number)
    await page.getByRole('combobox', { name: 'Piso' }).selectOption('Primer piso')
    await page.getByRole('button', { name: 'Continuar', exact: true }).click()
    await page.getByLabel('Área').fill('16')
    await page.getByLabel('Dormitorios').fill('1')
    await page.getByLabel('Baños').fill('1')
    await page.getByRole('button', { name: 'Continuar', exact: true }).click()
    await page.getByLabel('Alquiler mensual').fill('750')
    await page.getByLabel('Garantía sugerida').fill('750')
    await page.getByRole('button', { name: 'Guardar espacio' }).click()
    await page.getByRole('button', { name: 'Volver a inmuebles' }).click()
    await page
      .locator('.p-detail')
      .getByRole('button', { name: /Casa Jardín/ })
      .click()
  }
  await createRoom('101')
  await page.getByRole('button', { name: 'Añadir espacio' }).click()
  await createRoom('102')
  await page.locator('.p-detail').getByRole('button', { name: /101/ }).click()
  await expect(page.locator('.p-detail')).toContainText('Habitación 101')
  await page.locator('.p-context').getByRole('button', { name: 'Habitación 102' }).click()
  await expect(page.locator('.p-detail')).toContainText('Habitación 102')
  await page.goBack()
  await expect(page.locator('.p-detail')).toContainText('Habitación 101')
  await page.locator('.p-month').click()
  await expect(page.getByRole('dialog', { name: 'Cambiar periodo' })).toBeVisible()
  await page.goBack()
  await expect(page.locator('.p-portal:visible [data-view]')).toHaveAttribute('data-view', 'A417')
  await page.goBack()
  await expect(page.locator('.p-portal:visible [data-view]')).toHaveAttribute('data-view', 'A304')
  await page.evaluate(() => history.go(2))
  await expect(page.locator('.p-portal:visible [data-view]')).toHaveAttribute('data-view', 'A208')
  await expect(page.getByRole('dialog', { name: 'Cambiar periodo' })).toBeVisible()
  await page.getByRole('dialog').getByRole('button', { name: 'Cancelar' }).click()
  await expect(page.locator('.p-portal:visible [data-view]')).toHaveAttribute('data-view', 'A417')
  await page.getByRole('button', { name: 'Historial de ocupación' }).click()
  await expect(page.getByText('Datos de demostración.', { exact: false })).toBeVisible()
  await page.getByRole('button', { name: /Inquilino de ejemplo/ }).click()
  await expect(page.locator('.p-portal:visible [data-view]')).toHaveAttribute('data-view', 'A413')
  await page.getByRole('button', { name: 'Volver al historial' }).click()
  await expect(page.locator('.p-portal:visible [data-view]')).toHaveAttribute('data-view', 'A412')
  await page.locator('.p-side').getByRole('button', { name: 'Inmuebles', exact: true }).click()
  await page.locator('.p-detail').getByRole('button', { name: 'Nuevo inmueble' }).click()
  await page.getByRole('textbox', { name: 'Nombre', exact: true }).fill('Casa Norte')
  await page.getByRole('combobox', { name: 'Tipo de inmueble' }).selectOption('Casa')
  await page.getByRole('textbox', { name: 'Distrito' }).fill('Surco')
  await page.getByRole('textbox', { name: 'Dirección privada' }).fill('Calle Norte 100')
  await page.getByRole('button', { name: 'Continuar', exact: true }).click()
  await page.getByRole('button', { name: 'Guardar sin foto' }).click()
  await page.getByRole('button', { name: 'Ver inmuebles' }).click()
  await page
    .locator('.p-detail')
    .getByRole('button', { name: /Casa Jardín/ })
    .click()
  await page.getByRole('button', { name: 'Administrar inmueble' }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Historial de ocupación' }).click()
  await page.locator('.p-detail').getByRole('button', { name: 'Habitación 101' }).click()
  await expect(page.locator('.p-detail')).toContainText('Casa Jardín · Habitación 101')
  await page.locator('.p-side').getByRole('button', { name: 'Inmuebles', exact: true }).click()
  await page
    .locator('.p-detail')
    .getByRole('button', { name: /Casa Jardín/ })
    .click()
  await page.getByRole('button', { name: 'Administrar inmueble' }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Archivar inmueble' }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Confirmar archivo' }).click()
  await page.locator('.p-side').getByRole('button', { name: 'Inicio', exact: true }).click()
  await page.getByRole('button', { name: 'Mi gestión' }).click()
  const management = page.getByRole('dialog', { name: 'Mi gestión' })
  await expect(management.getByRole('button', { name: 'Editar perfil' })).toBeVisible()
  await expect(management.getByRole('button', { name: 'Alquileres' })).toBeVisible()
  await management.getByRole('button', { name: 'Cerrar', exact: true }).click()
  await page.locator('.p-detail').getByRole('button', { name: 'Ocupación', exact: true }).click()
  await expect(page.locator('.p-detail')).toContainText('0 espacios disponibles de 0 registrados')
})

for (const viewport of [
  { width: 426, height: 923 },
  { width: 1400, height: 880 },
]) {
  test(`property registration validates, recovers its draft and saves once at ${viewport.width}`, async ({
    page,
  }) => {
    await page.setViewportSize(viewport)
    await page.goto('/admin/acceso')
    await page.getByRole('button', { name: 'Ingresar', exact: true }).click()
    await page.getByRole('button', { name: 'Usar código de prueba · 123456' }).click()
    await page.getByRole('button', { name: 'Verificar e ingresar' }).click()
    await expect(page.locator('.p-portal:visible [data-view]')).toHaveAttribute('data-view', 'A211')
    if (process.env.BH_SNAPSHOTS)
      await page.screenshot({
        path: `${process.env.BH_SNAPSHOTS}/A211-${viewport.width}.png`,
        animations: 'disabled',
      })
    await page.getByRole('button', { name: 'Crear inmueble', exact: true }).click()
    await page.getByRole('button', { name: 'Continuar', exact: true }).click()
    await expect(page.getByRole('textbox', { name: 'Nombre', exact: true })).toBeFocused()
    await page.getByRole('textbox', { name: 'Nombre', exact: true }).fill('Casa Prado')
    await page.getByLabel('Tipo de inmueble').selectOption('Casa')
    await page.getByLabel('Distrito').fill('Pueblo Libre')
    await page.getByLabel('Dirección privada').fill('Jr. El Prado 420')
    if (process.env.BH_SNAPSHOTS)
      await page.screenshot({
        path: `${process.env.BH_SNAPSHOTS}/A305-${viewport.width}.png`,
        animations: 'disabled',
      })
    await page.getByRole('button', { name: 'Continuar', exact: true }).click()
    const propertyPhoto = page.locator('.p-detail input[type="file"]')
    await propertyPhoto.setInputFiles({
      name: 'archivo.txt',
      mimeType: 'text/plain',
      buffer: Buffer.from('no es una imagen'),
    })
    await expect(page.locator('.p-detail [role="alert"]')).toContainText(
      'Elige un JPG o PNG de hasta 5 MB.',
    )
    await propertyPhoto.setInputFiles({
      name: 'portada.png',
      mimeType: 'image/png',
      buffer: Buffer.from(
        'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+a7xkAAAAASUVORK5CYII=',
        'base64',
      ),
    })
    await expect(page.locator('.p-detail').getByText('portada.png')).toBeVisible()
    await page.getByRole('button', { name: 'Quitar foto' }).click()
    if (process.env.BH_SNAPSHOTS)
      await page.screenshot({
        path: `${process.env.BH_SNAPSHOTS}/A306-${viewport.width}.png`,
        animations: 'disabled',
      })
    await page.getByRole('button', { name: 'Volver a los datos' }).click()
    await expect(page.getByRole('textbox', { name: 'Nombre', exact: true })).toHaveValue(
      'Casa Prado',
    )
    await page.getByRole('button', { name: 'Continuar', exact: true }).click()
    if (viewport.width < 768) {
      await page.getByRole('button', { name: 'Opciones de prueba' }).click()
      await page.getByRole('dialog').getByText('Simular fallo de red', { exact: true }).click()
      await page.getByRole('button', { name: 'Guardar sin foto' }).click()
      await expect(page.getByText('No se guardó el cambio')).toBeVisible()
      await page.getByRole('button', { name: 'Reintentar' }).click()
    } else {
      await page.getByRole('button', { name: 'Guardar sin foto' }).dblclick()
    }
    await expect(page.getByText('Casa Prado registrada')).toBeVisible()
    if (process.env.BH_SNAPSHOTS)
      await page.screenshot({
        path: `${process.env.BH_SNAPSHOTS}/A307-${viewport.width}.png`,
        animations: 'disabled',
      })
    await page.getByRole('button', { name: 'Añadir primer espacio' }).click()
    if (process.env.BH_SNAPSHOTS)
      await page.screenshot({
        path: `${process.env.BH_SNAPSHOTS}/A405-${viewport.width}.png`,
        animations: 'disabled',
      })
    await expect(page.getByRole('combobox', { name: 'Inmueble' })).toHaveValue(/.+/)
    await page.getByRole('button', { name: 'Cancelar', exact: true }).click()
    await expect(page.locator('.p-detail').getByRole('button', { name: /Casa Prado/ })).toHaveCount(
      1,
    )
    await page.goBack()
    await page.goBack()
    await expect(page.locator('.p-portal:visible [data-view]')).not.toHaveAttribute(
      'data-view',
      'A307',
    )
    await expect(page.locator('.p-detail').getByRole('button', { name: /Casa Prado/ })).toHaveCount(
      1,
    )
  })
}

test('restoring quick registration from browser history keeps its original destination', async ({
  page,
}) => {
  await page.goto('/admin/acceso')
  await page.getByRole('button', { name: 'Ingresar', exact: true }).click()
  await page.getByRole('button', { name: 'Usar código de prueba · 123456' }).click()
  await page.getByRole('button', { name: 'Verificar e ingresar' }).click()
  await expect(page.locator('.p-portal:visible [data-view]')).toHaveAttribute('data-view', 'A211')
  await page.getByRole('button', { name: 'Registrar', exact: true }).click()
  const quickActions = page.getByRole('dialog', { name: '¿Qué deseas registrar?' })
  await expect(quickActions.getByRole('button', { name: 'Inquilino', exact: true })).toBeVisible()
  await expect(quickActions.getByRole('button', { name: 'Incidencia', exact: true })).toBeVisible()
  await quickActions.getByRole('button', { name: 'Incidencia', exact: true }).click()
  await expect(page.locator('.p-portal:visible [data-view]')).toHaveAttribute('data-view', 'A916')
  await page.goBack()
  await expect(quickActions).toBeVisible()
  await page.getByRole('button', { name: 'Inmueble', exact: true }).click()
  await page.goBack()
  await page.getByRole('button', { name: 'Cancelar', exact: true }).click()
  await expect(page.locator('.p-portal:visible [data-view]')).toHaveAttribute('data-view', 'A211')
})

test('a direct registration URL requires sign-in before opening the form', async ({ page }) => {
  await page.goto('/admin/inmuebles/nuevo')
  await expect(page.locator('.p-portal:visible [data-view]')).toHaveAttribute('data-view', 'A101')
  await page.getByRole('button', { name: 'Olvidé mi contraseña' }).click()
  await page.getByRole('button', { name: 'Volver al ingreso' }).click()
  await page.getByRole('button', { name: 'Ingresar', exact: true }).click()
  await page.getByRole('button', { name: 'Usar código de prueba · 123456' }).click()
  await page.getByRole('button', { name: 'Verificar e ingresar' }).click()
  await expect(page.locator('.p-portal:visible [data-view]')).toHaveAttribute('data-view', 'A305')
})

test('a verification challenge preserves the portfolio until sign-out', async ({ page }) => {
  page.setDefaultTimeout(5000)
  await page.goto('/admin/acceso')
  await page.getByRole('button', { name: 'Ingresar', exact: true }).click()
  await page.getByRole('button', { name: 'Usar código de prueba · 123456' }).click()
  await page.getByRole('button', { name: 'Verificar e ingresar' }).click()
  await page.getByRole('button', { name: 'Crear inmueble' }).click()
  await page.getByRole('textbox', { name: 'Nombre', exact: true }).fill('Casa Prado')
  await page.getByRole('combobox', { name: 'Tipo de inmueble' }).selectOption('Casa')
  await page.getByRole('textbox', { name: 'Distrito' }).fill('Pueblo Libre')
  await page.getByRole('textbox', { name: 'Dirección privada' }).fill('Jr. El Prado 420')
  await page.getByRole('button', { name: 'Continuar', exact: true }).click()
  await page.getByRole('button', { name: 'Guardar sin foto' }).click()
  await page.getByRole('button', { name: 'Ver inmuebles' }).click()
  await page.locator('.p-month').click()
  await page.getByRole('dialog').getByRole('radio').nth(1).check()
  await page.getByRole('dialog').getByRole('button', { name: 'Aplicar periodo' }).click()
  await page.locator('.p-side').getByRole('button', { name: 'Ajustes', exact: true }).click()
  await page.locator('.p-detail').getByRole('button', { name: 'Seguridad', exact: true }).click()
  await page.getByRole('switch', { name: 'Ocultar montos al iniciar' }).click()
  await page
    .locator('.p-detail button.bh-row:visible')
    .filter({ hasText: 'Verificación en dos pasos' })
    .first()
    .click()
  await page.getByRole('button', { name: 'Enviar código de prueba' }).click()
  await page.getByRole('button', { name: 'Usar código de prueba · 123456' }).click()
  await page.getByRole('button', { name: 'Verificar e ingresar' }).click()
  await expect(page.locator('.p-portal:visible [data-view]')).toHaveAttribute('data-view', 'A1317')
  await page.locator('.p-month').click()
  await expect(page.getByRole('dialog').getByRole('radio').nth(1)).toBeChecked()
  await page.getByRole('dialog').getByRole('button', { name: 'Cancelar' }).click()
  await page.locator('.p-side').getByRole('button', { name: 'Inicio', exact: true }).click()
  await expect(page.locator('.p-portal:visible [data-view]')).toHaveAttribute('data-view', 'A201')
  await expect(page.locator('.p-detail').getByText('Casa Prado', { exact: true })).toBeVisible()
  await page.locator('.p-side').getByRole('button', { name: 'Ajustes', exact: true }).click()
  await page.locator('.p-detail').getByRole('button', { name: 'Seguridad', exact: true }).click()
  await page
    .locator('.p-detail button.bh-row:visible')
    .filter({ hasText: 'Cambiar contraseña' })
    .first()
    .click()
  await page.getByRole('button', { name: 'Olvidé mi contraseña' }).click()
  await page.getByRole('button', { name: 'Volver al ingreso' }).click()
  await page.getByRole('button', { name: 'Ingresar', exact: true }).click()
  await page.getByRole('button', { name: 'Usar código de prueba · 123456' }).click()
  await page.getByRole('button', { name: 'Verificar e ingresar' }).click()
  await expect(page.locator('.p-portal:visible [data-view]')).toHaveAttribute('data-view', 'A211')
  await page.getByRole('button', { name: 'Crear inmueble' }).click()
  await page.getByRole('textbox', { name: 'Nombre', exact: true }).fill('Casa Sur')
  await page.getByRole('combobox', { name: 'Tipo de inmueble' }).selectOption('Casa')
  await page.getByRole('textbox', { name: 'Distrito' }).fill('Pueblo Libre')
  await page.getByRole('textbox', { name: 'Dirección privada' }).fill('Jr. El Prado 420')
  await page.getByRole('button', { name: 'Continuar', exact: true }).click()
  await page.getByRole('button', { name: 'Guardar sin foto' }).click()
  await page.getByRole('button', { name: 'Ver inmuebles' }).click()
  await page.locator('.p-side').getByRole('button', { name: 'Inicio', exact: true }).click()
  await expect(page.getByRole('button', { name: 'Ocultar montos' })).toBeVisible()
  await page.locator('.p-side').getByRole('button', { name: 'Ajustes', exact: true }).click()
  await page.getByRole('button', { name: 'Cerrar sesión', exact: true }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Cerrar sesión', exact: true }).click()
  await page.getByRole('button', { name: 'Ingresar', exact: true }).click()
  await page.getByRole('button', { name: 'Usar código de prueba · 123456' }).click()
  await page.getByRole('button', { name: 'Verificar e ingresar' }).click()
  await expect(page.locator('.p-portal:visible [data-view]')).toHaveAttribute('data-view', 'A211')
  await expect(page.getByText('Casa Sur', { exact: true })).toHaveCount(0)
})

for (const width of [426, 1400]) {
  test(`register a unit and correct a repeated number at ${width}`, async ({ page }) => {
    page.setDefaultTimeout(5000)
    await page.setViewportSize({ width, height: width === 426 ? 923 : 880 })
    await page.goto('/admin/acceso')
    await page.getByRole('button', { name: 'Ingresar', exact: true }).click()
    await page.getByRole('button', { name: 'Usar código de prueba · 123456' }).click()
    await page.getByRole('button', { name: 'Verificar e ingresar' }).click()
    await expect(page.locator('.p-portal:visible [data-view]')).toHaveAttribute('data-view', 'A211')
    await page.getByRole('button', { name: 'Crear inmueble', exact: true }).click()
    await page.getByRole('textbox', { name: 'Nombre', exact: true }).fill('Casa Prado')
    await page.getByRole('combobox', { name: 'Tipo de inmueble' }).selectOption('Casa')
    await page.getByRole('textbox', { name: 'Distrito' }).fill('Pueblo Libre')
    await page.getByRole('textbox', { name: 'Dirección privada' }).fill('Jr. El Prado 420')
    await page.getByRole('button', { name: 'Continuar', exact: true }).click()
    await page.getByRole('button', { name: 'Guardar sin foto' }).click()
    await page.getByRole('button', { name: 'Añadir primer espacio' }).click()
    await page.getByRole('button', { name: 'Elegir tipo de espacio' }).click()
    await page.getByRole('dialog').getByLabel('Habitación').check()
    await page.getByRole('dialog').getByRole('button', { name: 'Cancelar' }).click()
    await expect(page.locator('.p-portal:visible [data-view]')).toHaveAttribute('data-view', 'A405')
    await page.goForward()
    await expect(page.locator('.p-portal:visible [data-view]')).toHaveAttribute('data-view', 'A406')
    await expect(page.getByRole('dialog').getByLabel('Habitación')).not.toBeChecked()
    await page.goBack()
    await expect(page.locator('.p-portal:visible [data-view]')).toHaveAttribute('data-view', 'A405')
    await page.getByRole('button', { name: 'Elegir tipo de espacio' }).click()
    await expect(page.getByRole('dialog').getByLabel('Habitación')).not.toBeChecked()
    await page.getByRole('dialog').getByLabel('Minidepartamento').check()
    await page.getByRole('dialog').getByRole('button', { name: 'Usar selección' }).click()
    await page.getByRole('textbox', { name: 'Número o nombre' }).fill('101')
    await page.getByRole('combobox', { name: 'Piso' }).selectOption('Primer piso')
    await page.getByRole('button', { name: 'Continuar', exact: true }).click()
    await expect(page.getByLabel('Área')).toBeVisible({ timeout: 5000 })
    await page.getByLabel('Área').fill('38')
    await page.getByLabel('Dormitorios').fill('1')
    await page.getByLabel('Baños').fill('1')
    await page.getByRole('button', { name: 'Continuar', exact: true }).click()
    await page.goBack()
    await page.getByLabel('Dormitorios').fill('')
    await page.getByLabel('Baños').fill('')
    await page.goForward()
    await expect(page.locator('.p-portal:visible [data-view]')).toHaveAttribute('data-view', 'A408')
    await page.getByLabel('Dormitorios').fill('1')
    await page.getByLabel('Baños').fill('1')
    await page.getByRole('button', { name: 'Continuar', exact: true }).click()
    await page.getByLabel('Alquiler mensual').fill('1250')
    await page.getByLabel('Garantía sugerida').fill('1250')
    await page.getByLabel('Fotos').setInputFiles({
      name: 'archivo.txt',
      mimeType: 'text/plain',
      buffer: Buffer.from('no es una imagen'),
    })
    await expect(page.locator('.p-detail [role="alert"]')).toContainText(
      'Elige un JPG o PNG de hasta 5 MB.',
    )
    await page.getByLabel('Fotos').setInputFiles({
      name: 'ejemplo.png',
      mimeType: 'image/png',
      buffer: Buffer.from(
        'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+a7xkAAAAASUVORK5CYII=',
        'base64',
      ),
    })
    await expect(page.getByText('Fotos seleccionadas: ejemplo.png')).toBeVisible()
    await page.getByRole('button', { name: 'Volver', exact: true }).last().click()
    await page.getByRole('button', { name: 'Continuar', exact: true }).click()
    await expect(page.getByText('Fotos seleccionadas: ejemplo.png')).toBeVisible()
    await page.getByRole('button', { name: 'Quitar fotos' }).click()
    await expect(page.getByText('Fotos seleccionadas: ejemplo.png')).toHaveCount(0)
    if (width === 426) {
      await page.getByRole('button', { name: 'Opciones de prueba' }).click()
      await page.getByRole('dialog').getByText('Simular fallo de red', { exact: true }).click()
      await page.getByRole('button', { name: 'Guardar espacio' }).click()
      await expect(page.getByText('No se guardó el cambio')).toBeVisible()
      await page.getByRole('button', { name: 'Reintentar' }).click()
    } else {
      await page.getByRole('button', { name: 'Guardar espacio' }).dblclick()
    }
    await expect(page.getByText('Minidepartamento 101 registrado')).toBeVisible()
    await page.getByRole('button', { name: 'Volver a inmuebles' }).click()
    await page.getByRole('button', { name: 'Ver disponibilidad' }).click()
    await expect(page.locator('.p-portal:visible [data-view]')).toHaveAttribute('data-view', 'A401')
    await page.locator('.p-detail').getByRole('button', { name: 'Ocupados', exact: true }).click()
    await expect(page.locator('.p-portal:visible [data-view]')).toHaveAttribute('data-view', 'A419')
    await expect(
      page.getByText('La ocupación estará disponible al integrar alquileres.'),
    ).toBeVisible()
    await page
      .locator('.p-detail')
      .getByRole('button', { name: /Minidepartamento 101/ })
      .click()
    await expect(page.getByText('Datos de demostración', { exact: true })).toBeVisible()
    if (process.env.BH_SNAPSHOTS)
      await page.screenshot({
        path: `${process.env.BH_SNAPSHOTS}/A403-${width}.png`,
        animations: 'disabled',
      })
    await page.getByRole('button', { name: 'Editar espacio' }).click()
    if (process.env.BH_SNAPSHOTS)
      await page.screenshot({
        path: `${process.env.BH_SNAPSHOTS}/A420-${width}.png`,
        animations: 'disabled',
      })
    const occupiedArea = page.getByLabel('Superficie (m²)')
    const previousArea = await occupiedArea.inputValue()
    await occupiedArea.fill('0')
    await page.getByRole('button', { name: 'Guardar cambios' }).click()
    await expect(occupiedArea).toBeFocused()
    await occupiedArea.fill(previousArea)
    await page.getByRole('button', { name: 'Guardar cambios' }).click()
    await expect(page.locator('.p-portal:visible [data-view]')).toHaveAttribute('data-view', 'A403')
    await page.evaluate(() => history.go(-3))
    await expect(page.locator('.p-portal:visible [data-view]')).toHaveAttribute('data-view', 'A419')
    await page.getByRole('button', { name: 'Ver alquileres' }).click()
    await expect(page.locator('.p-portal:visible [data-view]')).toHaveAttribute('data-view', 'A501')
    await page.goBack()
    await expect(page.locator('.p-portal:visible [data-view]')).toHaveAttribute('data-view', 'A419')
    await page.getByRole('button', { name: 'Volver al mapa' }).click()
    await page.getByRole('button', { name: 'Ver espacios libres' }).click()
    await page.getByRole('button', { name: 'Filtrar espacios' }).click()
    await page.getByRole('dialog').getByLabel('Minidepartamento').check()
    await page.getByRole('dialog').getByRole('button', { name: 'Ver resultados' }).click()
    await page
      .locator('.p-detail')
      .getByRole('button', { name: /Minidepartamento 101/ })
      .click()
    await expect(page.locator('.p-portal:visible [data-view]')).toHaveAttribute('data-view', 'A418')
    await expect(page.getByText('Monto oculto', { exact: true })).toBeVisible()
    await page.getByRole('button', { name: 'Mostrar montos', exact: true }).click()
    if (process.env.BH_SNAPSHOTS)
      await page.screenshot({
        path: `${process.env.BH_SNAPSHOTS}/A418-${width}.png`,
        animations: 'disabled',
      })
    await page.getByRole('button', { name: 'Editar espacio' }).click()
    await expect(page.locator('.p-portal:visible [data-view]')).toHaveAttribute('data-view', 'A422')
    if (process.env.BH_SNAPSHOTS)
      await page.screenshot({
        path: `${process.env.BH_SNAPSHOTS}/A422-${width}.png`,
        animations: 'disabled',
      })
    await page.getByLabel('Superficie').fill('0')
    await page.getByRole('button', { name: 'Guardar cambios' }).click()
    await expect(page.getByLabel('Superficie')).toBeFocused()
    await page.getByLabel('Superficie').fill('40')
    await page.getByLabel('Alquiler mensual').fill('1300')
    await page.getByLabel('Tipo de baño').selectOption('privado')
    await page.getByRole('button', { name: 'Guardar cambios' }).click()
    await expect(page.locator('.p-detail')).toContainText('S/ 1,300')
    await expect(page.locator('.p-detail')).toContainText('Privado')
    await page
      .locator('.p-detail')
      .getByRole('button', { name: 'Volver', exact: true })
      .last()
      .click()
    await expect(page.locator('.p-portal:visible [data-view]')).toHaveAttribute('data-view', 'A402')
    await page.getByRole('button', { name: 'Filtrar espacios' }).click()
    await expect(page.locator('.p-portal:visible [data-view]')).toHaveAttribute('data-view', 'A416')
    await expect(page.getByRole('dialog').getByLabel('Minidepartamento')).toBeChecked()
    await page.getByRole('dialog').getByLabel('Departamento', { exact: true }).check()
    await page.getByRole('dialog').getByRole('button', { name: 'Ver resultados' }).click()
    await expect(page.getByText('No hay espacios disponibles para este filtro.')).toBeVisible()
    await page.evaluate(
      () =>
        new Promise<void>((resolve) => {
          window.addEventListener('popstate', () => resolve(), { once: true })
          history.back()
        }),
    )
    await expect(
      page.locator('.p-detail').getByRole('button', { name: /Minidepartamento 101/ }),
    ).toBeVisible()
    await page.getByRole('button', { name: 'Filtrar espacios' }).click()
    await expect(page.locator('.p-portal:visible [data-view]')).toHaveAttribute('data-view', 'A416')
    await expect(page.getByRole('dialog').getByLabel('Minidepartamento')).toBeChecked()
    await page.getByRole('dialog').getByRole('button', { name: 'Cancelar' }).click()
    await page.getByRole('button', { name: 'Volver al mapa' }).click()
    await page
      .locator('.p-detail')
      .getByRole('button', { name: 'Volver', exact: true })
      .last()
      .click()
    await page.getByRole('button', { name: 'Registrar', exact: true }).click()
    await page.getByRole('button', { name: 'Espacio', exact: true }).click()
    await expect(page.getByRole('combobox', { name: 'Inmueble' })).toHaveValue('')
    await page.getByRole('combobox', { name: 'Inmueble' }).selectOption({ label: 'Casa Prado' })
    await page.getByRole('button', { name: 'Elegir tipo de espacio' }).click()
    await page.getByRole('dialog').getByLabel('Habitación').check()
    await page.getByRole('dialog').getByRole('button', { name: 'Usar selección' }).click()
    await page.getByRole('textbox', { name: 'Número o nombre' }).fill('101')
    await page.getByRole('combobox', { name: 'Piso' }).selectOption('Primer piso')
    await page.getByRole('button', { name: 'Continuar', exact: true }).click()
    await expect(page.getByRole('dialog', { name: 'Número repetido' })).toBeVisible()
    await page.getByRole('dialog').getByRole('button', { name: 'Abrir ficha existente' }).click()
    await expect(
      page.getByText('Al abrir la ficha existente se descartará este registro sin guardar.'),
    ).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(page.locator('.p-portal:visible [data-view]')).toHaveAttribute('data-view', 'A405')
    await page.goForward()
    await expect(
      page.getByRole('dialog').getByRole('button', { name: 'Abrir ficha existente' }),
    ).toBeVisible()
    await page.getByRole('dialog').getByRole('button', { name: 'Abrir ficha existente' }).click()
    await page.getByRole('dialog').getByRole('button', { name: 'Conservar registro' }).click()
    await page.getByRole('dialog').getByRole('button', { name: 'Corregir número' }).click()
    await expect(page.locator('.p-portal:visible [data-view]')).toHaveAttribute('data-view', 'A405')
    await page.getByRole('textbox', { name: 'Número o nombre' }).fill('102')
    await page.goForward()
    await expect(page.getByText('El número ya no está repetido.')).toBeVisible()
    await expect(page.locator('.p-portal:visible [data-view]')).toHaveAttribute('data-view', 'A405')
    await page.getByRole('textbox', { name: 'Número o nombre' }).fill('101')
    await page.getByRole('button', { name: 'Continuar', exact: true }).click()
    await page.getByRole('dialog').getByLabel('Número').fill('102')
    await page.getByRole('dialog').getByRole('button', { name: 'Corregir número' }).click()
    await expect(page.getByRole('textbox', { name: 'Número o nombre' })).toHaveValue('102')
    await page.getByRole('button', { name: 'Continuar', exact: true }).click()
    await expect(page.getByLabel('Área')).toBeVisible()
    await page.getByLabel('Área').fill('16')
    await page.getByLabel('Dormitorios').fill('1')
    await page.getByLabel('Baños').fill('1')
    await page.getByLabel('Tipo de baño').selectOption('compartido')
    await page.getByRole('button', { name: 'Continuar', exact: true }).click()
    await page.getByLabel('Alquiler mensual').fill('750')
    await page.getByLabel('Garantía sugerida').fill('750')
    await page.getByLabel('Fotos').setInputFiles({
      name: 'habitacion.png',
      mimeType: 'image/png',
      buffer: Buffer.from(
        'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+a7xkAAAAASUVORK5CYII=',
        'base64',
      ),
    })
    await page.getByRole('button', { name: 'Guardar espacio' }).click()
    await page.getByRole('button', { name: 'Volver a inmuebles' }).click()
    await page
      .locator('.p-detail')
      .getByRole('button', { name: /Casa Prado/ })
      .click()
    await page.locator('.p-detail').getByRole('button', { name: /102/ }).click()
    await expect(page.locator('.p-portal:visible [data-view]')).toHaveAttribute('data-view', 'A417')
    await expect(page.getByRole('img', { name: 'Foto de Habitación 102' })).toBeVisible()
    if (width === 1400) {
      await expect(page.locator('.p-context')).toContainText('Casa Prado')
      await expect(page.locator('.p-context')).toContainText('Habitación 102')
      await expect(page.locator('.p-context')).toContainText('Minidepartamento 101')
      await page.locator('.p-context').getByRole('button', { name: 'Minidepartamento 101' }).click()
      await expect(page.locator('.p-portal:visible [data-view]')).toHaveAttribute(
        'data-view',
        'A418',
      )
      await expect(page.getByRole('img', { name: 'Foto de Habitación 102' })).toHaveCount(0)
      await page.locator('.p-context').getByRole('button', { name: 'Habitación 102' }).click()
      await expect(page.getByRole('img', { name: 'Foto de Habitación 102' })).toBeVisible()
    }
    if (process.env.BH_SNAPSHOTS)
      await page.screenshot({
        path: `${process.env.BH_SNAPSHOTS}/A417-${width}.png`,
        animations: 'disabled',
      })
    await expect(page.locator('.p-detail')).toContainText('Compartido')
    await page.getByRole('button', { name: 'Editar espacio' }).click()
    await expect(page.locator('.p-portal:visible [data-view]')).toHaveAttribute('data-view', 'A421')
    if (process.env.BH_SNAPSHOTS)
      await page.screenshot({
        path: `${process.env.BH_SNAPSHOTS}/A421-${width}.png`,
        animations: 'disabled',
      })
    await expect(page.getByLabel('Tipo de baño')).toHaveValue('compartido')
    await page.getByRole('button', { name: 'Cancelar', exact: true }).click()
    await page
      .locator('.p-detail')
      .getByRole('button', { name: 'Volver', exact: true })
      .last()
      .click()
    await page
      .locator('.p-detail')
      .getByRole('button', { name: 'Volver', exact: true })
      .last()
      .click()
    await page.getByRole('button', { name: 'Inicio', exact: true }).first().click()
    await expect(page.locator('.p-portal:visible [data-view]')).toHaveAttribute(
      'data-view',
      'A201',
      { timeout: 5000 },
    )
    await expect(page.locator('.p-detail').getByText('Casa Prado', { exact: true })).toBeVisible()
    await page.locator('.p-detail').getByRole('button', { name: 'Mi gestión' }).click()
    await expect(page.getByRole('dialog', { name: 'Mi gestión' })).toBeVisible()
    await page.getByRole('dialog').getByRole('button', { name: 'Cerrar', exact: true }).click()
    await expect(
      page.locator('.p-detail').getByRole('button', { name: 'Mi gestión' }),
    ).toBeFocused()
    await page.locator('.p-detail').getByRole('button', { name: 'Cambiar periodo' }).click()
    await expect(page.getByRole('dialog', { name: 'Cambiar periodo' })).toBeVisible()
    await expect(page.locator('.p-portal:visible [data-view]')).toHaveAttribute('data-view', 'A208')
    await page.getByRole('dialog').getByRole('radio').nth(1).check()
    await page.getByRole('dialog').getByRole('button', { name: 'Cancelar' }).click()
    await page.locator('.p-detail').getByRole('button', { name: 'Cambiar periodo' }).click()
    await expect(page.getByRole('dialog').getByRole('radio').first()).toBeChecked()
    await page.getByRole('dialog').getByRole('radio').nth(1).check()
    await page.getByRole('dialog').getByRole('button', { name: 'Aplicar periodo' }).click()
    await page.locator('.p-detail').getByRole('button', { name: 'Cambiar periodo' }).click()
    await expect(page.getByRole('dialog').getByRole('radio').nth(1)).toBeChecked()
    await page.getByRole('dialog').getByRole('button', { name: 'Cancelar' }).click()
    await page.locator('.p-detail').getByRole('button', { name: 'Ocupación', exact: true }).click()
    await expect(page.locator('.p-portal:visible [data-view]')).toHaveAttribute('data-view', 'A210')
    await expect(page.getByText('La ocupación real aún no está disponible.')).toBeVisible()
    await page.getByRole('button', { name: 'Ver disponibles' }).click()
    await expect(page.locator('.p-portal:visible [data-view]')).toHaveAttribute('data-view', 'A402')
    await page.getByRole('button', { name: 'Volver a ocupación' }).click()
    await expect(page.locator('.p-portal:visible [data-view]')).toHaveAttribute('data-view', 'A210')
    await page.getByRole('button', { name: 'Ver mapa de espacios' }).last().click()
    await page
      .locator('.p-detail')
      .getByRole('button', { name: 'Volver', exact: true })
      .last()
      .click()
    await expect(page.locator('.p-portal:visible [data-view]')).toHaveAttribute('data-view', 'A210')
    await page.locator('.p-detail').getByRole('button', { name: 'Cobros', exact: true }).click()
    await expect(page.locator('.p-portal:visible [data-view]')).toHaveAttribute('data-view', 'A209')
    await expect(page.getByText('Los cobros del periodo aún no están disponibles.')).toBeVisible()
    await page.getByRole('button', { name: 'Ocultar montos' }).click()
    await expect(page.locator('.p-portal:visible [data-view]')).toHaveAttribute('data-view', 'A209')
    await page.getByRole('button', { name: 'Mostrar montos' }).click()
    await page.locator('.p-detail').getByRole('button', { name: 'Resumen', exact: true }).click()
    await page.getByRole('button', { name: 'Ocultar montos' }).click()
    await expect(page.locator('.p-portal:visible [data-view]')).toHaveAttribute('data-view', 'A212')
    await page.locator('.p-detail').getByRole('button', { name: 'Ocupación', exact: true }).click()
    await page.getByRole('button', { name: 'Ver disponibles' }).click()
    await expect(page.locator('.p-detail')).toContainText('Monto oculto')
    await expect(page.locator('.p-detail')).not.toContainText('S/ 1,300')
    await page
      .locator('.p-detail')
      .getByRole('button', { name: /Minidepartamento 101/ })
      .click()
    await page.getByRole('button', { name: 'Editar espacio' }).click()
    await page.getByRole('button', { name: 'Mostrar monto para editar' }).click()
    await expect(page.getByLabel('Alquiler mensual')).toHaveValue('1300.00')
    await page.getByRole('button', { name: 'Cancelar', exact: true }).click()
    await expect(page.getByText('Monto oculto', { exact: true })).toBeVisible()
    await page
      .locator('.p-detail')
      .getByRole('button', { name: 'Volver', exact: true })
      .last()
      .click()
    await page.getByRole('button', { name: 'Volver a ocupación' }).click()
    await page.locator('.p-detail').getByRole('button', { name: 'Resumen', exact: true }).click()
    await page.locator('.p2-dashboard-hero').getByRole('button', { name: 'Mostrar montos' }).click()
    await page.locator('.p-detail').getByRole('button', { name: 'Ver notificaciones' }).click()
    await expect(page.getByText('Avisos de demostración')).toBeVisible()
    if (width === 426) {
      await page.getByRole('button', { name: 'Opciones de prueba' }).click()
      await page.getByRole('dialog').getByText('Simular fallo de red', { exact: true }).click()
    }
    await page.getByRole('button', { name: 'Marcar todas como leídas' }).click()
    if (width === 426) {
      await expect(page.getByText('No se guardó el cambio')).toBeVisible()
      await page.getByRole('button', { name: 'Reintentar' }).click()
    }
    await expect(page.locator('.p-portal:visible [data-view]')).toHaveAttribute('data-view', 'A207')
    await page.getByRole('button', { name: 'Sin leer', exact: true }).click()
    await expect(page.getByText('No tienes avisos sin leer.')).toBeVisible()
    await page
      .locator('.p-detail')
      .getByRole('button', { name: 'Volver', exact: true })
      .last()
      .click()
    await page.locator('.p-detail').getByRole('button', { name: 'Buscar en mi cartera' }).click()
    await page
      .getByRole('searchbox', { name: 'Busca un inmueble, persona o espacio' })
      .fill('sin coincidencias')
    await expect(page.getByText('No encontramos resultados.')).toBeVisible()
    await expect(page.locator('.p-portal:visible [data-view]')).toHaveAttribute('data-view', 'A205')
    await page.getByRole('searchbox', { name: 'Busca un inmueble, persona o espacio' }).fill('101')
    await page.locator('.p-detail').getByRole('button', { name: 'Espacios', exact: true }).click()
    await page
      .locator('.p-detail')
      .getByRole('button', { name: /Minidepartamento 101/ })
      .click()
    await expect(page.locator('.p-portal:visible [data-view]')).toHaveAttribute('data-view', 'A418')
    await page
      .locator('.p-detail')
      .getByRole('button', { name: 'Volver', exact: true })
      .last()
      .click()
    await expect(
      page.getByRole('searchbox', { name: 'Busca un inmueble, persona o espacio' }),
    ).toHaveValue('101')
    await expect(
      page.locator('.p-detail').getByRole('button', { name: 'Espacios', exact: true }),
    ).toHaveAttribute('aria-pressed', 'true')
    await page.getByRole('button', { name: 'Volver al resumen' }).click()
    await page.getByRole('button', { name: 'Ver todos', exact: true }).click()
    await expect(page.getByRole('searchbox', { name: 'Buscar inmuebles' })).toBeVisible({
      timeout: 5000,
    })
    await page.getByRole('searchbox', { name: 'Buscar inmuebles' }).fill('Prado')
    await page.getByRole('button', { name: 'Filtrar inmuebles' }).click()
    await page.getByRole('dialog').getByLabel('Distrito').selectOption('Pueblo Libre')
    await page.getByRole('dialog').getByLabel('Completos').check()
    await page.getByRole('dialog').getByRole('button', { name: 'Ver resultados' }).click()
    await expect(page.getByRole('button', { name: 'Todos', exact: true })).toHaveAttribute(
      'aria-pressed',
      'false',
    )
    await expect(page.getByRole('dialog')).toHaveCount(0)
    await page.getByRole('button', { name: 'Filtrar inmuebles' }).click()
    await page.getByRole('dialog').getByLabel('Con vacantes').check()
    await page.getByRole('dialog').getByRole('button', { name: 'Ver resultados' }).click()
    await page.getByRole('button', { name: 'Ver disponibilidad' }).click()
    await page
      .locator('.p-detail')
      .getByRole('button', { name: 'Volver', exact: true })
      .last()
      .click()
    await expect(page.locator('.p-portal:visible [data-view]')).toHaveAttribute('data-view', 'A302')
    await page.locator('.p-detail').getByRole('button', { name: 'Nuevo inmueble' }).click()
    await page.getByRole('button', { name: 'Cancelar', exact: true }).click()
    await expect(page.getByRole('searchbox', { name: 'Buscar inmuebles' })).toHaveValue('Prado')
    await expect(page.locator('.p-detail').getByRole('button', { name: /Casa Prado/ })).toBeVisible(
      { timeout: 5000 },
    )
    await page
      .locator('.p-detail')
      .getByRole('button', { name: /Casa Prado/ })
      .click()
    await expect(page.locator('.p-portal:visible [data-view]')).toHaveAttribute(
      'data-view',
      'A304',
      { timeout: 5000 },
    )
    await expect(page.locator('.p-detail').getByText('101', { exact: true })).toBeVisible()
    await expect(page.locator('.p-detail').getByRole('button', { name: /101/ })).toBeVisible({
      timeout: 5000,
    })
    await page.locator('.p-detail').getByRole('button', { name: /101/ }).click()
    await page.getByRole('button', { name: 'Bloquear por mantenimiento' }).click()
    await page.getByRole('dialog').getByLabel('Hasta').fill('2099-07-15')
    await page.getByRole('dialog').getByLabel('Motivo').fill('Pintura')
    await page.getByRole('dialog').getByRole('button', { name: 'Cancelar' }).click()
    await expect(page.locator('.p-portal:visible [data-view]')).toHaveAttribute('data-view', 'A418')
    await page.goForward()
    await expect(page.getByRole('dialog').getByLabel('Motivo')).toHaveValue('Pintura')
    await page.getByRole('dialog').getByRole('button', { name: 'Cancelar' }).click()
    await expect(page.locator('.p-portal:visible [data-view]')).toHaveAttribute('data-view', 'A418')
    await page.getByRole('button', { name: 'Bloquear por mantenimiento' }).click()
    await page.getByRole('dialog').getByLabel('Hasta').fill('2099-07-15')
    await page.getByRole('dialog').getByLabel('Motivo').fill('Pintura')
    await page.getByRole('dialog').getByRole('button', { name: 'Bloquear espacio' }).click()
    await expect(page.locator('.p-detail').getByText('Pintura', { exact: true })).toBeVisible()
    await page.goForward()
    await expect.poll(() => page.evaluate(() => history.state?.screen)).toBe('A415')
    await page.getByRole('button', { name: 'Marcar disponible' }).click()
    await expect(page.locator('.p-detail').getByText('Disponible', { exact: true })).toBeVisible()
    await page.goForward()
    await expect.poll(() => page.evaluate(() => history.state?.screen)).toBe('A418')
    await expect(page.getByRole('dialog', { name: 'Bloquear espacio' })).toHaveCount(0)
    await page.getByRole('button', { name: 'Volver', exact: true }).first().click()
    await expect(page.getByRole('button', { name: 'Administrar inmueble' })).toBeVisible({
      timeout: 5000,
    })
    await page.getByRole('button', { name: 'Administrar inmueble' }).click()
    await page.getByRole('dialog').getByRole('button', { name: 'Editar datos' }).click()
    await page.getByRole('textbox', { name: 'Nombre', exact: true }).fill('')
    await page.getByRole('button', { name: 'Guardar cambios' }).click()
    await expect(page.getByRole('textbox', { name: 'Nombre', exact: true })).toBeFocused()
    await page.getByRole('textbox', { name: 'Nombre', exact: true }).fill('Casa Prado Norte')
    await page.getByRole('button', { name: 'Guardar cambios' }).click()
    await expect(
      page.locator('.p-detail').getByRole('heading', { name: 'Casa Prado Norte', level: 3 }),
    ).toBeVisible()
    await page.getByRole('button', { name: 'Administrar inmueble' }).click()
    await expect(
      page.getByRole('dialog').getByRole('button', { name: 'Cambiar portada' }),
    ).toBeVisible({ timeout: 5000 })
    await page.getByRole('dialog').getByRole('button', { name: 'Cambiar portada' }).click()
    const cover = page.getByRole('dialog').locator('input[type="file"]')
    await cover.setInputFiles({
      name: 'archivo.txt',
      mimeType: 'text/plain',
      buffer: Buffer.from('no es una imagen'),
    })
    await expect(
      page.getByRole('dialog').getByRole('alert').getByText('Elige un JPG o PNG de hasta 5 MB.'),
    ).toBeVisible()
    await cover.setInputFiles({
      name: 'portada.png',
      mimeType: 'image/png',
      buffer: Buffer.from(
        'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+a7xkAAAAASUVORK5CYII=',
        'base64',
      ),
    })
    await expect(page.getByRole('dialog').getByText('portada.png')).toBeVisible()
    await page.getByRole('dialog').getByRole('button', { name: 'Guardar portada' }).click()
    await expect(
      page.locator('.p-detail').getByRole('img', { name: 'Portada de Casa Prado Norte' }),
    ).toBeVisible()
    await page.getByRole('button', { name: 'Volver', exact: true }).first().click()
    await expect(page.getByRole('searchbox', { name: 'Buscar inmuebles' })).toHaveValue('Prado')
    await page
      .locator('.p-detail')
      .getByRole('button', { name: /Casa Prado Norte/ })
      .click()
    await page.getByRole('button', { name: 'Administrar inmueble' }).click()
    await expect(
      page.getByRole('dialog').getByRole('button', { name: 'Archivar inmueble' }),
    ).toBeVisible({ timeout: 5000 })
    await page.getByRole('dialog').getByRole('button', { name: 'Archivar inmueble' }).click()
    await page.getByRole('dialog').getByRole('button', { name: 'Confirmar archivo' }).click()
    await expect(page.locator('.p-portal:visible [data-view]')).toHaveAttribute('data-view', 'A313')
    await page.getByRole('button', { name: 'Restaurar Casa Prado Norte' }).click()
    await expect(page.locator('.p-detail .pc-feedback[role="status"]')).toContainText(
      'Inmueble restaurado',
    )
    await page.getByRole('button', { name: 'Ir a inmuebles' }).click()
    await expect(
      page.locator('.p-detail').getByRole('button', { name: /Casa Prado Norte/ }),
    ).toBeVisible()
    if (width === 1400) {
      await page.getByRole('searchbox', { name: 'Buscar inmuebles' }).fill('')
      await page.getByRole('button', { name: 'Todos', exact: true }).click()
      await page.locator('.p-detail').getByRole('button', { name: 'Nuevo inmueble' }).click()
      await page.getByRole('textbox', { name: 'Nombre', exact: true }).fill('Casa Sur')
      await page.getByRole('combobox', { name: 'Tipo de inmueble' }).selectOption('Casa')
      await page.getByRole('textbox', { name: 'Distrito' }).fill('Pueblo Libre')
      await page.getByRole('textbox', { name: 'Dirección privada' }).fill('Jr. Sur 123')
      await page.getByRole('button', { name: 'Continuar', exact: true }).click()
      await page.getByRole('button', { name: 'Guardar sin foto' }).click()
      await page.getByRole('button', { name: 'Ver inmuebles' }).click()
      await page
        .locator('.p-detail')
        .getByRole('button', { name: /Casa Prado Norte/ })
        .click()
      await page.getByRole('button', { name: 'Administrar inmueble' }).click()
      await page.getByRole('dialog').getByRole('button', { name: 'Editar datos' }).click()
      await page.locator('.p-side').getByRole('button', { name: 'Inmuebles', exact: true }).click()
      await page
        .locator('.p-detail')
        .getByRole('button', { name: /Casa Sur/ })
        .click()
      await page.goBack()
      await page.goBack()
      await expect(page.getByRole('textbox', { name: 'Nombre', exact: true })).toHaveValue(
        'Casa Prado Norte',
      )
      await page.getByRole('button', { name: 'Cancelar', exact: true }).click()
      const oldEntry = await page.evaluate(() => ({ state: history.state, url: location.href }))
      await page.locator('.p-side').getByRole('button', { name: 'Ajustes', exact: true }).click()
      await page.getByRole('button', { name: 'Cerrar sesión', exact: true }).click()
      await page
        .getByRole('dialog')
        .getByRole('button', { name: 'Cerrar sesión', exact: true })
        .click()
      await page.getByRole('button', { name: 'Ingresar', exact: true }).click()
      await page.getByRole('button', { name: 'Usar código de prueba · 123456' }).click()
      await page.getByRole('button', { name: 'Verificar e ingresar' }).click()
      await expect(page.locator('.p-portal:visible [data-view]')).toHaveAttribute(
        'data-view',
        'A211',
      )
      await page.evaluate(({ state, url }) => {
        const current = { state: history.state, url: location.href }
        history.pushState(state, '', url)
        history.pushState(current.state, '', current.url)
      }, oldEntry)
      await page.goBack()
      await expect(page.locator('.p-portal:visible [data-view]')).toHaveAttribute(
        'data-view',
        'A301',
      )
    }
  })
}
