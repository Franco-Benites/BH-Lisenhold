import { expect, test } from '@playwright/test'

for (const width of [390, 1440]) {
  test(`accesos QR de ejemplo y código inválido a ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 })
    await page.goto('/q/catalogo-ejemplo')
    await expect(page.getByText(/no contiene un enlace escaneable/)).toBeVisible()
    await page.getByRole('link', { name: 'Abrir catálogo de ejemplo' }).click()
    await expect(page.getByRole('heading', { name: 'Alquileres en Lima' })).toBeVisible()
    await page.goto('/q/casa-grau-ejemplo')
    await page.getByRole('link', { name: 'Abrir Casa Grau de ejemplo' }).click()
    await expect(page.getByRole('heading', { name: 'Casa Grau' })).toBeVisible()
    await page.getByRole('button', { name: 'Más detalles' }).click()
    await page.getByRole('button', { name: 'Precio y gastos' }).click()
    await expect(page.getByRole('dialog', { name: 'Precio y gastos' })).toContainText('1,800')
    await page.goto('/q/invalido')
    await expect(page.getByRole('heading', { name: 'No se pudo abrir el enlace' })).toBeVisible()
    const search = page.getByRole('searchbox', { name: 'Buscar por espacio o distrito' })
    await search.fill('San Miguel')
    await search.press('Enter')
    await expect(page.getByRole('heading', { name: '2 espacios de ejemplo' })).toBeVisible()
    await expect(page).toHaveURL(/\/catalogo$/)
    await page.reload()
    await expect(page.getByRole('heading', { name: '3 espacios de ejemplo' })).toBeVisible()
    await page.goto('/q/invalido')
    await search.fill('sin coincidencias')
    await search.press('Enter')
    await expect(page.getByRole('heading', { name: 'Sin resultados' })).toBeVisible()
    await page.getByRole('button', { name: 'limpia los filtros' }).click()
    await expect(page.getByRole('heading', { name: '3 espacios de ejemplo' })).toBeVisible()
    await page.goto('/q/invalido')
    await expect(page.getByRole('link', { name: 'Necesito ayuda' })).toHaveAttribute(
      'href',
      '/ayuda',
    )
    await page.getByRole('link', { name: 'Necesito ayuda' }).click()
    await page.getByRole('button', { name: '¿Cómo abro un código QR?' }).click()
    await expect(page.getByText(/no se pueden escanear/)).toBeVisible()
    await page.getByRole('link', { name: 'Volver al catálogo' }).click()
    await expect(page.getByRole('heading', { name: 'Alquileres en Lima' })).toBeVisible()
    await page.goto('/q/invalido')
    await page.getByRole('link', { name: 'Ir al catálogo' }).click()
    await expect(page.getByRole('heading', { name: 'Alquileres en Lima' })).toBeVisible()
    await page.getByRole('button', { name: 'Buscar en Lima' }).click()
    await expect(page.getByRole('dialog', { name: 'Buscar en Lima' })).toBeVisible()
  })

  test(`buscar ayuda y recuperar guardados a ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 })
    await page.goto('/ayuda')
    const search = page.getByRole('searchbox', { name: 'Buscar ayuda' })
    await search.fill('sin coincidencias')
    await expect(page.getByRole('status')).toContainText('No hay temas de ayuda')
    const clear = page.getByRole('button', { name: 'Limpiar búsqueda' })
    await clear.focus()
    await page.keyboard.press('Enter')
    await expect(search).toHaveValue('')
    await expect(search).toBeFocused()
    await search.fill('codigo')
    await expect(page.getByRole('button', { name: '¿Cómo abro un código QR?' })).toBeVisible()
    await search.fill('guardados')
    await expect(page.getByRole('button', { name: '¿Cómo abro un código QR?' })).toHaveCount(0)
    await page.getByRole('button', { name: '¿Dónde están mis guardados?' }).click()
    await page.getByRole('link', { name: 'Ver guardados' }).click()
    await expect(page.getByRole('heading', { name: 'Guardados' })).toBeVisible()
  })

  test(`recuperación de visitas y alertas desde ayuda a ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 })
    await page.goto('/ayuda')
    await page.getByRole('button', { name: '¿Cómo recupero una visita?' }).click()
    await page.getByRole('link', { name: 'Explorar recuperación de ejemplo' }).click()
    await expect(
      page.getByRole('heading', { name: 'Encontrar una visita de ejemplo' }),
    ).toBeVisible()
    await page.getByRole('button', { name: 'Simular recuperación' }).click()
    await expect(page.getByLabel('Correo de ejemplo (obligatorio)')).toBeFocused()
    await page.getByLabel('Correo de ejemplo (obligatorio)').fill('visita@example.com')
    await page.getByRole('button', { name: 'Simular recuperación' }).click()
    await expect(page.getByRole('status')).toContainText('No se envió ningún correo')
    await page.goto('/preferencias')
    await page.getByRole('link', { name: 'Administrar alertas de ejemplo' }).click()
    await expect(page).toHaveURL(/\/alertas$/)
    await page.getByLabel('Correo (obligatorio)').fill('valeria@example.com')
    await page.getByLabel('Quiero explorar los avisos de ejemplo.').check()
    await page.getByRole('button', { name: 'Continuar con el ejemplo' }).click()
    await page.getByRole('button', { name: 'Simular confirmación' }).click()
    await page.locator('main').getByRole('button', { name: 'Eliminar alerta de ejemplo' }).click()
    await page
      .getByRole('dialog', { name: 'Eliminar alerta de ejemplo' })
      .getByRole('button', { name: 'Eliminar alerta de ejemplo' })
      .click()
    await expect(page.getByRole('heading', { name: 'No hay alertas de ejemplo' })).toBeVisible()
  })

  test(`estados de acceso ilustrativos recuperables a ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 })
    await page.goto('/q/reservado-ejemplo')
    await expect(page.getByText('Departamento · Reservado')).toBeVisible()
    await page.getByRole('button', { name: 'Avísame si se libera' }).click()
    const notice = page.getByRole('dialog', { name: 'Alerta de ejemplo' })
    await expect(notice).toContainText('No se ha creado')
    await expect(notice.getByRole('link', { name: 'Explorar alertas de ejemplo' })).toHaveAttribute(
      'href',
      '/alertas',
    )
    await page.keyboard.press('Escape')
    await expect(page.getByRole('button', { name: 'Avísame si se libera' })).toBeFocused()
    await page.getByRole('button', { name: 'Avísame si se libera' }).click()
    await page.getByRole('link', { name: 'Explorar alertas de ejemplo' }).click()
    await expect(page).toHaveURL(/\/alertas$/)
    await page.goto('/q/pausado-ejemplo')
    await expect(page.getByRole('heading', { name: 'Publicación en pausa' })).toBeVisible()
    await expect(page.getByRole('link', { name: 'Ver mis visitas de ejemplo' })).toHaveAttribute(
      'href',
      '/mis-visitas',
    )
    await expect(
      page.getByRole('link', { name: 'Contactar al administrador · ejemplo' }),
    ).toHaveAttribute('href', '/contacto')
    await page.getByRole('link', { name: 'Ver mis visitas de ejemplo' }).click()
    await expect(page.getByRole('heading', { name: 'Mis visitas de ejemplo' })).toBeVisible()
    await page.goto('/q/sin-conexion-ejemplo')
    await page.getByRole('button', { name: 'Reintentar' }).click()
    const retry = page.getByRole('dialog', { name: 'Buscando espacios' })
    await expect(retry.getByRole('status')).toContainText('no se está consultando')
    await retry.getByRole('button', { name: 'Volver al estado sin conexión' }).click()
    await page.getByRole('link', { name: 'Ver guardados' }).click()
    await expect(page).toHaveURL(/guardados/)
    await page.goto('/q/sin-conexion-ejemplo')
    await page.getByRole('button', { name: 'Reintentar' }).click()
    await retry.getByRole('link', { name: 'Mostrar catálogo de ejemplo' }).click()
    await expect(page.getByRole('heading', { name: 'Alquileres en Lima' })).toBeVisible()
  })

  test(`compartir ficha sin efectos externos a ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 })
    await page.goto('/espacios/casa-grau')
    await page.getByRole('button', { name: 'Compartir', exact: true }).click()
    const dialog = page.getByRole('dialog', { name: 'Compartir anuncio' })
    await dialog.getByRole('button', { name: 'Simular copia de enlace' }).click()
    await expect(page.getByRole('dialog', { name: 'Copia simulada' })).toContainText(
      'no se modificó el portapapeles',
    )
    await page.getByRole('button', { name: 'Volver a compartir' }).click()
    await dialog.getByRole('button', { name: 'Ver código QR ilustrativo' }).click()
    await expect(page.getByRole('dialog', { name: 'Código de ejemplo' })).toContainText(
      'no se puede escanear',
    )
    await page.getByRole('link', { name: 'Abrir acceso de ejemplo' }).click()
    await expect(page).toHaveURL(/casa-grau-ejemplo/)
    await page.getByRole('link', { name: 'Abrir Casa Grau de ejemplo' }).click()
    await expect(page.getByRole('heading', { name: 'Casa Grau', level: 1 })).toBeVisible()
  })

  test(`menú y recientes ilustrativos a ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 })
    await page.goto('/catalogo')
    await page.getByRole('button', { name: 'Explorar', exact: true }).click()
    const menu = page.getByRole('dialog', { name: 'Explorar' })
    await menu.getByRole('button', { name: 'Simular carga de catálogo' }).click()
    const loading = page.getByRole('dialog', { name: 'Buscando espacios' })
    await expect(loading.getByRole('status')).toContainText('no se está consultando')
    await loading.getByRole('button', { name: 'Cancelar' }).click()
    await menu.getByRole('button', { name: 'Vistos recientemente de ejemplo' }).click()
    const recent = page.getByRole('dialog', { name: 'Vistos recientemente' })
    await expect(recent).toContainText('no se registra tu historial')
    await expect(recent.locator('.catalog-recent-card')).toHaveCount(3)
    await expect(recent.getByText('Sin foto de ejemplo', { exact: true })).toHaveCount(2)
    await recent.getByRole('button', { name: 'Guardar Minidepa de ejemplo' }).click()
    await expect(
      recent.getByRole('button', { name: 'Quitar Minidepa de ejemplo de guardados' }),
    ).toHaveAttribute('aria-pressed', 'true')
    await recent.getByRole('link', { name: 'Casa Grau · Barranco' }).click()
    await expect(page.getByRole('heading', { name: 'Casa Grau', level: 1 })).toBeVisible()
    await page.goBack()
    await page.getByRole('button', { name: 'Explorar', exact: true }).click()
    await menu.getByRole('button', { name: 'Vistos recientemente de ejemplo' }).click()
    await recent.getByRole('button', { name: 'Limpiar ejemplos recientes' }).click()
    await expect(recent.getByRole('status')).toContainText('No hay ejemplos recientes')
    expect(
      await page.evaluate(() =>
        JSON.parse(localStorage.getItem('bh.visitor.saved-examples') ?? '[]'),
      ),
    ).toContain('minidepa')
    await page.keyboard.press('Escape')
    await expect(page.getByRole('button', { name: 'Explorar', exact: true })).toBeFocused()
    await page.getByRole('link', { name: 'Ayuda', exact: true }).click()
    await page.getByRole('button', { name: 'Acceso directo' }).click()
    await expect(
      page.getByText(
        'Esta demostración no instala ninguna aplicación ni consulta disponibilidad real.',
      ),
    ).toBeVisible()
    await page.getByRole('link', { name: 'Volver al catálogo' }).click()
    await expect(page.getByRole('heading', { name: 'Alquileres en Lima' })).toBeVisible()
  })

  test(`abrir la ayuda y seguir sus guías de ejemplo a ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 })
    await page.goto('/catalogo')
    await page.getByRole('button', { name: 'Explorar', exact: true }).click()
    await page.getByRole('link', { name: 'Centro de ayuda' }).click()
    await page.getByRole('button', { name: '¿Cómo abro un código QR?' }).click()
    await expect(page.getByText(/no se pueden escanear/)).toBeVisible()
    await page.getByRole('link', { name: 'Volver al catálogo' }).click()
    await expect(page.getByRole('heading', { name: 'Alquileres en Lima' })).toBeVisible()
    await page.goto('/ayuda')
    await page.getByRole('button', { name: '¿Cómo reviso los costos del alquiler?' }).click()
    await page.getByRole('link', { name: 'Ver ficha de Casa Grau' }).click()
    await page.getByRole('button', { name: 'Más detalles' }).click()
    await page.getByRole('button', { name: 'Precio y gastos' }).click()
    await page.getByRole('button', { name: 'Ver condiciones' }).click()
    await expect(page.getByRole('dialog', { name: 'Condiciones del alquiler' })).toBeVisible()
    await page.goto('/ayuda')
    await page.getByRole('button', { name: '¿Cómo exploro el recorrido?' }).click()
    await expect(page.getByText(/No hay panoramas 360° autorizados/)).toBeVisible()
    await page.getByRole('link', { name: 'Ver ficha de Casa Grau' }).click()
    await page.waitForLoadState('networkidle')
    await page.getByRole('button', { name: 'Recorrido 360°' }).click()
    await page.getByRole('button', { name: 'Cómo explorar las fotos' }).click()
    const guide = page.getByRole('dialog', { name: 'Cómo explorar las fotos' })
    await expect(guide).toBeVisible()
    await guide.getByRole('button', { name: 'Ver ambientes de ejemplo' }).click()
    await expect(page.getByRole('dialog', { name: 'Ambientes de ejemplo' })).toContainText(
      'no un panorama 360°',
    )
  })

  test(`acceso QR ilustrativo desde el menú hasta el mapa a ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 })
    await page.goto('/catalogo')
    await page.getByRole('button', { name: 'Explorar', exact: true }).click()
    await page.getByRole('link', { name: 'Abrir QR de catálogo de ejemplo' }).click()
    await expect(page.getByText(/no contiene un enlace escaneable/)).toBeVisible()
    await page.getByRole('link', { name: 'Abrir catálogo de ejemplo' }).click()
    await page.getByRole('link', { name: 'Ver mapa de ejemplo' }).click()
    await expect(page.getByRole('heading', { name: 'Mapa de Lima' })).toBeVisible()
  })
}
