import { expect, test } from '@playwright/test'

for (const width of [390, 1440]) {
  test(`videollamada de ejemplo no accede a dispositivos a ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 })
    await page.goto('/mis-visitas')
    await page.getByRole('button', { name: 'Ver videollamada de ejemplo' }).click()
    await page.getByRole('button', { name: 'Preparar videollamada de ejemplo' }).click()
    const dialog = page.getByRole('dialog', { name: 'Antes de entrar · ejemplo' })
    await dialog.getByLabel('Micrófono de ejemplo').check()
    await dialog.getByLabel('Cámara de ejemplo').check()
    await expect(dialog).toContainText('No se accede a la cámara')
    await dialog.getByRole('button', { name: 'Volver al ejemplo' }).click()
    await page.getByRole('button', { name: 'Volver a mis visitas' }).click()
    await expect(page.getByRole('heading', { name: 'Mis visitas de ejemplo' })).toBeVisible()
  })
  test(`interés de ejemplo conserva el texto hasta descartarlo a ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 })
    await page.goto('/mis-visitas')
    await page.getByRole('button', { name: 'Ver historial de ejemplo' }).click()
    await page.getByRole('button', { name: 'Explorar interés por alquilar' }).click()
    const dialog = page.getByRole('dialog', { name: 'Interés por alquilar · ejemplo' })
    await dialog.getByLabel('Mensaje de ejemplo').fill('Me interesa el ejemplo')
    await dialog.getByRole('button', { name: 'Volver al historial' }).click()
    await dialog.getByRole('button', { name: 'Seguir editando' }).click()
    await expect(dialog.getByLabel('Mensaje de ejemplo')).toHaveValue('Me interesa el ejemplo')
    await dialog.getByRole('button', { name: 'Volver al historial' }).click()
    await dialog.getByRole('button', { name: 'Descartar texto' }).click()
    await expect(page.getByRole('heading', { name: 'Historial de ejemplo' })).toBeVisible()
  })
  test(`recuperación y enlace vencido son simulados a ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 })
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.goto('/mis-visitas/recuperar')
    await page.getByRole('button', { name: 'Ver enlace vencido de ejemplo' }).click()
    await expect(page.getByRole('heading', { name: 'Enlace vencido de ejemplo' })).toBeFocused()
    await page.getByRole('button', { name: 'Volver a recuperación de ejemplo' }).click()
    await page.getByRole('button', { name: 'Simular recuperación' }).click()
    await expect(page.getByLabel('Correo de ejemplo (obligatorio)')).toBeFocused()
    await page.getByLabel('Correo de ejemplo (obligatorio)').fill('visita@example.com')
    await page.getByRole('button', { name: 'Simular recuperación' }).click()
    await expect(page.getByRole('status')).toContainText('No se envió ningún correo')
    await page.getByRole('button', { name: 'Volver a intentar el ejemplo' }).click()
    await expect(page.getByLabel('Correo de ejemplo (obligatorio)')).toHaveValue('')
  })
}
import AxeBuilder from '@axe-core/playwright'

for (const width of [390, 1440]) {
  for (const theme of ['dark', 'light']) {
    test(`calendario conserva un día válido al cambiar de mes en ${theme} a ${width}px`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height: 900 })
      await page.emulateMedia({ reducedMotion: 'reduce' })
      await page.addInitScript(
        (value) =>
          localStorage.setItem(
            'bh.visitor.reading-preferences',
            JSON.stringify({ theme: value, size: 'very-large', reducedMotion: true }),
          ),
        theme,
      )
      await page.goto('/espacios/casa-grau/visita')
      await page.locator('#visit-date').fill('2028-01-31')
      await page.getByRole('button', { name: 'Elegir un día de ejemplo' }).click()
      const calendar = page.getByRole('dialog', { name: 'Elige un día de ejemplo' })
      await calendar.getByRole('button', { name: 'Mes siguiente' }).focus()
      await page.keyboard.press('Enter')
      await expect(calendar.getByRole('button', { name: '29 de febrero de 2028' })).toHaveAttribute(
        'aria-pressed',
        'true',
      )
      await expect(calendar.getByRole('button', { name: '30 de febrero de 2028' })).toHaveCount(0)
      await calendar.getByRole('button', { name: 'Elegir horario de ejemplo' }).click()
      await expect(page.locator('#visit-date')).toHaveValue('2028-02-29')
    })

    test(`alertas de ejemplo validan y permiten baja en ${theme} a ${width}px`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height: 900 })
      await page.emulateMedia({ reducedMotion: 'reduce' })
      await page.addInitScript(
        (value) =>
          localStorage.setItem(
            'bh.visitor.reading-preferences',
            JSON.stringify({ theme: value, size: 'very-large', reducedMotion: true }),
          ),
        theme,
      )
      await page.goto('/alertas')
      await page.getByRole('button', { name: 'Continuar con el ejemplo' }).click()
      await expect(page.locator('main').getByRole('alert')).toContainText('correo completo')
      await page.getByLabel('Correo (obligatorio)').fill('valeria@example.com')
      await page.getByLabel('Quiero explorar los avisos de ejemplo.').check()
      await page.getByRole('button', { name: 'Continuar con el ejemplo' }).click()
      await expect(
        page.getByText('No se envió ningún enlace. El correo se descartó al continuar.'),
      ).toBeVisible()
      await page.getByRole('button', { name: 'Simular confirmación' }).click()
      const audit = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze()
      expect(audit.violations).toEqual([])
      await page.locator('main').getByRole('button', { name: 'Eliminar alerta de ejemplo' }).click()
      const dialog = page.getByRole('dialog', { name: 'Eliminar alerta de ejemplo' })
      await dialog.getByRole('button', { name: 'Conservar' }).click()
      await expect(page.getByRole('checkbox', { name: /Avisos de ejemplo/ })).toBeChecked()
      await page.locator('main').getByRole('button', { name: 'Eliminar alerta de ejemplo' }).click()
      await dialog.getByRole('button', { name: 'Eliminar alerta de ejemplo' }).click()
      await expect(page.getByRole('heading', { name: 'No hay alertas de ejemplo' })).toBeVisible()
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
      ).toBeTruthy()
    })

    test(`visita simulada conserva datos y no reserva en ${theme} a ${width}px`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height: 900 })
      await page.emulateMedia({ reducedMotion: 'reduce' })
      await page.addInitScript(
        (value) =>
          localStorage.setItem(
            'bh.visitor.reading-preferences',
            JSON.stringify({ theme: value, size: 'very-large', reducedMotion: true }),
          ),
        theme,
      )
      await page.goto('/espacios/casa-grau/visita')
      await page.getByRole('button', { name: 'Elegir un día de ejemplo' }).click()
      const calendarPicker = page.getByRole('dialog', { name: 'Elige un día de ejemplo' })
      await expect(
        calendarPicker.getByRole('heading', { name: 'Elige un día de ejemplo' }),
      ).toBeFocused()
      await calendarPicker.getByRole('button', { name: 'Mes siguiente' }).click()
      await expect(
        calendarPicker.getByRole('group', { name: 'Días de agosto de 2027' }),
      ).toBeVisible()
      await calendarPicker.getByRole('button', { name: 'Mes anterior' }).click()
      await calendarPicker.getByRole('button', { name: '10 de julio de 2027' }).focus()
      await page.keyboard.press('ArrowRight')
      await expect(
        calendarPicker.getByRole('button', { name: '11 de julio de 2027' }),
      ).toBeFocused()
      await page.keyboard.press('Enter')
      await expect(
        calendarPicker.getByRole('button', { name: '11 de julio de 2027' }),
      ).toHaveAttribute('aria-pressed', 'true')
      await calendarPicker.getByRole('radio', { name: '12:00 p. m.' }).check()
      await calendarPicker.getByRole('button', { name: 'Elegir horario de ejemplo' }).click()
      await expect(page.locator('#visit-date')).toHaveValue('2027-07-11')
      await expect(page.getByRole('button', { name: 'Elegir un día de ejemplo' })).toBeFocused()
      await page.getByRole('button', { name: 'Elegir un día de ejemplo' }).click()
      await calendarPicker.getByRole('button', { name: '12 de julio de 2027' }).click()
      await page.keyboard.press('Escape')
      await expect(calendarPicker).toHaveCount(0)
      await expect(page.locator('#visit-date')).toHaveValue('2027-07-11')
      await expect(
        page.getByRole('group', { name: 'Horarios de ejemplo' }).getByRole('radio', {
          name: '12:00 p. m.',
        }),
      ).toBeChecked()
      await page.getByRole('button', { name: 'Ver ejemplo sin horarios' }).click()
      await expect(
        page.getByRole('heading', { name: 'Sin horarios en este ejemplo' }),
      ).toBeFocused()
      await page.getByRole('button', { name: /11 de julio de 2027.*ejemplo/ }).click()
      await expect(page.locator('#visit-date')).toHaveValue('2027-07-11')
      await expect(page.getByRole('button', { name: 'Ver ejemplo sin horarios' })).toBeFocused()
      await page.getByRole('button', { name: 'Ver ejemplo sin horarios' }).click()
      await page.getByRole('button', { name: 'Volver a los horarios de ejemplo' }).click()
      await expect(page.getByRole('button', { name: 'Ver ejemplo sin horarios' })).toBeFocused()
      await page.getByRole('radio', { name: '12:00 p. m.' }).check()
      await page.getByRole('radio', { name: 'Videollamada' }).check()
      await page.getByRole('button', { name: 'Continuar' }).click()
      await page.getByLabel('Nombre y apellido (obligatorio)').fill('Valeria Paz')
      await page.getByLabel('Celular peruano (obligatorio)').fill('987')
      await page.getByLabel('Correo (obligatorio)').fill('valeria@example.com')
      await page.getByLabel('Acepto continuar con esta visita de ejemplo.').check()
      await page.getByRole('button', { name: 'Revisar solicitud de ejemplo' }).click()
      await expect(page.locator('main').getByRole('alert')).toContainText('9 dígitos')
      await page.getByLabel('Celular peruano (obligatorio)').fill('987654321')
      await page.getByRole('button', { name: 'Revisar solicitud de ejemplo' }).click()
      await expect(page.getByText('Videollamada', { exact: true })).toBeVisible()
      await page.getByRole('button', { name: 'Simular solicitud repetida' }).click()
      await expect(
        page.getByRole('heading', { name: 'Solicitud repetida de ejemplo' }),
      ).toBeFocused()
      await page.getByRole('button', { name: 'Volver a revisar' }).click()
      await page.getByRole('button', { name: 'Simular turno ocupado' }).click()
      const conflict = page.getByRole('dialog', { name: 'Turno ocupado de ejemplo' })
      await expect(conflict.getByRole('heading')).toBeFocused()
      const conflictAudit = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze()
      expect(conflictAudit.violations).toEqual([])
      await conflict.getByRole('radio', { name: '4:00 p. m.' }).check()
      await conflict.getByRole('button', { name: 'Volver a revisar' }).click()
      await expect(page.locator('.visit-demo .alert-summary').last()).toContainText('12:00 p. m.')
      await page.getByRole('button', { name: 'Simular turno ocupado' }).click()
      await conflict.getByRole('radio', { name: '4:00 p. m.' }).check()
      await conflict.getByRole('button', { name: 'Revisar horario alternativo de ejemplo' }).click()
      await expect(page.locator('.visit-demo .alert-summary').last()).toContainText('4:00 p. m.')
      await page.getByRole('button', { name: 'Simular turno ocupado' }).click()
      await page.getByRole('button', { name: 'Elegir otro horario' }).click()
      await page.getByRole('radio', { name: '12:00 p. m.' }).check()
      await page.getByRole('button', { name: 'Continuar' }).click()
      await expect(page.getByLabel('Nombre y apellido (obligatorio)')).toHaveValue('Valeria Paz')
      await page.getByRole('button', { name: 'Revisar solicitud de ejemplo' }).click()
      await expect(
        page.getByRole('heading', { name: 'Revisa el nuevo horario de ejemplo' }),
      ).toBeFocused()
      await page.getByRole('button', { name: 'Simular solicitud', exact: true }).click()
      await expect(page.getByRole('heading', { name: 'Nuevo horario simulado' })).toBeFocused()
      await expect(page.getByRole('status')).toContainText('no se reservó un horario')
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
      ).toBeTruthy()
    })

    test(`seguimiento conserva horario original en ${theme} a ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 })
      await page.emulateMedia({ reducedMotion: 'reduce' })
      await page.addInitScript(
        (value) =>
          localStorage.setItem(
            'bh.visitor.reading-preferences',
            JSON.stringify({ theme: value, size: 'very-large', reducedMotion: true }),
          ),
        theme,
      )
      await page.goto('/mis-visitas')
      await page.getByRole('button', { name: 'Ver visita confirmada de ejemplo' }).click()
      await page.getByRole('button', { name: 'Antes de la visita · ejemplo' }).click()
      await page.getByRole('button', { name: 'Cómo llegar · ejemplo' }).click()
      await expect(page.getByRole('dialog', { name: 'Cómo llegar · ejemplo' })).toContainText(
        'no abre mapas externos',
      )
      await page
        .getByRole('dialog', { name: 'Cómo llegar · ejemplo' })
        .getByRole('button', { name: 'Volver a la visita de ejemplo' })
        .click()
      await page
        .locator('.tracking-demo')
        .getByRole('button', { name: 'Volver a la visita de ejemplo' })
        .click()
      await page.getByRole('button', { name: 'Cambiar horario de ejemplo' }).click()
      const dialog = page.getByRole('dialog', { name: 'Cambiar horario de ejemplo' })
      await expect(dialog.getByRole('heading')).toBeFocused()
      await dialog.getByLabel('Nueva fecha de ejemplo').fill('2027-07-13')
      await dialog.getByRole('button', { name: 'Simular propuesta' }).click()
      await expect(
        page.getByText(
          'El horario original del ejemplo se mantiene mientras se espera la respuesta simulada.',
        ),
      ).toBeVisible()
      await page.getByRole('button', { name: 'Conservar el original' }).click()
      await expect(page.getByText(/10 de julio de 2027 · 10:00 a. m./)).toBeVisible()
      await page.getByRole('button', { name: 'Calendario · ejemplo' }).click()
      const calendar = page.getByRole('dialog', { name: 'Calendario · ejemplo' })
      await expect(calendar.getByRole('heading')).toBeFocused()
      await calendar.getByLabel('Descargar archivo .ics').check()
      await expect(calendar.getByText('no se crea un evento', { exact: false })).toBeVisible()
      await calendar.getByRole('button', { name: 'Volver a la visita de ejemplo' }).click()
      await page.getByRole('button', { name: 'Recordatorio · ejemplo' }).click()
      const reminder = page.getByRole('dialog', { name: 'Recordatorio · ejemplo' })
      await reminder.getByLabel('Un día antes').check()
      await expect(reminder).toContainText('no se crea un evento ni se programa un recordatorio')
      await reminder.getByRole('button', { name: 'Volver a la visita de ejemplo' }).click()
      await page.getByRole('button', { name: 'Cambiar horario de ejemplo' }).click()
      const firstChange = page.getByRole('dialog', { name: 'Cambiar horario de ejemplo' })
      await firstChange.getByLabel('Nueva fecha de ejemplo').fill('2027-07-13')
      await firstChange.getByRole('button', { name: 'Simular propuesta' }).click()
      await page.getByRole('button', { name: 'Simular aceptación' }).click()
      await page.getByRole('button', { name: 'Actualizar calendario · ejemplo' }).click()
      const updated = page.getByRole('dialog', { name: 'Actualizar calendario · ejemplo' })
      await expect(updated).toContainText('13 de julio de 2027')
      await updated.getByRole('button', { name: 'Volver a la visita de ejemplo' }).click()
      await page.getByRole('button', { name: 'Cambiar horario de ejemplo' }).click()
      const nextChange = page.getByRole('dialog', { name: 'Cambiar horario de ejemplo' })
      await nextChange.getByLabel('Nueva fecha de ejemplo').fill('2027-07-14')
      await nextChange.getByRole('button', { name: 'Simular propuesta' }).click()
      await expect(
        page.locator('.tracking-demo').getByText('13 de julio de 2027', { exact: false }),
      ).toBeVisible()
      await page.getByRole('button', { name: 'Conservar el original' }).click()
      await page.getByRole('button', { name: 'Ver propuesta de ejemplo' }).click()
      await page.getByRole('button', { name: 'Rechazar cambio de ejemplo' }).click()
      const rejection = page.getByRole('dialog', { name: 'Rechazar cambio de ejemplo' })
      await rejection.getByLabel('Mensaje opcional de ejemplo').fill('No puedo en esa fecha.')
      await rejection.getByRole('button', { name: 'Rechazar propuesta de ejemplo' }).click()
      await expect(
        page.locator('.tracking-demo').getByText('13 de julio de 2027', { exact: false }),
      ).toBeVisible()
      await page.getByRole('button', { name: 'Ver propuesta de ejemplo' }).click()
      await page.getByRole('button', { name: 'Aceptar cambio de ejemplo' }).click()
      await page.getByRole('button', { name: 'Actualizar calendario · ejemplo' }).click()
      await expect(
        page.getByRole('dialog', { name: 'Actualizar calendario · ejemplo' }),
      ).toContainText('14 de julio de 2027')
      await page
        .getByRole('dialog', { name: 'Actualizar calendario · ejemplo' })
        .getByRole('button', { name: 'Volver a la visita de ejemplo' })
        .click()
      await page.getByRole('button', { name: 'Cancelar visita de ejemplo' }).click()
      await page.getByLabel('Motivo opcional de ejemplo').selectOption('schedule')
      await page
        .getByRole('dialog', { name: 'Cancelar visita de ejemplo' })
        .getByRole('button', { name: 'Cancelar ejemplo' })
        .click()
      await expect(page.getByRole('heading', { name: 'Cancelación de ejemplo' })).toBeVisible()
      await page.getByRole('button', { name: 'Volver a mis visitas de ejemplo' }).click()
      await page.getByRole('button', { name: 'Ver solicitud de ejemplo' }).click()
      await page.getByRole('button', { name: 'Ver solicitud no aceptada de ejemplo' }).click()
      await expect(
        page.getByRole('heading', { name: 'Solicitud no aceptada de ejemplo' }),
      ).toBeVisible()
      await page.getByRole('button', { name: 'Volver a mis visitas de ejemplo' }).click()
      await page.getByRole('button', { name: 'Ver solicitud de ejemplo' }).click()
      await page.getByRole('button', { name: 'Retirar solicitud de ejemplo' }).click()
      await page
        .getByRole('dialog', { name: 'Retirar solicitud de ejemplo' })
        .getByRole('button', { name: 'Retirar ejemplo' })
        .click()
      await expect(
        page.getByRole('heading', { name: 'No hay visitas en este ejemplo' }),
      ).toBeVisible()
    })
  }
}
