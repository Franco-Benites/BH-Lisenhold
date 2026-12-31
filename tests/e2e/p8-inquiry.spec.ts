import { expect, test } from '@playwright/test'

for (const width of [390, 1440]) {
  test(`consulta de otros espacios conserva borrador a ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 })
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.goto('/catalogo')
    await page.getByRole('link', { name: 'Consultar por espacios de San Miguel · ejemplo' }).click()
    await page.getByRole('button', { name: 'Consultar por Minidepa de ejemplo' }).click()
    const dialog = page.getByRole('dialog', { name: 'Consultar por Minidepa de ejemplo' })
    await dialog.getByLabel('Mensaje de ejemplo').fill('Consulta de prueba')
    await dialog.getByRole('button', { name: 'Explorar una visita de ejemplo' }).click()
    await expect(dialog.getByRole('heading', { name: 'Descartar mensaje' })).toBeFocused()
    await dialog.getByRole('button', { name: 'Seguir editando' }).click()
    await expect(
      dialog.getByRole('button', { name: 'Explorar una visita de ejemplo' }),
    ).toBeFocused()
    await expect(dialog.getByLabel('Mensaje de ejemplo')).toHaveValue('Consulta de prueba')
    await dialog.getByRole('button', { name: 'Volver a los espacios' }).click()
    await dialog.getByRole('button', { name: 'Descartar texto' }).click()
    await page.getByRole('button', { name: 'Consultar por Habitación de ejemplo' }).click()
    await expect(
      page.getByRole('dialog', { name: 'Consultar por Habitación de ejemplo' }),
    ).toBeVisible()
  })
}

for (const width of [390, 1440]) {
  for (const theme of ['dark', 'light']) {
    test(`consulta simulada recupera errores a ${width}px en ${theme}`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 })
      await page.emulateMedia({ reducedMotion: 'reduce' })
      await page.addInitScript((selectedTheme) => {
        localStorage.setItem(
          'bh.visitor.reading-preferences',
          JSON.stringify({ theme: selectedTheme, size: 'very-large', reducedMotion: true }),
        )
      }, theme)
      await page.goto('/espacios/casa-grau')
      await page.getByRole('button', { name: 'Más detalles' }).click()
      await page.getByRole('button', { name: 'Condiciones del alquiler' }).click()
      await page.getByRole('link', { name: 'Consultar por mascotas · ejemplo' }).click()
      await page.getByRole('button', { name: 'Enviar consulta de ejemplo' }).focus()
      await page.keyboard.press('Enter')
      await page.getByLabel('Tu nombre (obligatorio)').fill('Valeria Paz')
      await page.getByLabel('Correo de respuesta (obligatorio)').fill('valeria@')
      await page.getByLabel('Pregunta (obligatoria)').fill('¿Incluye agua?')
      await page.getByLabel('Acepto recibir respuesta a esta consulta.').check()
      await page.getByRole('button', { name: 'Simular envío' }).click()
      await expect(page.getByText('Escribe un correo completo, con dominio.')).toBeVisible()
      await expect(page.getByLabel('Pregunta (obligatoria)')).toHaveValue('¿Incluye agua?')
      await page.getByLabel('Correo de respuesta (obligatorio)').fill('valeria@example.com')
      await page.getByRole('button', { name: 'Cancelar' }).click()
      await expect(page.getByRole('heading', { name: 'Descartar consulta' })).toBeFocused()
      await expect(
        page.getByText('Si sales, perderás los datos escritos en esta pantalla.'),
      ).toBeVisible()
      await page.getByRole('button', { name: 'Seguir editando' }).click()
      await expect(page.getByRole('button', { name: 'Cancelar' })).toBeFocused()
      await page.getByRole('button', { name: 'Simular envío' }).click()
      await expect(page.getByRole('status')).toContainText('No se envió ninguna consulta')
      await page.getByRole('button', { name: 'Ver una respuesta de ejemplo' }).click()
      await expect(page.getByText('Esta conversación es ficticia', { exact: false })).toBeVisible()
      await page.getByRole('button', { name: 'Responder al ejemplo' }).click()
      await page.getByRole('button', { name: 'Simular respuesta' }).click()
      await expect(page.getByLabel('Respuesta de ejemplo (obligatoria)')).toBeFocused()
      await page
        .getByLabel('Respuesta de ejemplo (obligatoria)')
        .fill('Gracias por la información.')
      await page.getByRole('button', { name: 'Simular respuesta' }).click()
      await expect(page.getByRole('status')).toContainText('No se envió ninguna consulta')
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
      ).toBeTruthy()
    })
  }
}
