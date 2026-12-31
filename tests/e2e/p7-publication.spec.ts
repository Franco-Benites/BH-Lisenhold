import { expect, test } from '@playwright/test'

for (const width of [390, 1440]) {
  test(`guardar desde la selección de espacio a ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 })
    await page.goto('/admin/publicaciones')
    await page.getByRole('button', { name: 'Ingresar', exact: true }).click()
    await page.getByRole('button', { name: 'Usar código de prueba · 123456' }).click()
    await page.getByRole('button', { name: 'Verificar e ingresar' }).click()
    const detail = page.locator('.p-detail')
    await detail.getByRole('button', { name: 'Nuevo anuncio' }).click()
    await detail.getByRole('radio', { name: 'Minidepa 102 · San Miguel' }).check()
    await expect(detail.getByText('Minidepa de ejemplo · 102')).toBeVisible()
    await expect(detail.locator('img[src*="casa-grau"]')).toHaveCount(0)
    await detail.getByRole('button', { name: 'Guardar borrador de ejemplo' }).click()
    await detail.getByRole('button', { name: /Minidepa de ejemplo · 102/ }).click()
    await expect(detail.getByLabel('Nombre del anuncio')).toHaveValue('Minidepa de ejemplo')
    await expect(detail.getByLabel('Alquiler mensual en soles')).toHaveValue('1250.00')
  })

  test(`registrar un anuncio desde acciones rápidas a ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 })
    await page.goto('/admin/inicio')
    await page.getByRole('button', { name: 'Ingresar', exact: true }).click()
    await page.getByRole('button', { name: 'Usar código de prueba · 123456' }).click()
    await page.getByRole('button', { name: 'Verificar e ingresar' }).click()
    await page.getByRole('button', { name: 'Registrar', exact: true }).click()
    await page
      .getByRole('dialog', { name: '¿Qué deseas registrar?' })
      .getByRole('button', { name: 'Anuncio', exact: true })
      .click()
    const detail = page.locator('.p-detail')
    await expect(detail.getByRole('radio', { name: 'Departamento 301 · Casa Grau' })).toBeChecked()
    await detail.getByRole('button', { name: 'Continuar', exact: true }).click()
    await detail.getByRole('button', { name: 'Continuar a fotos' }).click()
    await detail.getByRole('button', { name: 'Revisar anuncio' }).click()
    await expect(detail.getByRole('heading', { name: 'Casa Grau · 301' })).toBeVisible()
  })

  test(`preparar y revisar una publicación sin efectos a ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 })
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.goto('/admin/publicaciones')
    await expect(page.getByRole('heading', { name: 'Ingresa a tu cuenta' })).toBeVisible()
    await page.getByRole('button', { name: 'Ingresar', exact: true }).click()
    await page.getByRole('button', { name: 'Usar código de prueba · 123456' }).click()
    await page.getByRole('button', { name: 'Verificar e ingresar' }).click()
    await page.evaluate(() => localStorage.setItem('bh.visitor.saved-examples', '["habitacion"]'))
    const detail = page.locator('.p-detail')
    await detail.getByRole('button', { name: 'Compartir catálogo' }).click()
    const catalogQr = page.getByRole('dialog', { name: 'Compartir catálogo' })
    await catalogQr.getByRole('button', { name: 'Vista previa del catálogo' }).click()
    const kindFilter = detail.getByRole('group', { name: 'Tipo de espacio' })
    await kindFilter.getByRole('button', { name: 'Minidepa' }).click()
    await expect(detail.getByRole('heading', { name: '1 espacio de ejemplo' })).toBeVisible()
    await expect(
      detail.getByRole('button', { name: /Minidepa de ejemplo.*San Miguel/ }),
    ).toBeVisible()
    await detail
      .getByRole('searchbox', { name: 'Buscar por espacio o distrito' })
      .fill('Sin coincidencias')
    await expect(detail.getByRole('heading', { name: 'Sin resultados' })).toBeVisible()
    await detail.getByRole('button', { name: 'Limpiar búsqueda y tipo' }).click()
    await expect(detail.getByRole('heading', { name: '3 espacios de ejemplo' })).toBeVisible()
    await detail.getByLabel('Ordenar espacios de ejemplo').selectOption('precio')
    await expect(detail.locator('.publication-catalog-card').first()).toContainText('Habitación')
    await detail.getByLabel('Ordenar espacios de ejemplo').selectOption('relevancia')
    const mapOpened = page.waitForEvent('popup')
    await detail.getByRole('link', { name: 'Abrir mapa de ejemplo en otra pestaña' }).click()
    const map = await mapOpened
    await expect(map.getByRole('heading', { name: 'Mapa de Lima' })).toBeVisible()
    await map.close()
    await detail.getByRole('button', { name: /Casa Grau.*Barranco/ }).click()
    await expect(detail.getByRole('heading', { name: 'Casa Grau', level: 1 })).toBeVisible()
    await expect(detail.getByRole('button', { name: 'Guardar' })).toBeDisabled()
    await detail.getByRole('button', { name: 'Volver a revisión' }).click()
    await detail.getByRole('button', { name: /Minidepa de ejemplo.*San Miguel/ }).click()
    await expect(
      detail.getByRole('heading', { name: 'Minidepa de ejemplo', level: 1 }),
    ).toBeVisible()
    await expect(detail.getByText('Sin fotos de ejemplo para este espacio.')).toBeVisible()
    await expect(detail.getByRole('button', { name: 'Guardar' })).toBeDisabled()
    await detail.getByRole('button', { name: 'Volver a revisión' }).click()
    expect(await page.evaluate(() => localStorage.getItem('bh.visitor.saved-examples'))).toBe(
      '["habitacion"]',
    )
    await detail.getByRole('button', { name: 'Volver al código' }).click()
    await catalogQr.getByRole('button', { name: 'Compartir enlace de ejemplo' }).click()
    const share = page.getByRole('dialog', { name: 'Compartir enlace' })
    await expect(share.getByRole('group', { name: 'Enlace de ejemplo' })).toBeFocused()
    await share.getByRole('button', { name: 'Simular copia' }).click()
    await expect(share.getByRole('status')).toContainText('portapapeles no cambió')
    await share.getByRole('button', { name: 'Volver al código' }).click()
    await expect(catalogQr.getByRole('group', { name: 'Código de ejemplo' })).toBeFocused()
    await catalogQr.getByRole('button', { name: 'Volver', exact: true }).click()
    await detail.getByRole('button', { name: 'Nuevo anuncio' }).click()
    await expect(
      detail.getByRole('progressbar', { name: 'Pasos del anuncio de ejemplo' }),
    ).toHaveAttribute('aria-valuenow', '1')
    await detail.getByRole('button', { name: 'Continuar', exact: true }).click()
    await expect(
      detail.getByRole('progressbar', { name: 'Pasos del anuncio de ejemplo' }),
    ).toHaveAttribute('aria-valuenow', '2')
    await expect(detail.getByRole('switch', { name: 'Mostrar dirección exacta' })).toBeDisabled()
    await detail.getByLabel('Alquiler mensual en soles').fill('incorrecto')
    await detail.getByRole('button', { name: 'Continuar a fotos' }).click()
    await expect(detail.getByRole('alert')).toContainText('alquiler mayor que cero')
    await detail.getByLabel('Nombre del anuncio').fill('Espacio de prueba')
    await detail.getByLabel('Alquiler mensual en soles').fill('1234.50')
    await detail.getByRole('button', { name: 'Continuar a fotos' }).click()
    await expect(
      detail.getByRole('progressbar', { name: 'Pasos del anuncio de ejemplo' }),
    ).toHaveAttribute('aria-valuenow', '3')
    await detail.getByRole('button', { name: /Añadir fotos de ejemplo/ }).click()
    const addPhotos = page.getByRole('dialog', { name: 'Agregar fotos' })
    await expect(addPhotos.getByText(/no incorpora archivos/)).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(addPhotos).toHaveCount(0)
    await expect(detail.getByRole('button', { name: 'Añadir fotos de ejemplo' })).toBeFocused()
    await detail.getByRole('button', { name: 'Añadir fotos de ejemplo' }).click()
    await addPhotos.getByRole('button', { name: 'Volver a fotos' }).click()
    await detail.getByRole('button', { name: /Recorrido 360°/ }).click()
    await expect(detail.getByText(/No hay un recorrido disponible/)).toBeVisible()
    await detail.getByRole('button', { name: 'Volver a fotos' }).click()
    await detail.getByRole('button', { name: 'Usar cocina como portada' }).click()
    await detail.getByRole('button', { name: 'Ordenar fotos' }).click()
    const organize = page.getByRole('dialog', { name: 'Organizar fotos' })
    await organize.getByRole('button', { name: 'Elegir dormitorio como portada' }).click()
    await page.keyboard.press('Escape')
    await expect(detail.getByRole('button', { name: 'Usar cocina como portada' })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
    await expect(detail.getByRole('button', { name: 'Ordenar fotos' })).toBeFocused()
    await detail.getByRole('button', { name: 'Ordenar fotos' }).click()
    await organize.getByRole('button', { name: 'Elegir dormitorio como portada' }).click()
    await page.goBack()
    await expect(detail.getByRole('button', { name: 'Usar cocina como portada' })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
    await detail.getByRole('button', { name: 'Ordenar fotos' }).click()
    await organize.getByRole('button', { name: 'Mover foto seleccionada antes' }).click()
    await expect(organize.locator('.publication-photos button').first()).toHaveAttribute(
      'aria-label',
      'Elegir cocina como portada',
    )
    await organize.getByRole('button', { name: 'Guardar selección de ejemplo' }).click()
    await expect(detail.locator('.publication-photos button').first()).toHaveAttribute(
      'aria-label',
      'Usar cocina como portada',
    )
    await detail.getByRole('button', { name: 'Revisar anuncio' }).click()
    await detail.getByRole('button', { name: 'Vista pública' }).click()
    await expect(detail.getByText('Espacio de prueba', { exact: true })).toBeVisible()
    await expect(detail.getByText(/1,234.5/)).toBeVisible()
    await expect(detail.getByRole('img', { name: 'Cocina de Casa Grau' })).toBeVisible()
    await expect(detail.getByRole('button', { name: 'Guardar' })).toBeDisabled()
    await detail.getByRole('button', { name: 'Más detalles' }).click()
    await page
      .getByRole('dialog', { name: 'Más detalles' })
      .getByRole('button', { name: 'Precio y gastos' })
      .click()
    const previewCosts = page.getByRole('dialog', { name: 'Precio y gastos' })
    await expect(previewCosts.getByText('Primer mes de ejemplo')).toHaveCount(0)
    await previewCosts.getByRole('button', { name: 'Ver condiciones' }).click()
    await expect(page.locator('dl[aria-label="Condiciones de ejemplo"]')).toHaveCount(0)
    await page.keyboard.press('Escape')
    await detail.getByRole('button', { name: 'Volver a revisión' }).click({ timeout: 5000 })
    await expect(detail.getByText('Espacio de prueba · 301')).toBeVisible()
    await detail.getByRole('button', { name: /Horarios de visita de ejemplo/ }).click()
    const schedule = page.getByRole('dialog', { name: 'Horarios de visita de ejemplo' })
    await schedule.getByRole('button', { name: 'Agregar horario de ejemplo' }).click()
    const slot = page.getByRole('dialog', { name: 'Agregar horario de ejemplo' })
    await slot.getByRole('button', { name: 'Cancelar' }).click()
    await schedule.getByRole('button', { name: 'Terminar edición temporal' }).click()
    await expect(detail.getByText('Espacio de prueba · 301')).toBeVisible()
    await detail.getByRole('button', { name: 'Simular publicación' }).click()
    await expect(
      detail.getByText('No se publicó ningún anuncio real ni se modificó el catálogo.'),
    ).toBeVisible()
    await detail.getByRole('button', { name: 'Compartir QR de ejemplo' }).click()
    const listingQr = page.getByRole('dialog', { name: 'Compartir anuncio' })
    await expect(listingQr.getByText('Código ilustrativo, no escaneable')).toBeVisible()
    await expect(listingQr.getByText('Espacio de prueba · 301')).toBeVisible()
    await page.goBack()
    await detail.getByRole('button', { name: 'Gestionar ejemplo' }).click()
    await expect(
      detail.getByRole('heading', { name: 'Espacio de prueba · Departamento 301' }),
    ).toBeVisible()
    const managementTabs = detail.getByRole('group', { name: 'Información del anuncio de ejemplo' })
    await managementTabs.getByRole('button', { name: 'Visitas', exact: true }).click()
    await expect(detail.getByText(/La agenda real no está integrada/)).toBeVisible()
    await managementTabs.getByRole('button', { name: 'Actividad', exact: true }).click()
    await expect(
      detail.getByText('No hay actividad real para este anuncio de ejemplo.'),
    ).toBeVisible()
    await managementTabs.getByRole('button', { name: 'Anuncio', exact: true }).click()
    await detail.getByRole('button', { name: /Horarios de visita/ }).click()
    await schedule.getByRole('button', { name: 'Agregar horario de ejemplo' }).click()
    await slot.getByRole('button', { name: 'Cancelar' }).click()
    await schedule.getByRole('button', { name: 'Terminar edición temporal' }).click()
    await expect(
      detail.getByRole('heading', { name: 'Espacio de prueba · Departamento 301' }),
    ).toBeVisible()
    await detail.getByRole('button', { name: 'Editar anuncio de ejemplo' }).click()
    await detail.getByRole('button', { name: 'Ubicación pública' }).click()
    const publicLocation = page.getByRole('dialog', { name: 'Ubicación pública' })
    await expect(publicLocation.getByRole('radio', { name: 'Solo distrito' })).toBeChecked()
    await expect(
      publicLocation.getByRole('radio', { name: 'Dirección completa · no disponible' }),
    ).toBeDisabled()
    await expect(publicLocation.getByText(/distrito de Barranco/)).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(publicLocation).toHaveCount(0)
    await expect(detail.getByRole('button', { name: 'Ubicación pública' })).toBeFocused()
    await detail.getByRole('button', { name: 'Ubicación pública' }).click()
    await publicLocation.getByRole('button', { name: 'Conservar distrito de ejemplo' }).click()
    await detail.getByRole('button', { name: 'Guardar cambios de ejemplo' }).click()
    await detail.getByRole('button', { name: 'Compartir QR' }).click()
    await expect(listingQr.getByText('Código ilustrativo, no escaneable')).toBeVisible()
    await listingQr.getByRole('button', { name: 'Compartir enlace de ejemplo' }).click()
    await share.getByRole('button', { name: 'Simular copia' }).click()
    await expect(share.getByRole('status')).toContainText('portapapeles no cambió')
    await share.getByRole('button', { name: 'Volver al código' }).click()
    await listingQr.getByRole('button', { name: 'Volver', exact: true }).click()
    await detail.getByRole('button', { name: 'Vista pública' }).click()
    await expect(detail.getByRole('heading', { name: 'Espacio de prueba' })).toBeVisible()
    await detail.getByRole('button', { name: 'Volver a revisión' }).click()
    await expect(
      detail.getByRole('heading', { name: 'Espacio de prueba · Departamento 301' }),
    ).toBeVisible()
    const visitor = await page.context().newPage()
    await visitor.goto('/espacios/casa-grau')
    await expect(visitor.getByRole('heading', { name: 'Casa Grau' })).toBeVisible()
    await expect(visitor.getByText('Espacio de prueba', { exact: true })).toHaveCount(0)
    await visitor.close()
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
    ).toBeTruthy()
  })

  test(`dos borradores conservan sus datos y se eliminan por separado a ${width}px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 900 })
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.goto('/admin/publicaciones')
    await page.getByRole('button', { name: 'Ingresar', exact: true }).click()
    await page.getByRole('button', { name: 'Usar código de prueba · 123456' }).click()
    await page.getByRole('button', { name: 'Verificar e ingresar' }).click()
    const detail = page.locator('.p-detail')
    await detail.getByRole('button', { name: 'Nuevo anuncio' }).click()
    await detail.getByRole('button', { name: 'Continuar', exact: true }).click()
    await detail.getByLabel('Nombre del anuncio').fill('Casa Grau temporal')
    await detail.getByLabel('Alquiler mensual en soles').fill('1810')
    await detail.getByRole('button', { name: 'Continuar a fotos' }).click()
    await detail.getByRole('button', { name: 'Usar cocina como portada' }).click()
    await detail.getByRole('button', { name: 'Guardar borrador de ejemplo' }).click()

    await detail.getByRole('button', { name: 'Nuevo anuncio' }).click()
    await detail.getByRole('radio', { name: 'Minidepa 102 · San Miguel' }).check()
    await detail.getByRole('button', { name: 'Continuar', exact: true }).click()
    await detail.getByLabel('Nombre del anuncio').fill('Minidepa temporal')
    await detail.getByLabel('Alquiler mensual en soles').fill('1350')
    await detail.getByRole('button', { name: 'Guardar borrador de ejemplo' }).click()
    await expect(detail.getByRole('button', { name: /Borrador de ejemplo/ })).toHaveCount(2)
    await expect(detail.getByRole('button', { name: /Minidepa temporal/ })).toContainText(
      'S/ 1,350',
    )

    await detail.getByRole('button', { name: /Casa Grau temporal/ }).click()
    await expect(detail.getByLabel('Alquiler mensual en soles')).toHaveValue('1810')
    await detail.getByLabel('Descripción').fill('Descripción temporal de Casa Grau')
    await detail.getByRole('button', { name: 'Guardar borrador de ejemplo' }).click()
    await detail.getByRole('button', { name: /Minidepa temporal/ }).click()
    await expect(detail.getByLabel('Alquiler mensual en soles')).toHaveValue('1350')
    await expect(detail.locator('img[src*="casa-grau"]')).toHaveCount(0)
    await detail.getByRole('button', { name: 'Eliminar borrador de ejemplo' }).click()
    await page
      .getByRole('dialog', { name: 'Eliminar borrador' })
      .getByRole('button', { name: 'Eliminar borrador de ejemplo' })
      .click()
    await expect(detail.getByRole('button', { name: /Borrador de ejemplo/ })).toHaveCount(1)
    await detail.getByRole('button', { name: /Casa Grau temporal/ }).click()
    await expect(detail.getByLabel('Descripción')).toHaveValue('Descripción temporal de Casa Grau')
    await detail.getByRole('button', { name: 'Continuar a fotos' }).click()
    await expect(detail.getByRole('button', { name: 'Usar cocina como portada' })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
  })

  test(`conservar y eliminar un borrador de ejemplo a ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 })
    await page.goto('/admin/publicaciones')
    await page.getByRole('button', { name: 'Ingresar', exact: true }).click()
    await page.getByRole('button', { name: 'Usar código de prueba · 123456' }).click()
    await page.getByRole('button', { name: 'Verificar e ingresar' }).click()
    const detail = page.locator('.p-detail')
    await detail.getByRole('button', { name: 'Nuevo anuncio' }).click()
    await detail.getByRole('button', { name: 'Continuar', exact: true }).click()
    await detail.getByLabel('Nombre del anuncio').fill('Borrador temporal')
    await detail.getByRole('button', { name: 'Guardar borrador de ejemplo' }).click()
    await detail.getByRole('button', { name: /Borrador de ejemplo/ }).click()
    await expect(detail.getByLabel('Nombre del anuncio')).toHaveValue('Borrador temporal')
    await expect(
      detail.getByRole('progressbar', { name: 'Pasos del anuncio de ejemplo' }),
    ).toHaveAttribute('aria-valuenow', '2')
    await detail.getByRole('button', { name: 'Continuar a fotos' }).click()
    await detail.getByRole('button', { name: 'Revisar anuncio' }).click()
    await expect(detail.getByRole('heading', { name: 'Borrador temporal · 301' })).toBeVisible()
    await page.goBack()
    await page.goBack()
    await expect(detail.getByLabel('Nombre del anuncio')).toHaveValue('Borrador temporal')
    await detail.getByRole('button', { name: 'Eliminar borrador de ejemplo' }).click()
    const removeDraft = page.getByRole('dialog', { name: 'Eliminar borrador' })
    await removeDraft.getByRole('button', { name: 'Conservar borrador' }).click()
    await expect(removeDraft).toHaveCount(0)
    await expect(detail.getByLabel('Nombre del anuncio')).toHaveValue('Borrador temporal')
    await expect(
      detail.getByRole('progressbar', { name: 'Pasos del anuncio de ejemplo' }),
    ).toHaveAttribute('aria-valuenow', '2')
    await detail.getByRole('button', { name: 'Eliminar borrador de ejemplo' }).click()
    await removeDraft.getByRole('button', { name: 'Eliminar borrador de ejemplo' }).click()
    await expect(detail.getByText('No hay anuncios de ejemplo en esta categoría.')).toBeVisible()
    await detail.getByRole('button', { name: 'Publicados' }).click()
    await detail.getByRole('button', { name: /Casa Grau · Departamento/ }).click()
    await detail.getByRole('button', { name: 'Pausar publicación de ejemplo' }).click()
    const pause = page.getByRole('dialog', { name: 'Pausar anuncio' })
    await pause.getByRole('button', { name: 'Cancelar' }).click()
    await expect(pause).toHaveCount(0)
    await expect(
      detail.getByRole('button', { name: 'Pausar publicación de ejemplo' }),
    ).toBeFocused()
    await detail.getByRole('button', { name: 'Pausar publicación de ejemplo' }).click()
    await pause.getByRole('button', { name: 'Simular pausa' }).click()
    await expect(detail.getByText('La pausa no cambia el catálogo público.')).toBeVisible()
    await detail.getByRole('button', { name: 'Volver a publicaciones' }).click()
    await detail.getByRole('button', { name: 'Nuevo anuncio' }).click()
    await detail.getByRole('radio', { name: 'Minidepa 102 · San Miguel' }).check()
    await detail.getByRole('button', { name: 'Continuar', exact: true }).click()
    await detail.getByLabel('Nombre del anuncio').fill('Otro borrador')
    await detail.getByRole('button', { name: 'Guardar borrador de ejemplo' }).click()
    await detail.getByRole('button', { name: 'En pausa' }).click()
    await detail.getByRole('button', { name: /Casa Grau · Departamento/ }).click()
    await detail.getByRole('button', { name: 'Revisar reactivación' }).click()
    await expect(detail.getByRole('heading', { name: 'Casa Grau · 301' })).toBeVisible()
    await expect(detail.getByText('Barranco · 68 m²')).toBeVisible()
    await expect(detail.getByText('S/ 1,800 al mes')).toBeVisible()
    await detail.getByRole('button', { name: 'Simular publicación' }).click()
    await expect(
      detail.getByText('No se publicó ningún anuncio real ni se modificó el catálogo.'),
    ).toBeVisible()
  })

  test(`elegir otro espacio sin atribuirle fotos de Casa Grau a ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 })
    await page.goto('/admin/publicaciones')
    await page.getByRole('button', { name: 'Ingresar', exact: true }).click()
    await page.getByRole('button', { name: 'Usar código de prueba · 123456' }).click()
    await page.getByRole('button', { name: 'Verificar e ingresar' }).click()
    const detail = page.locator('.p-detail')
    await detail.getByRole('button', { name: 'Nuevo anuncio' }).click()
    await detail.getByRole('radio', { name: 'Minidepa 102 · San Miguel' }).check()
    await detail.getByRole('button', { name: 'Continuar', exact: true }).click()
    await expect(detail.getByLabel('Nombre del anuncio')).toHaveValue('Minidepa de ejemplo')
    await expect(detail.getByLabel('Alquiler mensual en soles')).toHaveValue('1250.00')
    await page.goBack()
    await expect(detail.getByRole('radio', { name: 'Minidepa 102 · San Miguel' })).toBeChecked()
    await detail.getByRole('button', { name: 'Continuar', exact: true }).click()
    await detail.getByRole('button', { name: 'Continuar a fotos' }).click()
    await expect(detail.getByText(/Sin fotos autorizadas/)).toBeVisible()
    await expect(page.locator('.p-context img[src*="casa-grau"]')).toHaveCount(0)
    await detail.getByRole('button', { name: 'Revisar anuncio' }).click()
    await detail.getByRole('button', { name: 'Vista pública' }).click()
    await expect(
      detail.getByRole('heading', { name: 'Minidepa de ejemplo', level: 1 }),
    ).toBeVisible()
    await expect(detail.getByText('San Miguel, Lima')).toBeVisible()
    await expect(detail.getByText('Sin fotos de ejemplo para este espacio.')).toBeVisible()
  })

  test(`abrir el QR de catálogo desde la ayuda del administrador a ${width}px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 900 })
    await page.goto('/admin/ajustes?vista=A1310')
    await page.getByRole('button', { name: 'Ingresar', exact: true }).click()
    await page.getByRole('button', { name: 'Usar código de prueba · 123456' }).click()
    await page.getByRole('button', { name: 'Verificar e ingresar' }).click()
    await expect(page.getByRole('heading', { name: 'Centro de ayuda' })).toBeVisible()
    await page.getByRole('button', { name: '¿Cómo comparto el catálogo?' }).click()
    const detail = page.locator('.p-detail')
    const catalogQr = page.getByRole('dialog', { name: 'Compartir catálogo' })
    await expect(catalogQr.getByText('Código ilustrativo, no escaneable')).toBeVisible()
    await page.keyboard.press('Escape')
    const publicationsHeading =
      width < 960 ? detail.locator('.p-mobile-bar h1') : detail.locator('h2.p-wide')
    await expect(publicationsHeading).toBeFocused()
    await detail.getByRole('button', { name: 'Compartir catálogo' }).click()
    await expect(catalogQr).toBeVisible()
    await page.locator('.bh-veil[data-state="open"]').click({ position: { x: 5, y: 5 } })
    await expect(catalogQr).toHaveCount(0)
    await expect(detail.getByRole('button', { name: 'Compartir catálogo' })).toBeFocused()
    await detail.getByRole('button', { name: 'Compartir catálogo' }).click()
    await catalogQr.getByRole('button', { name: 'Vista previa del catálogo' }).click()
    await expect(
      detail.getByRole('heading', { name: 'Catálogo público de ejemplo', level: 1 }),
    ).toBeVisible()
  })
}

test('nuevo anuncio desde el panel reinicia el formulario sin alterar el borrador guardado', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/admin/publicaciones')
  await page.getByRole('button', { name: 'Ingresar', exact: true }).click()
  await page.getByRole('button', { name: 'Usar código de prueba · 123456' }).click()
  await page.getByRole('button', { name: 'Verificar e ingresar' }).click()
  const detail = page.locator('.p-detail')
  const context = page.locator('.p-context')
  await detail.getByRole('button', { name: 'Nuevo anuncio' }).click()
  await detail.getByRole('button', { name: 'Continuar', exact: true }).click()
  await detail.getByLabel('Nombre del anuncio').fill('Borrador conservado')
  await detail.getByRole('button', { name: 'Guardar borrador de ejemplo' }).click()
  await detail.getByRole('button', { name: /Borrador conservado/ }).click()
  await detail.getByLabel('Nombre del anuncio').fill('Cambio sin guardar')
  await context.getByRole('button', { name: 'Nuevo anuncio' }).click()
  await detail.getByRole('button', { name: 'Continuar', exact: true }).click()
  await expect(detail.getByLabel('Nombre del anuncio')).toHaveValue('Casa Grau')
  await expect(detail.getByLabel('Alquiler mensual en soles')).toHaveValue('1800')
  await context.getByRole('button', { name: 'Publicaciones', exact: true }).click()
  await detail.getByRole('button', { name: 'Borradores' }).click()
  await detail.getByRole('button', { name: /Borrador conservado/ }).click()
  await expect(detail.getByLabel('Nombre del anuncio')).toHaveValue('Borrador conservado')
})
