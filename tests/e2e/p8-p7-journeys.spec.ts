import { expect, test } from '@playwright/test'

for (const width of [390, 1440]) {
  test(`entrada reservada llega a la confirmación simulada de alerta a ${width}px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 900 })
    await page.goto('/q/reservado-ejemplo')
    await page.getByRole('button', { name: 'Avísame si se libera' }).click()
    await page.getByRole('link', { name: 'Explorar alertas de ejemplo' }).click()
    await page.getByLabel('Correo (obligatorio)').fill('visita@example.com')
    await page.getByLabel('Quiero explorar los avisos de ejemplo.').check()
    await page.getByRole('button', { name: 'Continuar con el ejemplo' }).click()
    await expect(
      page.getByText('No se envió ningún enlace. El correo se descartó al continuar.'),
    ).toBeVisible()
  })

  test(`entrada pausada llega a la visita confirmada ficticia a ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 })
    await page.goto('/q/pausado-ejemplo')
    await page.getByRole('link', { name: 'Ver mis visitas de ejemplo' }).click()
    await page.getByRole('button', { name: 'Ver visita confirmada de ejemplo' }).click()
    await expect(page.getByRole('heading', { name: 'Visita confirmada de ejemplo' })).toBeVisible()
    await expect(page.locator('.tracking-demo')).toContainText('No corresponden a visitas reales')
  })

  test(`búsqueda sin resultados llega a la alerta de ejemplo a ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 })
    await page.goto('/catalogo')
    await page.getByLabel('Buscar por espacio o distrito').fill('sin coincidencias')
    await page
      .getByRole('complementary', { name: 'Otra opción de ejemplo' })
      .getByRole('link', { name: /Explorar avisos/ })
      .click()
    await page.getByLabel('Correo (obligatorio)').fill('visita@example.com')
    await page.getByLabel('Quiero explorar los avisos de ejemplo.').check()
    await page.getByRole('button', { name: 'Continuar con el ejemplo' }).click()
    await expect(
      page.getByText('No se envió ningún enlace. El correo se descartó al continuar.'),
    ).toBeVisible()
  })

  test(`estado vacío permite recuperación simulada y regresar a visitas a ${width}px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 900 })
    await page.goto('/mis-visitas')
    await page.getByRole('button', { name: 'Ver solicitud de ejemplo' }).click()
    await page.getByRole('button', { name: 'Retirar solicitud de ejemplo' }).click()
    await page
      .getByRole('dialog', { name: 'Retirar solicitud de ejemplo' })
      .getByRole('button', { name: 'Retirar ejemplo' })
      .click()
    await expect(
      page.getByRole('heading', { name: 'No hay visitas en este ejemplo' }),
    ).toBeVisible()
    await page.getByRole('link', { name: 'Explorar recuperación de ejemplo' }).click()
    await page.getByLabel('Correo de ejemplo (obligatorio)').fill('visita@example.com')
    await page.getByRole('button', { name: 'Simular recuperación' }).click()
    await expect(page.getByRole('status')).toContainText('No se envió ningún correo')
    await page.getByRole('link', { name: 'Ver visitas de ejemplo' }).click()
    await expect(page.getByRole('heading', { name: 'Mis visitas de ejemplo' })).toBeVisible()
  })

  test(`registrar desde acciones rápidas abre visita manual de ejemplo a ${width}px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 900 })
    await page.goto('/admin/inicio')
    await page.getByRole('button', { name: 'Ingresar', exact: true }).click()
    await page.getByRole('button', { name: 'Usar código de prueba · 123456' }).click()
    await page.getByRole('button', { name: 'Verificar e ingresar' }).click()
    await page
      .getByRole('button', { name: 'Registrar', exact: true })
      .filter({ visible: true })
      .click()
    await page
      .getByRole('dialog', { name: '¿Qué deseas registrar?' })
      .getByRole('button', { name: 'Visita de ejemplo' })
      .click()
    const detail = page.locator('.p-detail')
    await detail.getByLabel('Persona interesada de ejemplo').fill('Persona de prueba')
    await detail.getByLabel('Celular peruano de ejemplo').fill('987654321')
    await detail.getByRole('button', { name: 'Simular registro' }).click()
    await expect(detail.getByText('No se registró una visita', { exact: false })).toBeVisible()
    await detail
      .getByRole('button', { name: 'Ver visita confirmada independiente de ejemplo' })
      .click()
    await expect(detail.getByText('Confirmada en el ejemplo')).toBeVisible()
    await expect(detail).not.toContainText('Persona de prueba')
  })
}
