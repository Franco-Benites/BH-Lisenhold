import { expect, test } from '@playwright/test'

for (const width of [390, 1440]) {
  test(`privacidad abre búsqueda sin historial y conserva guardados a ${width}px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 900 })
    await page.goto('/catalogo')
    await page.getByRole('button', { name: 'Guardar Casa Grau' }).click()
    const saved = await page.evaluate(() => localStorage.getItem('bh.visitor.saved-examples'))
    await page.getByRole('button', { name: 'Explorar', exact: true }).click()
    await page.getByRole('link', { name: 'Accesibilidad y privacidad' }).click()
    await page.getByRole('button', { name: 'Borrar historial' }).click()
    const privacy = page.getByRole('dialog', { name: 'Borrar historial' })
    await expect(privacy).toContainText('no hay historial que borrar')
    await privacy.getByRole('link', { name: 'Ver búsqueda sin historial' }).click()
    const search = page.getByRole('dialog', { name: 'Buscar en Lima' })
    await expect(search.getByRole('status')).toContainText('No hay historial de búsquedas')
    await search.getByRole('button', { name: 'Ver todos los espacios' }).click()
    await expect(page.getByRole('heading', { name: '3 espacios de ejemplo' })).toBeVisible()
    expect(await page.evaluate(() => localStorage.getItem('bh.visitor.saved-examples'))).toBe(saved)
  })

  test(`preferencias y reporte ilustrativo a ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 })
    await page.goto('/catalogo')
    await page.getByRole('button', { name: 'Guardar Casa Grau' }).click()
    await page.getByRole('link', { name: 'Preferencias' }).click()
    await page.getByLabel('Tema', { exact: true }).selectOption('light')
    await page.getByLabel('Tamaño del texto').selectOption('very-large')
    await page.getByRole('switch', { name: 'Reducir movimiento' }).click()
    await page.getByRole('button', { name: 'Aplicar cambios' }).click()
    await expect(page.getByRole('status')).toContainText('Preferencias aplicadas')
    await page.getByRole('button', { name: 'Borrar historial' }).click()
    await expect(page.getByRole('dialog', { name: 'Borrar historial' })).toContainText(
      'no hay historial que borrar',
    )
    await page.keyboard.press('Escape')
    await expect(page.locator('.listing-page')).toHaveAttribute('data-theme', 'light')
    await expect
      .poll(() => page.evaluate(() => getComputedStyle(document.documentElement).fontSize))
      .toBe('24px')
    await page.getByRole('link', { name: 'Volver al catálogo' }).click()
    await expect(page.locator('.listing-page')).toHaveAttribute('data-theme', 'light')
    await expect(page.getByRole('link', { name: 'Guardados (1)' })).toBeVisible()
    await page.getByRole('link', { name: 'Ayuda', exact: true }).click()
    await page.getByRole('link', { name: 'Reportar un anuncio de ejemplo' }).click()
    await page.getByRole('button', { name: 'Revisar reporte' }).click()
    await expect(page.locator('main').getByRole('alert')).toContainText('Selecciona un motivo')
    await page.getByLabel('Motivo del reporte').selectOption({ label: 'Información incorrecta' })
    await page.getByLabel('Comentario opcional').fill('Comentario de prueba local')
    await page.getByRole('button', { name: 'Revisar reporte' }).click()
    await expect(page.getByText('Comentario: Comentario de prueba local')).toBeVisible()
    await page.getByRole('button', { name: 'Editar motivo' }).click()
    await expect(page.getByLabel('Comentario opcional')).toHaveValue('Comentario de prueba local')
    await page.getByRole('button', { name: 'Revisar reporte' }).click()
    await page.getByRole('button', { name: 'Simular envío' }).click()
    await expect(page.getByText('El recorrido terminó sin enviar datos.')).toBeVisible()
    expect(await page.evaluate(() => JSON.stringify(localStorage))).not.toContain(
      'Comentario de prueba local',
    )
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
    ).toBeTruthy()
  })

  test(`previsualizar lectura sin guardar a ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 })
    await page.goto('/preferencias')
    await page.getByLabel('Tema', { exact: true }).selectOption('light')
    await page.getByLabel('Tamaño del texto').selectOption('large')
    await page.getByRole('button', { name: 'Vista previa' }).click()
    const preview = page.getByRole('dialog', { name: 'Vista previa' })
    await expect(preview.locator('.visitor-preview')).toHaveAttribute('data-theme', 'light')
    await preview.getByRole('button', { name: 'Descripción de la foto' }).click()
    await expect(preview.getByText(/Una sala amoblada/)).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(page.getByRole('button', { name: 'Vista previa' })).toBeFocused()
    expect(
      await page.evaluate(() => localStorage.getItem('bh.visitor.reading-preferences')),
    ).toBeNull()
    await page.getByRole('button', { name: 'Vista previa' }).click()
    await preview.getByRole('button', { name: 'Usar estos ajustes' }).click()
    await expect(page.getByRole('status')).toContainText('Preferencias aplicadas')
    await expect(page.locator('.listing-page')).toHaveAttribute('data-theme', 'light')
  })

  test(`leer la descripción y abrir la foto sin aplicar ajustes a ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 })
    await page.goto('/ayuda')
    await page.getByRole('link', { name: 'Accesibilidad y privacidad' }).click()
    await page.getByLabel('Tamaño del texto').selectOption('large')
    await page.getByRole('button', { name: 'Vista previa' }).click()
    const preview = page.getByRole('dialog', { name: 'Vista previa' })
    await preview.getByRole('button', { name: 'Descripción de la foto' }).click()
    await expect(preview.getByText(/Una sala amoblada/)).toBeVisible()
    await preview.getByRole('link', { name: 'Ver la sala en la galería de ejemplo' }).click()
    await page.waitForLoadState('networkidle')
    await page.getByRole('button', { name: 'Abrir Sala de Casa Grau' }).click()
    await expect(page.getByRole('dialog', { name: /Sala de Casa Grau/ })).toBeVisible()
    expect(
      await page.evaluate(() => localStorage.getItem('bh.visitor.reading-preferences')),
    ).toBeNull()
  })
}
