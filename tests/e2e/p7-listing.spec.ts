import { expect, test } from '@playwright/test'

for (const width of [390, 1440]) {
  test(`las fichas sin fotos muestran sus características de ejemplo a ${width}px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 900 })
    await page.goto('/espacios/minidepa')
    await expect(page.getByText('Sin fotos de ejemplo para este espacio.')).toBeVisible()
    await expect(page.getByRole('listitem').filter({ hasText: 'Cocina propia' })).toBeVisible()
    await expect(page.getByRole('listitem').filter({ hasText: 'Internet incluido' })).toBeVisible()
    await page.getByRole('button', { name: 'Más detalles' }).click()
    await page.getByRole('button', { name: 'Precio y gastos' }).click()
    const minidepaCosts = page.getByRole('dialog', { name: 'Precio y gastos' })
    await expect(minidepaCosts.getByText('Primer mes de ejemplo')).toBeVisible()
    await expect(minidepaCosts.getByText('Garantía de ejemplo')).toBeVisible()
    await expect(minidepaCosts.getByRole('list', { name: 'Servicios de ejemplo' })).toContainText(
      'Luz por consumo',
    )
    await page.goto('/espacios/habitacion')
    await expect(page.getByText('Sin fotos de ejemplo para este espacio.')).toBeVisible()
    await expect(page.getByRole('listitem').filter({ hasText: 'baño compartido' })).toBeVisible()
    await expect(page.getByRole('listitem').filter({ hasText: 'Internet incluido' })).toBeVisible()
    await expect(page.getByRole('listitem').filter({ hasText: 'Cocina propia' })).toHaveCount(0)
    await page.getByRole('button', { name: 'Más detalles' }).click()
    await page.getByRole('button', { name: 'Precio y gastos' }).click()
    const roomCosts = page.getByRole('dialog', { name: 'Precio y gastos' })
    await expect(roomCosts.getByRole('list', { name: 'Servicios de ejemplo' })).toContainText(
      'Baño compartido',
    )
  })

  test(`catálogo y ficha de ejemplo a ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 })
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.goto('/catalogo')
    await page.getByLabel('Buscar por espacio o distrito').fill('sin coincidencias')
    await expect(page.getByRole('heading', { name: 'Sin resultados' })).toBeVisible()
    await page.getByRole('button', { name: 'limpia los filtros' }).click()
    await page.getByRole('link', { name: /Casa Grau · Departamento/ }).click()
    await expect(page.getByRole('heading', { name: 'Casa Grau' })).toBeVisible()
    await page.getByRole('button', { name: 'Cocina de Casa Grau' }).click()
    await expect(page.getByRole('img', { name: 'Cocina de Casa Grau' })).toBeVisible()
    const tour = page.getByRole('button', { name: 'Recorrido 360°' })
    await tour.focus()
    await page.keyboard.press('Enter')
    const dialog = page.getByRole('dialog', { name: 'Recorrido no disponible' })
    await expect(dialog).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(tour).toBeFocused()
    await tour.click()
    await dialog.getByRole('button', { name: 'Reintentar' }).click()
    await expect(dialog.getByRole('status')).toContainText('sigue sin estar disponible')
    await dialog.getByRole('button', { name: 'Simular carga del recorrido' }).click()
    const loading = page.getByRole('dialog', { name: 'Carga del recorrido de ejemplo' })
    await expect(loading.getByRole('status')).toContainText('no se está descargando')
    await loading.getByRole('button', { name: 'Ver resultado de ejemplo' }).click()
    await dialog.getByRole('button', { name: 'Cómo explorar las fotos' }).click()
    const guide = page.getByRole('dialog', { name: 'Cómo explorar las fotos' })
    await expect(guide).toContainText('galería ofrece fotos fijas')
    await guide.getByRole('button', { name: 'Ver ambientes de ejemplo' }).click()
    const environments = page.getByRole('dialog', { name: 'Ambientes de ejemplo' })
    await expect(environments).toContainText('no un panorama 360°')
    await environments.getByRole('button', { name: 'Siguiente' }).click()
    await expect(environments.getByRole('img', { name: 'Dormitorio de Casa Grau' })).toBeVisible()
    await environments.getByRole('button', { name: 'Mostrar descripción' }).click()
    await expect(environments.getByRole('status')).toContainText('No se reproduce audio')
    await environments.getByRole('button', { name: 'Ocultar descripción' }).click()
    await expect(environments.getByRole('status')).toHaveCount(0)
    for (const name of ['Balcón', 'Sala', 'Cocina']) {
      await environments.getByRole('button', { name: 'Siguiente' }).click()
      await expect(environments.getByRole('img', { name: `${name} de Casa Grau` })).toBeVisible()
    }
    await environments.getByRole('button', { name: 'Anterior' }).click()
    await expect(environments.getByRole('img', { name: 'Sala de Casa Grau' })).toBeVisible()
    await environments.getByRole('button', { name: 'Volver a la guía' }).click()
    await guide.getByRole('button', { name: 'Ver fotos' }).click()
    await expect(page.getByRole('heading', { name: 'Fotos del espacio' })).toBeVisible()
    await page.getByRole('button', { name: 'Agendar visita' }).click()
    await expect(page.getByRole('dialog')).toContainText('No se ha enviado ninguna solicitud')
    await page.keyboard.press('Escape')
    await expect(page.getByRole('dialog')).toHaveCount(0)
    await page.getByRole('button', { name: 'Resumen', exact: true }).click()
    await page.getByRole('button', { name: 'Más detalles' }).click()
    await page.getByRole('button', { name: 'Opciones del anuncio' }).click()
    await expect(page.getByRole('dialog', { name: 'Opciones del anuncio' })).toContainText(
      'Comparar espacios guardados',
    )
    const options = page.getByRole('dialog', { name: 'Opciones del anuncio' })
    await options.getByRole('button', { name: 'Guardar', exact: true }).click()
    await expect(options.getByRole('button', { name: 'Quitar de guardados' })).toBeVisible()
    await options.getByRole('button', { name: 'Quitar de guardados' }).click()
    await page.getByRole('button', { name: 'Volver a detalles' }).click()
    await page.getByRole('button', { name: 'Precio y gastos' }).click()
    const costs = page.getByRole('dialog', { name: 'Precio y gastos' })
    await expect(costs).toContainText('S/ 3,600')
    await expect(costs.getByText('Primer mes de ejemplo')).toBeVisible()
    await expect(costs.getByText('Garantía de ejemplo')).toBeVisible()
    await expect(costs.getByRole('list', { name: 'Servicios de ejemplo' })).toContainText(
      'Agua compartida',
    )
    await page.getByRole('button', { name: 'Ver condiciones' }).click()
    await expect(
      page.getByRole('dialog', { name: 'Condiciones del alquiler' }).getByRole('heading', {
        name: 'Condiciones del alquiler',
      }),
    ).toBeFocused()
    await expect(page.locator('dl[aria-label="Condiciones de ejemplo"]')).toContainText('12 meses')
    await page.getByRole('button', { name: 'Requisitos' }).click()
    await expect(page.getByRole('dialog', { name: 'Para alquilar' })).toContainText(
      'Documento de identidad',
    )
    await expect(
      page
        .getByRole('dialog', { name: 'Para alquilar' })
        .getByRole('heading', { name: 'Para alquilar' }),
    ).toBeFocused()
    await page.keyboard.press('Escape')
    await expect(page.getByRole('dialog')).toHaveCount(0)
    const details = page.getByRole('button', { name: 'Más detalles' })
    await expect(details).toBeFocused()
    await details.click()
    await expect(page.getByRole('dialog', { name: 'Más detalles' })).toBeVisible()
    await page.getByRole('button', { name: 'Acceso al edificio' }).click()
    await expect(page.getByRole('dialog', { name: 'Acceso al edificio' })).toContainText(
      'aún no están disponibles',
    )
    await page.getByRole('button', { name: 'Ver ubicación aproximada' }).click()
    await expect(page.getByRole('heading', { name: 'Ubicación aproximada' })).toBeVisible()
    await expect(
      page.getByRole('img', { name: /Esquema ilustrativo de Barranco, sin calles/ }),
    ).toBeVisible()
    await page.getByRole('button', { name: 'Alrededores de ejemplo' }).click()
    await expect(page.getByRole('dialog', { name: 'Alrededores de ejemplo' })).toContainText(
      'No se muestran lugares',
    )
    await page.keyboard.press('Escape')
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
    ).toBeTruthy()
  })

  test(`opciones del anuncio y reporte sin envío a ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 })
    await page.goto('/espacios/casa-grau')
    await page.getByRole('button', { name: 'Más detalles' }).click()
    await page.getByRole('button', { name: 'Opciones del anuncio' }).click()
    await page.getByRole('button', { name: 'Compartir ejemplo' }).click()
    await page.getByRole('button', { name: 'Ver mensaje de ejemplo' }).click()
    await expect(page.getByRole('dialog', { name: 'Mensaje de ejemplo' })).toContainText(
      'Casa Grau',
    )
    await page.getByRole('button', { name: 'Volver a compartir' }).click()
    await page.keyboard.press('Escape')
    await expect(page.getByRole('dialog')).toHaveCount(0)
    await page.getByRole('button', { name: 'Más detalles' }).click()
    await expect(page.getByRole('dialog', { name: 'Más detalles' })).toBeVisible()
    await page.getByRole('button', { name: 'Opciones del anuncio' }).click()
    await page.getByRole('link', { name: 'Reportar anuncio de ejemplo' }).last().click()
    await page.getByRole('button', { name: 'Revisar reporte' }).click()
    await expect(page.locator('main').getByRole('alert')).toContainText('Selecciona un motivo')
    await page.getByLabel('Motivo del reporte').selectOption({ label: 'Información incorrecta' })
    await page.getByRole('button', { name: 'Revisar reporte' }).click()
    await page.getByRole('button', { name: 'Simular envío' }).click()
    await expect(page.getByText('El recorrido terminó sin enviar datos.')).toBeVisible()
  })
}
