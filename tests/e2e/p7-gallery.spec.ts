import { expect, test } from '@playwright/test'

for (const width of [390, 1440]) {
  test(`galería, ampliación y retorno con teclado a ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 })
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.goto('/espacios/casa-grau')
    await page.getByRole('button', { name: 'Fotos', exact: true }).click()
    await page.getByRole('link', { name: 'Ver galería completa' }).click()
    await page.getByRole('button', { name: 'Dormitorios', exact: true }).click()
    await expect(page.getByText('1 foto disponible en dormitorios.')).toBeVisible()
    await page.getByRole('button', { name: 'Ver todas las fotos' }).click()
    await expect(page.getByRole('button', { name: 'Todas', exact: true })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
    await expect(page.getByRole('button', { name: 'Todas', exact: true })).toBeFocused()
    await page.getByRole('button', { name: 'Dormitorios', exact: true }).click()
    const photo = page.getByRole('button', { name: 'Abrir Dormitorio de Casa Grau' })
    await photo.focus()
    await page.keyboard.press('Enter')
    const dialog = page.getByRole('dialog', { name: /Dormitorio de Casa Grau/ })
    await expect(dialog.getByRole('img', { name: 'Dormitorio de Casa Grau' })).toBeVisible()
    const imageBounds = await dialog
      .getByRole('img', { name: 'Dormitorio de Casa Grau' })
      .boundingBox()
    expect(imageBounds?.height).toBeGreaterThan(100)
    const thumbnails = page.getByRole('group', { name: 'Elegir otra foto' })
    await thumbnails.getByRole('button', { name: 'Ver Sala de Casa Grau' }).focus()
    await page.keyboard.press('Enter')
    const livingRoom = page.getByRole('dialog', { name: /Sala de Casa Grau/ })
    await expect(livingRoom).toBeVisible()
    await livingRoom.getByRole('button', { name: 'Foto siguiente' }).click()
    const kitchen = page.getByRole('dialog', { name: /Cocina de Casa Grau/ })
    await expect(kitchen).toBeVisible()
    await kitchen.getByRole('button', { name: 'Foto siguiente' }).click()
    await expect(dialog).toBeVisible()
    await dialog.getByRole('button', { name: 'Ampliar foto' }).click()
    await expect(dialog.getByRole('button', { name: 'Reducir foto' })).toBeVisible()
    const zoomed = dialog.getByRole('region', { name: 'Foto ampliada desplazable' })
    await zoomed.focus()
    await page.keyboard.press('ArrowRight')
    await expect(zoomed).toBeFocused()
    await dialog.getByRole('button', { name: 'Foto siguiente' }).click()
    const balcony = page.getByRole('dialog', { name: /Balcón de Casa Grau/ })
    await expect(balcony).toBeVisible()
    await balcony.getByRole('button', { name: 'Foto siguiente' }).click()
    let missingDialog = page.getByRole('dialog', { name: 'Segundo dormitorio' })
    await expect(missingDialog.getByText(/No hay una fotografía autorizada/)).toBeFocused()
    await missingDialog.getByRole('button', { name: 'Foto anterior' }).click()
    await expect(balcony.getByRole('region', { name: 'Fotografía seleccionada' })).toBeFocused()
    await balcony.getByRole('button', { name: 'Foto siguiente' }).click()
    for (const name of ['Baño', 'Vista al mar', 'Fachada']) {
      await missingDialog.getByRole('button', { name: 'Foto siguiente' }).click()
      missingDialog = page.getByRole('dialog', { name })
      await expect(missingDialog.getByText(/No hay una fotografía autorizada/)).toBeFocused()
    }
    await expect(missingDialog.getByRole('button', { name: 'Foto siguiente' })).toBeDisabled()
    await missingDialog.getByRole('button', { name: 'Volver a la galería' }).click()
    await expect(page.getByRole('dialog')).toHaveCount(0)
    await expect(photo).toBeFocused()
    await page.getByRole('button', { name: 'Segundo dormitorio · Foto no disponible' }).click()
    await expect(page.getByRole('dialog', { name: 'Segundo dormitorio' })).toContainText(
      'No hay una fotografía autorizada',
    )
    await page.keyboard.press('Escape')
    await page.getByRole('button', { name: 'Todas', exact: true }).click()
    for (const missing of ['Baño', 'Vista al mar', 'Fachada']) {
      await page.getByRole('button', { name: `${missing} · Foto no disponible` }).click()
      await expect(page.getByRole('dialog', { name: missing })).toContainText(
        'No hay una fotografía autorizada',
      )
      await page.getByRole('button', { name: 'Volver a la galería' }).click()
      await expect(page.getByRole('dialog')).toHaveCount(0)
    }
    await page.getByRole('button', { name: 'Abrir Balcón de Casa Grau' }).click()
    await page.getByRole('dialog').getByRole('button', { name: 'Ampliar foto' }).click()
    await expect(
      page.getByRole('dialog').getByRole('button', { name: 'Reducir foto' }),
    ).toBeVisible()
    await page.keyboard.press('Escape')
    await page.goto('/espacios/minidepa')
    await page.getByRole('button', { name: 'Fotos', exact: true }).click()
    await page.getByRole('link', { name: 'Ver galería completa' }).click()
    await expect(page.getByText('No hay fotografías de ejemplo para este espacio.')).toBeVisible()
    await page.getByRole('button', { name: 'Ver Cocina del minidepa' }).click()
    await expect(page.getByRole('dialog', { name: 'Cocina del minidepa' })).toContainText(
      'No hay una fotografía autorizada',
    )
    await page.goto('/espacios/habitacion')
    await page.getByRole('button', { name: 'Fotos', exact: true }).click()
    await page.getByRole('link', { name: 'Ver galería completa' }).click()
    await expect(page.getByText('No hay fotografías de ejemplo para este espacio.')).toBeVisible()
    await page.getByRole('button', { name: 'Ver Escritorio de la habitación' }).click()
    await expect(page.getByRole('dialog', { name: 'Escritorio de la habitación' })).toContainText(
      'No hay una fotografía autorizada',
    )
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
    ).toBeTruthy()
  })
}
