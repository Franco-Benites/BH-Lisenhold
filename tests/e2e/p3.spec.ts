import { expect, test } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'

test('access dialog supports keyboard and enlarged text', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 800 })
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/admin/inquilinos')
  await page.getByRole('button', { name: 'Ingresar', exact: true }).click()
  await page.getByRole('button', { name: 'Usar código de prueba · 123456' }).click()
  await page.getByRole('button', { name: 'Verificar e ingresar' }).click()
  await page.getByRole('button', { name: 'Ver accesos por espacio' }).click()
  await page.getByRole('button', { name: /Espacio de ejemplo/ }).click()
  await page.evaluate(() => {
    document.documentElement.style.fontSize = '200%'
  })
  await page.getByRole('button', { name: 'Renovar acceso', exact: true }).focus()
  await page.keyboard.press('Enter')
  const dialog = page.getByRole('dialog', { name: 'Renovar acceso' })
  await expect(dialog).toBeVisible()
  const audit = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
    .analyze()
  expect(audit.violations.map((violation) => violation.id)).toEqual([])
  await page.keyboard.press('Tab')
  await expect(dialog.getByRole('button', { name: 'Cerrar', exact: true })).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(dialog).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Renovar acceso', exact: true })).toBeFocused()
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
})

for (const width of [426, 1400]) {
  test(`expiring lease renewal example at ${width}`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 })
    await page.goto('/admin/alquileres')
    await page.getByRole('button', { name: 'Ingresar', exact: true }).click()
    await page.getByRole('button', { name: 'Usar código de prueba · 123456' }).click()
    await page.getByRole('button', { name: 'Verificar e ingresar' }).click()
    await page.locator('.p-detail').getByRole('button', { name: 'Por vencer', exact: true }).click()
    await page.getByRole('button', { name: 'Preparar renovación' }).click()
    await expect(page.locator('.p-portal:visible [data-view]')).toHaveAttribute('data-view', 'A521')
    await page.goBack()
    await page.getByRole('button', { name: /Alquiler de ejemplo/ }).click()
    await page.getByRole('button', { name: 'Renovar alquiler', exact: true }).click()
    await expect(page.locator('.p-portal:visible [data-view]')).toHaveAttribute('data-view', 'A521')
    await page.getByRole('textbox', { name: 'Inicio', exact: true }).fill('2029-01-01')
    await page.getByRole('textbox', { name: 'Fin', exact: true }).fill('2029-12-31')
    await page.getByRole('button', { name: 'Confirmar demostración' }).click()
    await expect(page.locator('.p-portal:visible [data-view]')).toHaveAttribute('data-view', 'A522')
    await expect(page.getByRole('status')).toContainText('No se renovó ningún contrato')
  })

  test(`history entry points at ${width}`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 })
    await page.goto('/admin/alquileres')
    await page.getByRole('button', { name: 'Ingresar', exact: true }).click()
    await page.getByRole('button', { name: 'Usar código de prueba · 123456' }).click()
    await page.getByRole('button', { name: 'Verificar e ingresar' }).click()
    await page
      .locator('.p-detail')
      .getByRole('button', { name: /Inquilino de ejemplo/ })
      .click()
    await page.getByRole('button', { name: 'Historial', exact: true }).click()
    await expect(page.locator('.p-portal:visible [data-view]')).toHaveAttribute('data-view', 'A412')
    await page.goBack()
    await page.goBack()
    await page.getByRole('button', { name: 'Ver directorio' }).click()
    await page.locator('.p-detail').getByRole('button', { name: 'Anteriores', exact: true }).click()
    await page.getByRole('button', { name: 'Consultar historial' }).click()
    await expect(page.locator('.p-portal:visible [data-view]')).toHaveAttribute('data-view', 'A412')
    await page.goBack()
    await page.getByRole('button', { name: /Estancia de ejemplo/ }).click()
    await expect(page.locator('.p-portal:visible [data-view]')).toHaveAttribute('data-view', 'A412')
  })

  test(`access demonstrations at ${width}`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 })
    await page.goto('/admin/inquilinos')
    await page.getByRole('button', { name: 'Ingresar', exact: true }).click()
    await page.getByRole('button', { name: 'Usar código de prueba · 123456' }).click()
    await page.getByRole('button', { name: 'Verificar e ingresar' }).click()
    await page.getByRole('button', { name: 'Ver accesos por espacio' }).click()
    await page.locator('.p-detail').getByRole('button', { name: 'Inactivos' }).click()
    await expect(page.getByText('Cuenta de ejemplo inactiva')).toBeVisible()
    await page.locator('.p-detail').getByRole('button', { name: 'Activos', exact: true }).click()
    await page.getByRole('button', { name: /Espacio de ejemplo/ }).click()
    await page.getByRole('button', { name: 'Renovar acceso', exact: true }).click()
    const renewal = page.getByRole('dialog', { name: 'Renovar acceso' })
    await expect(renewal.getByText('Renovar acceso', { exact: true })).toBeFocused()
    await page.keyboard.press('Escape')
    await expect(renewal).toHaveCount(0)
    await page.getByRole('button', { name: 'Renovar acceso', exact: true }).click()
    await renewal.getByLabel('Entregar una clave temporal').check()
    await renewal.getByRole('button', { name: 'Continuar demostración' }).click()
    await expect(page.getByRole('dialog', { name: 'Clave temporal' })).toContainText(
      'No se generó ninguna clave temporal.',
    )
    await page.getByRole('button', { name: 'Entendido' }).click()
    await page.getByRole('button', { name: 'Suspender acceso', exact: true }).click()
    await page
      .getByRole('dialog', { name: 'Suspender acceso' })
      .getByRole('button', { name: 'Confirmar demostración' })
      .click()
    await expect(page.getByRole('status')).toContainText('No se suspendió ningún acceso.')
    await page.getByRole('button', { name: 'Volver a la cuenta' }).click()
    await page.getByRole('button', { name: /Actividad de la cuenta/ }).click()
    await page.getByRole('button', { name: 'Cerrar sesiones de ejemplo' }).click()
    await expect(page.getByRole('status')).toContainText('No se cerró ninguna sesión.')
  })

  test(`tenant lease views at ${width}`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 })
    await page.goto('/mi/alquiler')
    await page.getByRole('button', { name: 'Ingresar', exact: true }).click()
    await expect(page.locator('.p-portal:visible [data-view]')).toHaveAttribute('data-view', 'I301')
    await page.getByRole('button', { name: 'Ver contrato', exact: true }).click()
    await expect(page.locator('.p-portal:visible [data-view]')).toHaveAttribute('data-view', 'I302')
    await expect(
      page.getByText('No hay un archivo de contrato disponible en esta demostración.'),
    ).toBeVisible()
    await expect(page.getByRole('button', { name: 'Descargar contrato' })).toBeDisabled()
    await expect(page.getByText('Vista de ejemplo; no sustituye al documento.')).toBeVisible()
    await page.getByRole('button', { name: 'Ver ejemplo del resultado' }).click()
    await expect(page.getByRole('status')).toContainText('No se descargó ningún archivo.')
    await page.getByRole('button', { name: 'Volver a mi alquiler' }).click()
    await expect(page.locator('.p-portal:visible [data-view]')).toHaveAttribute('data-view', 'I301')
  })

  test(`demo lease and resident directories at ${width}`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 })
    await page.goto('/admin/alquileres')
    await page.getByRole('button', { name: 'Ingresar', exact: true }).click()
    await page.getByRole('button', { name: 'Usar código de prueba · 123456' }).click()
    await page.getByRole('button', { name: 'Verificar e ingresar' }).click()
    await expect(page.locator('.p-portal:visible [data-view]')).toHaveAttribute('data-view', 'A501')
    await expect(page.getByText('Datos de demostración.', { exact: true })).toBeVisible()
    await page.getByRole('searchbox', { name: 'Buscar alquiler' }).fill('sin coincidencia')
    await page.locator('.p-detail').getByRole('button', { name: 'Cerrados', exact: true }).click()
    await expect(page.getByRole('button', { name: /Estancia de ejemplo/ })).toBeVisible()
    await page.locator('.p-detail').getByRole('button', { name: 'Vigentes', exact: true }).click()
    await expect(page.getByRole('searchbox', { name: 'Buscar alquiler' })).toHaveValue(
      'sin coincidencia',
    )
    await page.getByRole('searchbox', { name: 'Buscar alquiler' }).fill('')
    await page.locator('.p-detail').getByRole('button', { name: 'Cerrados', exact: true }).click()
    await page.getByRole('button', { name: /Estancia de ejemplo/ }).click()
    await expect(page.locator('.p-portal:visible [data-view]')).toHaveAttribute('data-view', 'A412')
    await page.getByRole('button', { name: /Inquilino de ejemplo/ }).click()
    await expect(page.locator('.p-portal:visible [data-view]')).toHaveAttribute('data-view', 'A413')
    await page.goBack()
    await page.goBack()
    await page.locator('.p-detail').getByRole('button', { name: 'Vigentes', exact: true }).click()
    await page.locator('.p-detail').getByRole('button', { name: 'Nuevo alquiler' }).click()
    await expect(page.getByRole('button', { name: 'Continuar', exact: true })).toBeDisabled()
    await page.getByRole('button', { name: /Departamento de ejemplo/ }).click()
    await page.getByRole('button', { name: 'Continuar', exact: true }).click()
    await page.locator('.p-detail').getByRole('button', { name: 'Registrar inquilino' }).click()
    const newResident = page.getByRole('dialog', { name: 'Registrar inquilino' })
    await newResident.getByRole('button', { name: 'Guardar inquilino' }).click()
    await expect(newResident.getByRole('textbox', { name: 'Nombres y apellidos' })).toBeFocused()
    await newResident
      .getByRole('textbox', { name: 'Nombres y apellidos' })
      .fill('Persona para alquiler')
    await newResident.getByRole('button', { name: 'Guardar inquilino' }).click()
    await page.getByRole('button', { name: /Persona para alquiler/ }).click()
    await page.getByRole('button', { name: 'Continuar', exact: true }).click()
    await page.getByRole('textbox', { name: 'Inicio', exact: true }).fill('2026-06-01')
    await page.getByRole('textbox', { name: 'Fin', exact: true }).fill('2027-12-31')
    await page.getByRole('button', { name: 'Continuar', exact: true }).click()
    const overlap = page.getByRole('dialog', { name: 'Revisa las fechas' })
    await expect(overlap).toContainText('Ejemplo de fechas cruzadas.')
    await overlap.getByRole('textbox', { name: 'Nuevo inicio' }).fill('2027-02-01')
    await overlap.getByRole('button', { name: 'Corregir fecha' }).click()
    await expect(page.getByRole('textbox', { name: 'Inicio', exact: true })).toHaveValue(
      '2027-02-01',
    )
    await expect(page.getByRole('textbox', { name: 'Fin', exact: true })).toHaveValue('2027-12-31')
    await page.getByRole('button', { name: 'Continuar', exact: true }).click()
    const contractFile = page.locator('.p-detail input[type="file"]')
    await contractFile.setInputFiles({
      name: 'contrato-ejemplo.pdf',
      mimeType: 'application/pdf',
      buffer: Buffer.from('demo'),
    })
    await page.getByRole('button', { name: 'Quitar contrato-ejemplo.pdf' }).click()
    await expect(page.getByRole('button', { name: 'Quitar contrato-ejemplo.pdf' })).toHaveCount(0)
    await contractFile.setInputFiles({
      name: 'contrato-ejemplo.pdf',
      mimeType: 'application/pdf',
      buffer: Buffer.from('demo'),
    })
    await page.getByRole('button', { name: 'Revisar alquiler' }).click()
    await expect(page.getByRole('dialog', { name: 'Revisar alquiler' })).toContainText(
      'No se realizará una reserva real.',
    )
    await expect(page.getByRole('dialog', { name: 'Revisar alquiler' })).toContainText('1 feb 2027')
    await page.getByRole('button', { name: 'Confirmar demostración' }).click()
    await expect(page.getByRole('status')).toContainText('Demostración completada')
    await page.getByRole('button', { name: 'Ver alquileres', exact: true }).click()
    await page.getByRole('button', { name: /Inquilino de ejemplo/ }).click()
    await expect(page.locator('.p-portal:visible [data-view]')).toHaveAttribute('data-view', 'A502')
    await page.getByRole('button', { name: 'Contrato', exact: true }).click()
    await expect(
      page.getByText('Vista de demostración. No hay ningún archivo adjunto.'),
    ).toBeVisible()
    await page.getByRole('button', { name: 'Adjuntar adenda' }).click()
    const addendum = page.getByRole('dialog', { name: 'Adjuntar adenda' })
    await expect(addendum.getByRole('button', { name: 'Continuar demostración' })).toBeDisabled()
    await addendum.locator('input[type="file"]').setInputFiles({
      name: 'ejemplo.pdf',
      mimeType: 'application/pdf',
      buffer: Buffer.from('demo'),
    })
    await addendum.getByRole('textbox', { name: 'Vigente desde' }).fill('2028-01-01')
    await addendum.getByRole('button', { name: 'Continuar demostración' }).click()
    await expect(addendum).toHaveCount(0)
    await page.getByRole('button', { name: 'Adjuntar adenda' }).click()
    await expect(addendum.getByRole('button', { name: 'Continuar demostración' })).toBeDisabled()
    await expect(addendum.getByRole('button', { name: 'Quitar ejemplo.pdf' })).toHaveCount(0)
    await addendum.getByRole('button', { name: 'Cancelar' }).click()
    await page.getByRole('button', { name: 'Volver al alquiler' }).click()
    await page.getByRole('button', { name: 'Editar condiciones' }).click()
    await page.getByRole('textbox', { name: 'Renta mensual' }).fill('inválido')
    await expect(page.getByRole('button', { name: 'Continuar demostración' })).toBeDisabled()
    await page.getByRole('textbox', { name: 'Renta mensual' }).fill('1200')
    await page.getByRole('textbox', { name: 'Aplicar desde' }).fill('2028-01-01')
    await page.getByRole('button', { name: 'Continuar demostración' }).click()
    await expect(page.locator('.p-portal:visible [data-view]')).toHaveAttribute('data-view', 'A502')
    await page.getByRole('button', { name: 'Renovar alquiler' }).click()
    await page.getByRole('textbox', { name: 'Nuevo inicio' }).fill('2028-01-01')
    await page.getByRole('textbox', { name: 'Nueva fecha de fin' }).fill('2028-12-31')
    await page.locator('.p-detail input[type="file"]').setInputFiles({
      name: 'renovacion.pdf',
      mimeType: 'application/pdf',
      buffer: Buffer.from('demo'),
    })
    await expect(page.getByRole('button', { name: 'Quitar renovacion.pdf' })).toBeVisible()
    await page.getByRole('button', { name: 'Confirmar demostración' }).click()
    await expect(page.getByRole('status')).toContainText('No se renovó ningún contrato')
    await page.getByRole('button', { name: 'Ver alquileres', exact: true }).click()
    await page.getByRole('button', { name: /Inquilino de ejemplo/ }).click()
    await page.getByRole('button', { name: 'Finalizar estancia' }).click()
    await page.getByRole('textbox', { name: 'Fecha de entrega' }).fill('2028-12-31')
    await page.getByRole('checkbox', { name: 'Llaves recibidas' }).check()
    await page.getByRole('checkbox', { name: 'Servicios revisados' }).check()
    await page.getByRole('checkbox', { name: 'Inspección realizada' }).check()
    await page.getByRole('button', { name: 'Liquidar garantía' }).click()
    await page.getByRole('textbox', { name: 'Descuento acordado' }).fill('999999')
    await expect(
      page.getByText('Ingresa un importe válido que no supere la garantía.'),
    ).toBeVisible()
    await page.getByRole('textbox', { name: 'Descuento acordado' }).fill('0')
    await page.locator('.p-detail input[type="file"]').setInputFiles({
      name: 'devolucion.pdf',
      mimeType: 'application/pdf',
      buffer: Buffer.from('demo'),
    })
    await expect(page.getByRole('button', { name: 'Quitar devolucion.pdf' })).toBeVisible()
    await page.getByRole('checkbox', { name: 'He revisado la devolución de ejemplo' }).check()
    await page.getByRole('button', { name: 'Revisar cierre' }).click()
    await expect(page.getByRole('dialog', { name: 'Confirmar cierre' })).toContainText(
      'no cierra sesiones ni revoca accesos',
    )
    await page.getByRole('button', { name: 'Finalizar demostración' }).click()
    await expect(page.getByRole('status')).toContainText(
      'No se modificaron la estancia ni sus accesos.',
    )
    await page.getByRole('button', { name: 'Ver historial de ocupación' }).click()
    await expect(page.locator('.p-portal:visible [data-view]')).toHaveAttribute('data-view', 'A412')
    await page.goBack()
    await expect(page.locator('.p-portal:visible [data-view]')).toHaveAttribute('data-view', 'A518')
    await page.getByRole('button', { name: 'Asignar un nuevo inquilino' }).click()
    await page
      .getByRole('combobox', { name: 'Inquilino' })
      .selectOption({ label: 'Persona de ejemplo' })
    await page.getByRole('textbox', { name: 'Inicio del periodo' }).fill('2029-01-01')
    await page.getByRole('textbox', { name: 'Fin del periodo' }).fill('2029-12-31')
    await page.locator('.p-detail input[type="file"]').setInputFiles({
      name: 'nueva-estancia.pdf',
      mimeType: 'application/pdf',
      buffer: Buffer.from('demo'),
    })
    await expect(page.getByRole('button', { name: 'Quitar nueva-estancia.pdf' })).toBeVisible()
    await page.getByRole('button', { name: 'Revisar acceso' }).click()
    await expect(page.getByRole('dialog', { name: 'Revisar nueva estancia' })).toContainText(
      'No se enviará una invitación ni se generará una clave.',
    )
    await page.getByRole('dialog').getByRole('button', { name: 'Confirmar demostración' }).click()
    await expect(page.getByRole('status')).toContainText(
      'No se creó una estancia ni se modificaron accesos.',
    )
    await page.getByRole('button', { name: 'Consultar cuenta de ejemplo' }).click()
    await expect(page.locator('.p-portal:visible [data-view]')).toHaveAttribute('data-view', 'A618')
    await page.getByRole('button', { name: 'Ver historial de ejemplo' }).click()
    await expect(page.locator('.p-portal:visible [data-view]')).toHaveAttribute('data-view', 'A412')
    await page.goBack()
    await expect(page.locator('.p-portal:visible [data-view]')).toHaveAttribute('data-view', 'A618')
    await page.goBack()
    await expect(page.getByText('Persona de ejemplo', { exact: true })).toBeVisible()
    await page.getByRole('button', { name: /Ver historial de ejemplo/ }).click()
    await expect(page.locator('.p-portal:visible [data-view]')).toHaveAttribute('data-view', 'A412')
    await page.goBack()
    await expect(page.getByText('Persona de ejemplo', { exact: true })).toBeVisible()
    await page.getByRole('button', { name: 'Volver a alquileres' }).click()
    await page.getByRole('button', { name: 'Por vencer', exact: true }).last().click()
    await expect(page.locator('.p-portal:visible [data-view]')).toHaveAttribute('data-view', 'A512')
    await page.locator('.p-detail').getByRole('button', { name: 'Vigentes', exact: true }).click()
    await page.getByRole('button', { name: 'Ver directorio' }).click()
    await expect(page.locator('.p-portal:visible [data-view]')).toHaveAttribute('data-view', 'A601')
    await page
      .locator('.p-detail')
      .getByRole('button', { name: /Inquilino de ejemplo/ })
      .click()
    await page.getByRole('button', { name: 'Alquiler', exact: true }).click()
    await expect(page.locator('.p-portal:visible [data-view]')).toHaveAttribute('data-view', 'A502')
    await page.getByRole('button', { name: 'Contrato', exact: true }).click()
    await expect(
      page.getByText('Vista de demostración. No hay ningún archivo adjunto.'),
    ).toBeVisible()
    await page.goBack()
    await page.goBack()
    await page.goBack()
    await expect(page.locator('.p-portal:visible [data-view]')).toHaveAttribute('data-view', 'A601')
    await page.getByRole('searchbox', { name: 'Buscar', exact: true }).fill('sin coincidencia')
    await expect(page.getByText('No se encontraron personas.')).toBeVisible()
    await page.getByRole('searchbox', { name: 'Buscar', exact: true }).fill('')
    await expect(page.getByText('Inquilino de ejemplo')).toBeVisible()
    await page.getByRole('searchbox', { name: 'Buscar', exact: true }).fill('Inquilino')
    await page.getByRole('button', { name: /Inquilino de ejemplo/ }).click()
    await page.goBack()
    await expect(page.getByRole('searchbox', { name: 'Buscar', exact: true })).toHaveValue(
      'Inquilino',
    )
    await page.getByRole('searchbox', { name: 'Buscar', exact: true }).fill('')
    await page.getByRole('button', { name: 'Registrar inquilino', exact: true }).last().click()
    await page.getByRole('button', { name: 'Guardar inquilino' }).click()
    await expect(page.getByRole('textbox', { name: 'Nombres y apellidos' })).toBeFocused()
    await page
      .getByRole('textbox', { name: 'Nombres y apellidos' })
      .fill('Persona nueva de ejemplo')
    await page.getByRole('textbox', { name: 'Correo' }).fill('persona@example.test')
    await page.getByRole('button', { name: 'Guardar inquilino' }).click()
    await expect(page.locator('.p-portal:visible [data-view]')).toHaveAttribute('data-view', 'A604')
    await page.getByRole('button', { name: 'Asignar alquiler' }).click()
    await expect(page.locator('.p-portal:visible [data-view]')).toHaveAttribute('data-view', 'A503')
    await page.goBack()
    await expect(page.locator('.p-portal:visible [data-view]')).toHaveAttribute('data-view', 'A604')
    await page.getByRole('button', { name: /Persona nueva de ejemplo/ }).click()
    await page.getByRole('button', { name: 'Editar datos' }).click()
    await page.getByRole('textbox', { name: 'Nombres y apellidos' }).fill('Persona editada')
    await page.getByRole('button', { name: 'Guardar cambios' }).click()
    await expect(page.getByText('Persona editada', { exact: true })).toBeVisible()
    if (width === 1400) {
      await page.locator('.p-side').getByRole('button', { name: 'Ajustes', exact: true }).click()
      await page.getByRole('button', { name: 'Cerrar sesión', exact: true }).click()
      await page
        .getByRole('dialog')
        .getByRole('button', { name: 'Cerrar sesión', exact: true })
        .click()
      await page.getByRole('button', { name: 'Ingresar', exact: true }).click()
      await page.getByRole('button', { name: 'Usar código de prueba · 123456' }).click()
      await page.getByRole('button', { name: 'Verificar e ingresar' }).click()
      await page.locator('.p-side').getByRole('button', { name: 'Inquilinos', exact: true }).click()
      await page
        .locator('.p-detail')
        .getByRole('button', { name: 'Sin asignar', exact: true })
        .click()
      await expect(page.getByText('Persona editada', { exact: true })).toHaveCount(0)
    }
  })
}
