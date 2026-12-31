import AxeBuilder from '@axe-core/playwright'
import { expect, test } from '@playwright/test'

for (const theme of ['dark', 'light']) {
  for (const width of [390, 1440]) {
    test(`privacidad y preferencias accesibles en tema ${theme} a ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 })
      await page.emulateMedia({ reducedMotion: 'reduce' })
      await page.goto('/preferencias')
      await page.getByLabel('Tema', { exact: true }).selectOption(theme)
      await page.getByRole('button', { name: 'Aplicar cambios' }).click()
      await expect(page.locator('.listing-page')).toHaveAttribute('data-theme', theme)
      await page.addStyleTag({ content: 'html { font-size: 200% !important; }' })
      const audit = async () => {
        const result = await new AxeBuilder({ page })
          .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
          .analyze()
        expect(result.violations).toEqual([])
      }
      await audit()
      const trigger = page.getByRole('button', { name: 'Borrar historial' })
      await trigger.focus()
      await page.keyboard.press('Enter')
      const history = page.getByRole('dialog', { name: 'Borrar historial' })
      await expect(history).toContainText('no hay historial que borrar')
      await expect(history.getByRole('link', { name: 'Ver búsqueda sin historial' })).toBeVisible()
      await audit()
      await page.keyboard.press('Escape')
      await expect(trigger).toBeFocused()
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
      ).toBeTruthy()
    })
  }
}

for (const theme of ['dark', 'light']) {
  for (const width of [390, 1440]) {
    test(`reporte ilustrativo accesible en tema ${theme} a ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 })
      await page.emulateMedia({ reducedMotion: 'reduce' })
      await page.goto('/preferencias')
      await page.getByLabel('Tema', { exact: true }).selectOption(theme)
      await page.getByRole('button', { name: 'Aplicar cambios' }).click()
      await page.goto('/espacios/casa-grau/reportar')
      await expect(page.locator('.listing-page')).toHaveAttribute('data-theme', theme)
      await page.addStyleTag({ content: 'html { font-size: 200% !important; }' })
      await page.getByRole('button', { name: 'Revisar reporte' }).focus()
      await page.keyboard.press('Enter')
      await expect(page.locator('main').getByRole('alert')).toContainText('Selecciona un motivo')
      await expect(page.getByLabel('Motivo del reporte')).toHaveAttribute('aria-invalid', 'true')
      const audit = async () => {
        const result = await new AxeBuilder({ page })
          .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
          .analyze()
        expect(result.violations).toEqual([])
      }
      await audit()
      await page.getByLabel('Motivo del reporte').selectOption({ label: 'Información incorrecta' })
      await page.getByLabel('Comentario opcional').fill('Ejemplo sin envío')
      await page.getByRole('button', { name: 'Revisar reporte' }).click()
      await expect(page.getByRole('heading', { name: 'Antes de enviar' })).toBeFocused()
      await expect(page.getByText('Comentario: Ejemplo sin envío')).toBeVisible()
      await audit()
      await page.getByRole('button', { name: 'Editar motivo' }).click()
      await expect(page.getByRole('heading', { name: 'Reportar anuncio' })).toBeFocused()
      await expect(page.getByLabel('Comentario opcional')).toHaveValue('Ejemplo sin envío')
      await page.getByRole('button', { name: 'Revisar reporte' }).click()
      await page.getByRole('button', { name: 'Simular envío' }).click()
      await expect(page.getByRole('heading', { name: 'Reporte simulado' })).toBeFocused()
      await expect(page.getByRole('status')).toContainText('sin enviar datos')
      await audit()
      expect(await page.evaluate(() => JSON.stringify(localStorage))).not.toContain(
        'Ejemplo sin envío',
      )
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
      ).toBeTruthy()
    })
  }
}

for (const theme of ['dark', 'light']) {
  for (const width of [390, 1440]) {
    test(`preferencias visuales aplicadas en tema ${theme} a ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 })
      await page.emulateMedia({ reducedMotion: 'reduce' })
      await page.goto('/preferencias')
      await page.addStyleTag({ content: 'html { font-size: 200% !important; }' })
      await page.getByLabel('Tema', { exact: true }).selectOption(theme)
      for (const name of [
        'Aumentar contraste',
        'Mostrar descripciones de fotos',
        'Usar controles grandes',
      ]) {
        await page.getByRole('switch', { name }).click()
      }
      await page.getByRole('button', { name: 'Vista previa' }).click()
      const preview = page.getByRole('dialog', { name: 'Vista previa' })
      await expect(preview.locator('.visitor-preview')).toHaveClass(/bh-high-contrast/)
      await expect(preview.getByText(/Un sofá, una mesa y un sillón/)).toBeVisible()
      const previewAudit = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
        .analyze()
      expect(previewAudit.violations).toEqual([])
      expect(
        await page.evaluate(() => localStorage.getItem('bh.visitor.reading-preferences')),
      ).toBeNull()
      await preview.getByRole('button', { name: 'Usar estos ajustes' }).click()
      await expect(page.getByRole('status')).toContainText('Preferencias aplicadas')
      await page.goto('/espacios/casa-grau')
      const root = page.locator('.listing-page')
      await expect(root).toHaveAttribute('data-theme', theme)
      await expect(root).toHaveClass(/bh-high-contrast/)
      await expect(root).toHaveClass(/bh-large-controls/)
      await expect
        .poll(() =>
          root.evaluate((element) => getComputedStyle(element).getPropertyValue('--ink').trim()),
        )
        .toBe(theme === 'light' ? '#000' : '#fff')
      await expect(page.getByText(/Un sofá, una mesa y un sillón/)).toBeVisible()
      const detailButton = page.getByRole('button', { name: 'Más detalles' })
      expect((await detailButton.boundingBox())?.height).toBeGreaterThanOrEqual(56)
      await page.goto('/espacios/casa-grau/recorrido')
      await expect(page.locator('.listing-page')).toHaveClass(/bh-photo-descriptions/)
      await page.getByRole('button', { name: 'Abrir Sala de Casa Grau' }).click()
      const photo = page.getByRole('dialog', { name: /Sala de Casa Grau/ })
      await expect(photo).toHaveClass(/bh-high-contrast/)
      await expect(photo.getByText(/Un sofá, una mesa y un sillón/)).toBeVisible()
      const audit = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
        .analyze()
      expect(audit.violations).toEqual([])
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
      ).toBeTruthy()
    })
  }
}

for (const theme of ['dark', 'light']) {
  for (const width of [390, 1440]) {
    test(`compartir ilustrativo accesible en tema ${theme} a ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 })
      await page.emulateMedia({ reducedMotion: 'reduce' })
      await page.goto('/preferencias')
      await page.getByLabel('Tema', { exact: true }).selectOption(theme)
      await page.getByRole('button', { name: 'Aplicar cambios' }).click()
      await page.goto('/espacios/casa-grau')
      await expect(page.locator('.listing-page')).toHaveAttribute('data-theme', theme)
      await page.addStyleTag({ content: 'html { font-size: 200% !important; }' })
      const trigger = page.getByRole('button', { name: 'Compartir', exact: true })
      await trigger.focus()
      await page.keyboard.press('Enter')
      const share = page.getByRole('dialog', { name: 'Compartir anuncio' })
      const audit = async () => {
        const result = await new AxeBuilder({ page })
          .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
          .analyze()
        expect(result.violations).toEqual([])
      }
      await audit()
      await share.getByRole('button', { name: 'Ver código QR ilustrativo' }).click()
      const qr = page.getByRole('dialog', { name: 'Código de ejemplo' })
      await expect(qr).toContainText('no se puede escanear')
      await audit()
      await qr.getByRole('button', { name: 'Volver a compartir' }).click()
      await share.getByRole('button', { name: 'Simular copia de enlace' }).click()
      const copied = page.getByRole('dialog', { name: 'Copia simulada' })
      await expect(copied.getByRole('status')).toContainText('no se modificó el portapapeles')
      await audit()
      await copied.getByRole('button', { name: 'Volver a compartir' }).click()
      await share.getByRole('button', { name: 'Ver mensaje de ejemplo' }).click()
      const message = page.getByRole('dialog', { name: 'Mensaje de ejemplo' })
      await expect(message).toContainText('No se ha abierto ninguna aplicación')
      await audit()
      await page.keyboard.press('Escape')
      await expect(trigger).toBeFocused()
    })
  }
}

for (const theme of ['dark', 'light']) {
  for (const width of [390, 1440]) {
    test(`guardados y comparación accesibles en tema ${theme} a ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 })
      await page.emulateMedia({ reducedMotion: 'reduce' })
      await page.goto('/preferencias')
      await page.getByLabel('Tema', { exact: true }).selectOption(theme)
      await page.getByRole('button', { name: 'Aplicar cambios' }).click()
      const audit = async () => {
        const result = await new AxeBuilder({ page })
          .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
          .analyze()
        expect(result.violations).toEqual([])
      }
      await page.goto('/guardados')
      await expect(page.locator('.listing-page')).toHaveAttribute('data-theme', theme)
      await page.addStyleTag({ content: 'html { font-size: 200% !important; }' })
      await expect(page.getByText('Aún no tienes espacios guardados.')).toBeVisible()
      await audit()
      await page.getByRole('link', { name: 'Ver catálogo' }).click()
      await expect(page.locator('.listing-page')).toHaveAttribute('data-theme', theme)
      await page.addStyleTag({ content: 'html { font-size: 200% !important; }' })
      await page.getByRole('button', { name: 'Guardar Casa Grau' }).click()
      await page.getByRole('button', { name: 'Guardar Minidepa de ejemplo' }).click()
      await page.getByRole('link', { name: /Guardados/ }).click()
      await expect(page.getByRole('heading', { name: 'Guardados' })).toBeVisible()
      await expect(page.locator('.listing-page')).toHaveAttribute('data-theme', theme)
      await page.addStyleTag({ content: 'html { font-size: 200% !important; }' })
      await audit()
      const remove = page.getByRole('button', { name: 'Quitar Casa Grau de guardados' })
      await remove.focus()
      await page.keyboard.press('Enter')
      await expect(page.getByRole('dialog', { name: 'Quitar de guardados' })).toBeVisible()
      await audit()
      await page.keyboard.press('Escape')
      await expect(remove).toBeFocused()
      await remove.click()
      await page
        .getByRole('dialog', { name: 'Quitar de guardados' })
        .getByRole('button', { name: 'Quitar', exact: true })
        .click()
      const undo = page.getByRole('button', { name: 'Deshacer' })
      await expect(undo).toBeFocused()
      await expect(page.getByRole('status')).toContainText('Se quitó Casa Grau')
      await audit()
      await undo.click()
      await expect(page.getByRole('heading', { name: 'Guardados' })).toBeFocused()
      await page.getByRole('button', { name: 'Comparar espacios' }).click()
      await page.getByLabel(/Casa Grau ·/).check()
      await page.getByLabel(/Minidepa de ejemplo ·/).check()
      await audit()
      await page.getByRole('button', { name: 'Comparar selección' }).click()
      await expect(
        page.getByRole('table', { name: 'Comparación de dos espacios de ejemplo' }),
      ).toBeVisible()
      const tableRegion = page.getByRole('region', { name: 'Tabla de comparación desplazable' })
      await tableRegion.focus()
      await expect(tableRegion).toBeFocused()
      if (width === 390) {
        await page.keyboard.press('ArrowRight')
        await expect
          .poll(() => tableRegion.evaluate((element) => element.scrollLeft))
          .toBeGreaterThan(0)
      }
      await audit()
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
      ).toBeTruthy()
    })
  }
}

for (const theme of ['dark', 'light']) {
  for (const width of [390, 1440]) {
    test(`confirmación de guardado accesible en tema ${theme} a ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 })
      await page.emulateMedia({ reducedMotion: 'reduce' })
      await page.goto('/preferencias')
      await page.getByLabel('Tema', { exact: true }).selectOption(theme)
      await page.getByRole('button', { name: 'Aplicar cambios' }).click()
      await page.goto('/espacios/casa-grau')
      await expect(page.locator('.listing-page')).toHaveAttribute('data-theme', theme)
      await page.addStyleTag({ content: 'html { font-size: 200% !important; }' })
      const save = page.getByRole('button', { name: 'Guardar', exact: true })
      await save.focus()
      await page.keyboard.press('Enter')
      const confirmation = page.getByRole('dialog', { name: 'Anuncio guardado' })
      await expect(confirmation.getByRole('heading', { name: 'Anuncio guardado' })).toBeFocused()
      await expect(confirmation.getByRole('status')).toContainText('se guardó en este dispositivo')
      await expect(confirmation.getByRole('link', { name: 'Ver guardados' })).toHaveAttribute(
        'href',
        '/guardados',
      )
      const audit = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
        .analyze()
      expect(audit.violations).toEqual([])
      await page.keyboard.press('Escape')
      await expect(page.getByRole('button', { name: 'Quitar de guardados' })).toBeFocused()
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
      ).toBeTruthy()
    })
  }
}

for (const theme of ['dark', 'light']) {
  for (const width of [390, 1440]) {
    test(`paneles de ficha accesibles en tema ${theme} a ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 })
      await page.emulateMedia({ reducedMotion: 'reduce' })
      await page.goto('/preferencias')
      await page.getByLabel('Tema', { exact: true }).selectOption(theme)
      await page.getByRole('button', { name: 'Aplicar cambios' }).click()
      await page.goto('/espacios/casa-grau')
      await expect(page.locator('.listing-page')).toHaveAttribute('data-theme', theme)
      await page.addStyleTag({ content: 'html { font-size: 200% !important; }' })
      const audit = async () => {
        const result = await new AxeBuilder({ page })
          .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
          .analyze()
        expect(result.violations).toEqual([])
      }
      const openDetails = async () => {
        await page.getByRole('button', { name: 'Más detalles' }).click()
        await expect(page.getByRole('dialog', { name: 'Más detalles' })).toBeVisible()
      }
      await openDetails()
      await page.getByRole('button', { name: 'Acceso al edificio' }).click()
      const access = page.getByRole('dialog', { name: 'Acceso al edificio' })
      await expect(access.getByRole('link', { name: /Preguntar por el acceso/ })).toHaveAttribute(
        'href',
        '/contacto',
      )
      await expect(access.getByRole('term').filter({ hasText: 'Rampa de ingreso' })).toBeVisible()
      await audit()
      await page.keyboard.press('Escape')
      await openDetails()
      await page.getByRole('button', { name: 'Disponibilidad' }).click()
      const availability = page.getByRole('dialog', { name: 'Disponibilidad' })
      await expect(availability.getByRole('link', { name: /Elegir horario/ })).toHaveAttribute(
        'href',
        '/espacios/casa-grau/visita',
      )
      await audit()
      await page.keyboard.press('Escape')
      await openDetails()
      await page.getByRole('button', { name: 'Precio y gastos' }).click()
      await page.getByRole('button', { name: 'Ver condiciones' }).click()
      const terms = page.getByRole('dialog', { name: 'Condiciones del alquiler' })
      await expect(
        terms.getByRole('link', { name: 'Consultar por mascotas · ejemplo' }),
      ).toHaveAttribute('href', '/contacto')
      await expect(terms.getByRole('heading', { name: 'Condiciones del alquiler' })).toBeFocused()
      await terms.getByRole('button', { name: 'Requisitos' }).click()
      const requirements = page.getByRole('dialog', { name: 'Para alquilar' })
      await expect(requirements).toBeVisible()
      await expect(
        requirements.getByRole('link', { name: /Consultar requisitos/ }),
      ).toHaveAttribute('href', '/contacto')
      await audit()
      await page.keyboard.press('Escape')
      await openDetails()
      await page.getByRole('button', { name: 'Opciones del anuncio' }).click()
      const options = page.getByRole('dialog', { name: 'Opciones del anuncio' })
      await expect(options.getByRole('link', { name: /Crear alerta/ })).toHaveAttribute(
        'href',
        '/alertas',
      )
      await expect(options.getByRole('link', { name: 'Comparar espacios guardados' })).toBeVisible()
      await audit()
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
      ).toBeTruthy()
    })
  }
}

for (const theme of ['dark', 'light']) {
  for (const width of [390, 1440]) {
    test(`fichas de ejemplo accesibles en tema ${theme} a ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 })
      await page.emulateMedia({ reducedMotion: 'reduce' })
      await page.goto('/preferencias')
      await page.getByLabel('Tema', { exact: true }).selectOption(theme)
      await page.getByRole('button', { name: 'Aplicar cambios' }).click()
      for (const [slug, name] of [
        ['casa-grau', 'Casa Grau'],
        ['minidepa', 'Minidepa de ejemplo'],
        ['habitacion', 'Habitación de ejemplo'],
      ]) {
        await page.goto(`/espacios/${slug}`)
        await expect(page.locator('.listing-page')).toHaveAttribute('data-theme', theme)
        await page.addStyleTag({ content: 'html { font-size: 200% !important; }' })
        await expect(page.getByRole('heading', { name, exact: true, level: 1 })).toBeVisible()
        if (slug !== 'casa-grau') {
          await expect(page.getByText('Sin fotos de ejemplo para este espacio.')).toBeVisible()
        }
        const details = page.getByRole('button', { name: 'Más detalles' })
        await details.focus()
        await page.keyboard.press('Enter')
        await expect(page.getByRole('dialog', { name: 'Más detalles' })).toBeVisible()
        await page.keyboard.press('Escape')
        await expect(details).toBeFocused()
        const audit = await new AxeBuilder({ page })
          .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
          .analyze()
        expect(audit.violations).toEqual([])
        expect(
          await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
        ).toBeTruthy()
      }
    })
  }
}

for (const theme of ['dark', 'light']) {
  test(`preferencia de movimiento alcanza los diálogos en tema ${theme}`, async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 900 })
    await page.emulateMedia({ reducedMotion: 'no-preference' })
    await page.goto('/preferencias')
    await page.getByLabel('Tema', { exact: true }).selectOption(theme)
    await page.getByRole('switch', { name: 'Reducir movimiento' }).click()
    await page.getByRole('button', { name: 'Aplicar cambios' }).click()
    await page.goto('/catalogo')
    await expect(page.locator('.listing-page')).toHaveClass(/bh-reduced-motion/)
    const trigger = page.getByRole('button', { name: 'Buscar en Lima' })
    await trigger.click()
    const dialog = page.getByRole('dialog', { name: 'Buscar en Lima' })
    await expect(dialog).toBeVisible()
    for (const layer of [dialog, page.locator('.bh-veil')]) {
      const seconds = await layer.evaluate((element) =>
        Number.parseFloat(getComputedStyle(element).animationDuration),
      )
      expect(seconds).toBeLessThanOrEqual(0.0001)
    }
    await page.keyboard.press('Escape')
    await expect(trigger).toBeFocused()
  })
}

for (const theme of ['dark', 'light']) {
  for (const width of [390, 1440]) {
    test(`tipos de espacio accesibles en ${theme} a ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 })
      await page.emulateMedia({ reducedMotion: 'reduce' })
      await page.goto('/preferencias')
      await page.getByLabel('Tema', { exact: true }).selectOption(theme)
      await page.getByRole('button', { name: 'Aplicar cambios' }).click()
      await page.goto('/catalogo')
      await page.addStyleTag({ content: 'html { font-size: 200% !important; }' })
      const kinds = page.getByRole('group', { name: 'Tipo de espacio' })
      const query = page.getByLabel('Buscar por espacio o distrito')
      for (const [kind, result] of [
        ['Departamento', 'Casa Grau'],
        ['Minidepa', 'Minidepa de ejemplo'],
        ['Habitación', 'Habitación de ejemplo'],
      ]) {
        await kinds.getByRole('button', { name: kind, exact: true }).focus()
        await page.keyboard.press('Enter')
        await expect(page.getByRole('heading', { name: result })).toBeVisible()
        await expect(page.getByRole('region', { name: 'Filtros activos' })).toContainText(kind)
        if (kind !== 'Habitación') {
          const audit = await new AxeBuilder({ page })
            .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
            .analyze()
          expect(audit.violations).toEqual([])
        }
        expect(
          await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
        ).toBeTruthy()
        await page.getByRole('button', { name: 'Ver todos los espacios' }).focus()
        await page.keyboard.press('Enter')
        await expect(query).toBeFocused()
        await expect(page.getByRole('heading', { name: '3 espacios de ejemplo' })).toBeVisible()
      }
    })

    test(`alternativa sin resultados accesible en ${theme} a ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 })
      await page.emulateMedia({ reducedMotion: 'reduce' })
      await page.goto('/preferencias')
      await page.getByLabel('Tema', { exact: true }).selectOption(theme)
      await page.getByRole('button', { name: 'Aplicar cambios' }).click()
      await page.goto('/catalogo')
      await page.addStyleTag({ content: 'html { font-size: 200% !important; }' })
      await page.getByLabel('Buscar por espacio o distrito').fill('sin coincidencias')
      const suggestion = page.getByRole('complementary', { name: 'Otra opción de ejemplo' })
      await expect(
        suggestion.getByText('Se muestra sin aplicar los filtros actuales.'),
      ).toBeVisible()
      await expect(suggestion.getByRole('link', { name: /Explorar avisos/ })).toHaveAttribute(
        'href',
        '/alertas',
      )
      const audit = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
        .analyze()
      expect(audit.violations).toEqual([])
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
      ).toBeTruthy()
      await suggestion.getByRole('button', { name: 'Guardar Habitación de ejemplo' }).focus()
      await page.keyboard.press('Enter')
      await expect(suggestion.getByRole('button', { name: /Quitar Habitación/ })).toHaveAttribute(
        'aria-pressed',
        'true',
      )
      await page.getByRole('button', { name: 'limpia los filtros' }).focus()
      await page.keyboard.press('Enter')
      await expect(page.getByRole('heading', { name: '3 espacios de ejemplo' })).toBeVisible()
      await expect(page.getByRole('link', { name: 'Guardados (1)' })).toBeVisible()
    })

    test(`búsquedas de ejemplo accesibles en ${theme} a ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 })
      await page.emulateMedia({ reducedMotion: 'reduce' })
      await page.goto('/preferencias')
      await page.getByLabel('Tema', { exact: true }).selectOption(theme)
      await page.getByRole('button', { name: 'Aplicar cambios' }).click()
      await page.goto('/buscar')
      await page.addStyleTag({ content: 'html { font-size: 200% !important; }' })
      const search = page.getByRole('dialog', { name: 'Buscar en Lima' })
      const example = search.getByRole('button', { name: /Casa Grau.*Barranco/ })
      await expect(example).toBeVisible()
      const audit = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
        .analyze()
      expect(audit.violations).toEqual([])
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
      ).toBeTruthy()
      await example.focus()
      await page.keyboard.press('Enter')
      await expect(page.getByRole('heading', { name: '1 espacio de ejemplo' })).toBeVisible()
      await page.goto('/buscar')
      await search.getByRole('button', { name: 'Limpiar búsqueda' }).click()
      await expect(search.getByRole('status')).toContainText('No hay historial de búsquedas')
      await expect(search.getByRole('button', { name: /Casa Grau.*Barranco/ })).toHaveCount(0)
    })

    test(`corregir presupuesto accesible en ${theme} a ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 })
      await page.emulateMedia({ reducedMotion: 'reduce' })
      await page.goto('/preferencias')
      await page.getByLabel('Tema', { exact: true }).selectOption(theme)
      await page.getByRole('button', { name: 'Aplicar cambios' }).click()
      await page.goto('/catalogo')
      await page.addStyleTag({ content: 'html { font-size: 200% !important; }' })
      await page.getByRole('button', { name: 'Filtros', exact: true }).click()
      const filters = page.getByRole('dialog', { name: 'Filtros' })
      const min = filters.getByLabel('Alquiler mínimo en soles')
      const max = filters.getByLabel('Alquiler máximo en soles')
      await min.fill('1500')
      await max.fill('1300')
      await filters.getByRole('button', { name: 'Ver resultados' }).click()
      const error = page.getByRole('dialog', { name: 'Revisa el presupuesto' })
      await expect(error.getByRole('alert')).toContainText('mínimo debe ser menor o igual')
      const audit = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
        .analyze()
      expect(audit.violations).toEqual([])
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
      ).toBeTruthy()
      await error.getByRole('button', { name: 'Corregir importes' }).focus()
      await page.keyboard.press('Enter')
      await expect(error).toHaveCount(0)
      await expect(min).toBeFocused()
      await min.fill('500')
      await filters.getByRole('button', { name: 'Ver resultados' }).click()
      await expect(page.getByRole('heading', { name: '2 espacios de ejemplo' })).toBeVisible()
      await page.getByRole('button', { name: 'Filtros', exact: true }).click()
      await min.fill('1500')
      await filters.getByRole('button', { name: 'Ver resultados' }).click()
      await error.getByRole('button', { name: 'Limpiar precio' }).click()
      await expect(error).toHaveCount(0)
      await expect(min).toHaveValue('')
      await expect(max).toHaveValue('')
    })

    test(`búsqueda de distrito accesible en ${theme} a ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 })
      await page.emulateMedia({ reducedMotion: 'reduce' })
      await page.goto('/preferencias')
      await page.getByLabel('Tema', { exact: true }).selectOption(theme)
      await page.getByRole('button', { name: 'Aplicar cambios' }).click()
      await page.goto('/buscar')
      await page.addStyleTag({ content: 'html { font-size: 200% !important; }' })
      const search = page.getByRole('dialog', { name: 'Buscar en Lima' })
      await search.getByRole('button', { name: 'Elegir distrito' }).click()
      const district = page.getByRole('dialog', { name: 'Elegir distrito' })
      const query = district.getByRole('searchbox', { name: 'Buscar distrito' })
      await query.fill('Sin coincidencias')
      await expect(district.getByRole('status')).toContainText('No hay distritos de ejemplo')
      const audit = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
        .analyze()
      expect(audit.violations).toEqual([])
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
      ).toBeTruthy()
      await query.fill('San')
      const sanMiguel = district.getByRole('radio', { name: /San Miguel/ })
      await sanMiguel.focus()
      await page.keyboard.press('Space')
      await district.getByRole('button', { name: 'Aplicar distrito' }).click()
      await expect(page.getByRole('heading', { name: '2 espacios de ejemplo' })).toBeVisible()
    })

    test(`ambientes y servicios accesibles en ${theme} a ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 })
      await page.emulateMedia({ reducedMotion: 'reduce' })
      await page.goto('/preferencias')
      await page.getByLabel('Tema', { exact: true }).selectOption(theme)
      await page.getByRole('button', { name: 'Aplicar cambios' }).click()
      await page.goto('/catalogo')
      await page.addStyleTag({ content: 'html { font-size: 200% !important; }' })
      const openFilters = page.getByRole('button', { name: 'Filtros', exact: true })
      await openFilters.click()
      const filters = page.getByRole('dialog', { name: 'Filtros' })
      const openRooms = filters.getByRole('button', { name: 'Dormitorios y baños' })
      await openRooms.click()
      const rooms = page.getByRole('dialog', { name: 'Dormitorios y baños' })
      await rooms.getByRole('radio', { name: '2 o más' }).focus()
      await page.keyboard.press('Space')
      await rooms.getByRole('radio', { name: 'Privado' }).check()
      let audit = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
        .analyze()
      expect(audit.violations).toEqual([])
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
      ).toBeTruthy()
      await rooms.getByRole('button', { name: 'Restablecer ambientes' }).click()
      await expect(rooms.getByRole('radio', { name: 'Cualquiera' }).first()).toBeChecked()
      await rooms.getByRole('button', { name: 'Aplicar ambientes' }).click()
      await expect(openRooms).toBeFocused()
      await filters.getByRole('button', { name: /Servicios y acceso/ }).click()
      const services = page.getByRole('dialog', { name: 'Servicios y acceso' })
      await services.getByRole('checkbox', { name: 'Amoblado' }).focus()
      await page.keyboard.press('Space')
      audit = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
        .analyze()
      expect(audit.violations).toEqual([])
      await services.getByRole('button', { name: 'Aplicar selección' }).click()
      await expect(services).toHaveCount(0)
      await expect(filters.getByRole('button', { name: /Servicios y acceso/ })).toBeFocused()
      await page.keyboard.press('Escape')
      await expect(filters).toHaveCount(0)
      await expect(openFilters).toBeFocused()
    })

    test(`recuperar resultados filtrados en ${theme} a ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 })
      await page.emulateMedia({ reducedMotion: 'reduce' })
      await page.goto('/preferencias')
      await page.getByLabel('Tema', { exact: true }).selectOption(theme)
      await page.getByRole('button', { name: 'Aplicar cambios' }).click()
      await page.goto('/catalogo')
      await page.addStyleTag({ content: 'html { font-size: 200% !important; }' })
      const query = page.getByLabel('Buscar por espacio o distrito')
      await query.fill('Barranco')
      await expect(page.getByRole('heading', { name: '1 espacio de ejemplo' })).toBeVisible()
      await expect(page.getByRole('region', { name: 'Filtros activos' })).toContainText('Barranco')
      await expect(page.getByRole('link', { name: /Explorar avisos/ })).toHaveAttribute(
        'href',
        '/alertas',
      )
      const audit = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
        .analyze()
      expect(audit.violations).toEqual([])
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
      ).toBeTruthy()
      await page.getByRole('button', { name: 'Ver todos los espacios' }).focus()
      await page.keyboard.press('Enter')
      await expect(query).toHaveValue('')
      await expect(page.getByRole('heading', { name: '3 espacios de ejemplo' })).toBeVisible()
      await expect(page.getByRole('region', { name: 'Filtros activos' })).toHaveCount(0)
    })

    test(`sugerencias guardables accesibles en ${theme} a ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 })
      await page.emulateMedia({ reducedMotion: 'reduce' })
      await page.goto('/preferencias')
      await page.getByLabel('Tema', { exact: true }).selectOption(theme)
      await page.getByRole('button', { name: 'Aplicar cambios' }).click()
      await page.goto('/catalogo')
      await page.addStyleTag({ content: 'html { font-size: 200% !important; }' })
      await page.getByRole('button', { name: 'Buscar en Lima' }).click()
      const search = page.getByRole('dialog', { name: 'Buscar en Lima' })
      await search.getByLabel('Buscar por espacio o distrito').fill('Barr')
      const save = search.getByRole('button', { name: 'Guardar Casa Grau' })
      await save.focus()
      await page.keyboard.press('Enter')
      await expect(
        search.getByRole('button', { name: 'Quitar Casa Grau de guardados' }),
      ).toHaveAttribute('aria-pressed', 'true')
      const audit = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
        .analyze()
      expect(audit.violations).toEqual([])
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
      ).toBeTruthy()
      const map = search.getByRole('link', { name: 'Explorar el mapa de ejemplo' })
      await expect(map).toHaveAttribute('href', '/mapa?espacio=casa-grau')
      await map.focus()
      await page.keyboard.press('Enter')
      await expect(page.getByRole('link', { name: 'Ver detalles de Casa Grau' })).toBeVisible()
    })

    test(`accesos QR ilustrativos accesibles en ${theme} a ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 })
      await page.emulateMedia({ reducedMotion: 'reduce' })
      await page.goto('/preferencias')
      await page.getByLabel('Tema', { exact: true }).selectOption(theme)
      await page.getByRole('button', { name: 'Aplicar cambios' }).click()
      for (const [code, action, destination] of [
        ['catalogo-ejemplo', 'Abrir catálogo de ejemplo', 'Alquileres en Lima'],
        ['casa-grau-ejemplo', 'Abrir Casa Grau de ejemplo', 'Casa Grau'],
      ]) {
        await page.goto(`/q/${code}`)
        await page.addStyleTag({ content: 'html { font-size: 200% !important; }' })
        await expect(page.getByText(/no contiene un enlace escaneable/)).toBeVisible()
        const audit = await new AxeBuilder({ page })
          .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
          .analyze()
        expect(audit.violations).toEqual([])
        expect(
          await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
        ).toBeTruthy()
        await page.getByRole('link', { name: action }).focus()
        await page.keyboard.press('Enter')
        await expect(page.getByRole('heading', { name: destination, level: 1 })).toBeVisible()
      }
    })

    test(`carga ilustrativa accesible en ${theme} a ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 })
      await page.emulateMedia({ reducedMotion: 'reduce' })
      await page.goto('/preferencias')
      await page.getByLabel('Tema', { exact: true }).selectOption(theme)
      await page.getByRole('button', { name: 'Aplicar cambios' }).click()
      await page.goto('/catalogo')
      await page.addStyleTag({ content: 'html { font-size: 200% !important; }' })
      const explore = page.getByRole('button', { name: 'Explorar', exact: true })
      await explore.focus()
      await page.keyboard.press('Enter')
      await page.getByRole('button', { name: 'Simular carga de catálogo' }).click()
      const loading = page.getByRole('dialog', { name: 'Buscando espacios' })
      await expect(loading.getByRole('status')).toContainText('no se está consultando')
      const audit = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
        .analyze()
      expect(audit.violations).toEqual([])
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
      ).toBeTruthy()
      await loading.getByRole('button', { name: 'Cancelar' }).focus()
      await page.keyboard.press('Enter')
      await expect(page.getByRole('dialog', { name: 'Explorar' })).toBeVisible()
      await page.keyboard.press('Escape')
      await expect(explore).toBeFocused()
    })

    test(`pausa y conexión simuladas accesibles en ${theme} a ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 })
      await page.emulateMedia({ reducedMotion: 'reduce' })
      await page.goto('/preferencias')
      await page.getByLabel('Tema', { exact: true }).selectOption(theme)
      await page.getByRole('button', { name: 'Aplicar cambios' }).click()
      await page.goto('/q/pausado-ejemplo')
      await page.addStyleTag({ content: 'html { font-size: 200% !important; }' })
      await expect(page.getByRole('link', { name: /Ver mis visitas/ })).toHaveAttribute(
        'href',
        '/mis-visitas',
      )
      await expect(page.getByRole('link', { name: /Contactar al administrador/ })).toHaveAttribute(
        'href',
        '/contacto',
      )
      let audit = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
        .analyze()
      expect(audit.violations).toEqual([])
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
      ).toBeTruthy()
      await page.goto('/q/sin-conexion-ejemplo')
      await page.addStyleTag({ content: 'html { font-size: 200% !important; }' })
      audit = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
        .analyze()
      expect(audit.violations).toEqual([])
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
      ).toBeTruthy()
      const retry = page.getByRole('button', { name: 'Reintentar' })
      await retry.focus()
      await page.keyboard.press('Enter')
      await expect(page.getByRole('dialog', { name: 'Buscando espacios' })).toBeVisible()
      await page.keyboard.press('Escape')
      await expect(retry).toBeFocused()
    })

    test(`anuncio reservado accesible en tema ${theme} a ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 })
      await page.emulateMedia({ reducedMotion: 'reduce' })
      await page.goto('/preferencias')
      await page.getByLabel('Tema', { exact: true }).selectOption(theme)
      await page.getByRole('button', { name: 'Aplicar cambios' }).click()
      await page.goto('/q/reservado-ejemplo')
      await page.addStyleTag({ content: 'html { font-size: 200% !important; }' })
      await expect(page.getByText('Sin foto de ejemplo')).toBeVisible()
      const audit = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
        .analyze()
      expect(audit.violations).toEqual([])
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
      ).toBeTruthy()
      const alert = page.getByRole('button', { name: 'Avísame si se libera' })
      await alert.focus()
      await page.keyboard.press('Enter')
      await expect(page.getByRole('dialog', { name: 'Alerta de ejemplo' })).toBeVisible()
      await page.keyboard.press('Escape')
      await expect(alert).toBeFocused()
      const save = page.getByRole('button', { name: 'Guardar Minidepa de ejemplo' })
      await save.focus()
      await page.keyboard.press('Enter')
      await expect(
        page.getByRole('button', { name: 'Quitar Minidepa de ejemplo de guardados' }),
      ).toHaveAttribute('aria-pressed', 'true')
      await page.getByRole('link', { name: /Minidepa de ejemplo.*San Miguel/ }).focus()
      await page.keyboard.press('Enter')
      await expect(page.getByRole('heading', { name: 'Minidepa de ejemplo' })).toBeVisible()
    })

    test(`ubicación denegada accesible en tema ${theme} a ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 })
      await page.emulateMedia({ reducedMotion: 'reduce' })
      await page.goto('/preferencias')
      await page.getByLabel('Tema', { exact: true }).selectOption(theme)
      await page.getByRole('button', { name: 'Aplicar cambios' }).click()
      await page.goto('/mapa')
      await page.addStyleTag({ content: 'html { font-size: 200% !important; }' })
      const map = page.getByRole('region', { name: 'Esquema de distritos de ejemplo' })
      const marker = map.getByRole('button', { name: /Casa Grau/ })
      await marker.focus()
      await page.keyboard.press('Enter')
      await expect(page.getByRole('link', { name: 'Ver detalles de Casa Grau' })).toBeVisible()
      const mapAudit = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
        .analyze()
      expect(mapAudit.violations).toEqual([])
      for (const name of ['Minidepa de ejemplo', 'Habitación de ejemplo']) {
        await map.getByRole('button', { name: new RegExp(name) }).focus()
        await page.keyboard.press('Enter')
        await expect(page.getByRole('link', { name: `Ver detalles de ${name}` })).toBeVisible()
        await expect(map.getByText('Sin foto de ejemplo')).toBeVisible()
      }
      const emptyTrigger = page.getByRole('button', { name: 'Simular zona sin espacios' })
      await emptyTrigger.focus()
      await page.keyboard.press('Enter')
      const empty = page.getByRole('dialog', { name: 'Buscar en esta zona' })
      await expect(empty).toContainText('No hay espacios en esta zona de ejemplo')
      const emptyAudit = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
        .analyze()
      expect(emptyAudit.violations).toEqual([])
      await page.keyboard.press('Escape')
      await expect(emptyTrigger).toBeFocused()
      const trigger = page.getByRole('button', { name: 'Simular permiso de ubicación' })
      await trigger.focus()
      await page.keyboard.press('Enter')
      const permission = page.getByRole('dialog', { name: 'Usar mi ubicación' })
      await expect(permission).toContainText('no solicita ni utiliza tu ubicación real')
      const permissionAudit = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
        .analyze()
      expect(permissionAudit.violations).toEqual([])
      await permission.getByRole('button', { name: 'Simular permiso denegado' }).focus()
      await page.keyboard.press('Enter')
      const denied = page.getByRole('dialog', { name: 'Ubicación desactivada' })
      await expect(denied.getByRole('heading', { name: 'Ubicación desactivada' })).toBeFocused()
      const deniedAudit = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
        .analyze()
      expect(deniedAudit.violations).toEqual([])
      await denied.getByRole('link', { name: 'Elegir distrito en el catálogo' }).focus()
      await page.keyboard.press('Enter')
      await page.waitForURL(/\/buscar\?elegirDistrito=1/)
      await page.waitForLoadState('domcontentloaded')
      await expect(page.locator('.listing-page')).toHaveAttribute('data-theme', theme)
      await page.addStyleTag({ content: 'html { font-size: 200% !important; }' })
      const districts = page.getByRole('dialog', { name: 'Elegir distrito' })
      await expect(districts).toBeVisible()
      await expect(districts.getByRole('heading', { name: 'Elegir distrito' })).toBeFocused()
      const districtAudit = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
        .analyze()
      expect(districtAudit.violations).toEqual([])
      await districts.getByRole('radio', { name: /San Miguel/ }).check()
      await districts.getByRole('button', { name: 'Aplicar distrito' }).focus()
      await page.keyboard.press('Enter')
      await expect(page.getByRole('heading', { name: '2 espacios de ejemplo' })).toBeVisible()
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
      ).toBeTruthy()
    })

    test(`enlace inválido accesible en tema ${theme} a ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 })
      await page.emulateMedia({ reducedMotion: 'reduce' })
      await page.goto('/preferencias')
      await page.getByLabel('Tema', { exact: true }).selectOption(theme)
      await page.getByRole('button', { name: 'Aplicar cambios' }).click()
      await page.goto('/q/invalido')
      await page.addStyleTag({ content: 'html { font-size: 200% !important; }' })
      if (width === 390) {
        const menu = page.getByRole('button', { name: 'Abrir opciones de exploración' })
        await menu.focus()
        await page.keyboard.press('Enter')
        const options = page.getByRole('dialog', { name: 'Opciones de exploración' })
        await expect(options.getByRole('link', { name: 'Ver mapa de ejemplo' })).toBeVisible()
        await page.keyboard.press('Escape')
        await expect(menu).toBeFocused()
      }
      const search = page.getByRole('searchbox', { name: 'Buscar por espacio o distrito' })
      await search.focus()
      await search.fill('Barranco')
      const audit = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
        .analyze()
      expect(audit.violations).toEqual([])
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
      ).toBeTruthy()
      await page.keyboard.press('Enter')
      await expect(page.getByRole('heading', { name: 'Casa Grau', exact: true })).toBeVisible()
      await expect(page.getByRole('heading', { name: '1 espacio de ejemplo' })).toBeVisible()
    })

    test(`recientes accesibles en tema ${theme} a ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 })
      await page.emulateMedia({ reducedMotion: 'reduce' })
      await page.goto('/preferencias')
      await page.getByLabel('Tema', { exact: true }).selectOption(theme)
      await page.getByRole('button', { name: 'Aplicar cambios' }).click()
      await page.goto('/catalogo')
      await page.addStyleTag({ content: 'html { font-size: 200% !important; }' })
      const explore = page.getByRole('button', { name: 'Explorar', exact: true })
      await explore.focus()
      await page.keyboard.press('Enter')
      const menu = page.getByRole('dialog', { name: 'Explorar' })
      await expect(menu.getByRole('link', { name: /Mis visitas/ })).toHaveAttribute(
        'href',
        '/mis-visitas',
      )
      await expect(menu.getByRole('link', { name: /Mis alertas/ })).toHaveAttribute(
        'href',
        '/alertas',
      )
      await expect(menu.getByRole('link', { name: /Contactar al administrador/ })).toHaveAttribute(
        'href',
        '/contacto',
      )
      const menuAudit = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
        .analyze()
      expect(menuAudit.violations).toEqual([])
      await menu.getByRole('button', { name: 'Vistos recientemente de ejemplo' }).focus()
      await page.keyboard.press('Enter')
      const recent = page.getByRole('dialog', { name: 'Vistos recientemente' })
      await expect(recent.getByRole('heading', { name: 'Vistos recientemente' })).toBeFocused()
      await expect(recent.locator('.catalog-recent-card')).toHaveCount(3)
      const audit = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
        .analyze()
      expect(audit.violations).toEqual([])
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
      ).toBeTruthy()
      const clear = recent.getByRole('button', { name: 'Limpiar ejemplos recientes' })
      await clear.focus()
      await page.keyboard.press('Enter')
      await expect(recent.getByRole('status')).toContainText('No hay ejemplos recientes')
      await page.keyboard.press('Escape')
      await expect(explore).toBeFocused()
      await page.keyboard.press('Enter')
      await menu.getByRole('button', { name: 'Volver al catálogo' }).focus()
      await page.keyboard.press('Enter')
      await expect(explore).toBeFocused()
    })

    test(`comparación desde vista previa accesible en tema ${theme} a ${width}px`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height: 900 })
      await page.emulateMedia({ reducedMotion: 'reduce' })
      await page.goto('/preferencias')
      await page.getByLabel('Tema', { exact: true }).selectOption(theme)
      await page.getByRole('button', { name: 'Aplicar cambios' }).click()
      await page.goto('/catalogo')
      await page.getByRole('button', { name: 'Guardar Casa Grau' }).click()
      await page.getByRole('button', { name: 'Guardar Minidepa de ejemplo' }).click()
      await page.getByRole('link', { name: /Guardados/ }).click()
      await page.addStyleTag({ content: 'html { font-size: 200% !important; }' })
      await page.getByRole('button', { name: 'Compartir selección de ejemplo' }).click()
      const share = page.getByRole('dialog', { name: 'Compartir selección' })
      await share.getByLabel(/Casa Grau ·/).check()
      await share.getByLabel(/Minidepa de ejemplo ·/).check()
      await share.getByRole('button', { name: 'Ver selección' }).click()
      const preview = page.getByRole('dialog', { name: 'Selección de ejemplo' })
      const audit = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
        .analyze()
      expect(audit.violations).toEqual([])
      await preview.getByRole('button', { name: 'Comparar selección' }).focus()
      await page.keyboard.press('Enter')
      await expect(preview).toHaveCount(0)
      await expect(page.getByRole('heading', { name: 'Comparar espacios' })).toBeFocused()
      await expect(page.getByRole('table')).toContainText('Casa Grau')
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
      ).toBeTruthy()
    })

    test(`costos llevan a ubicación con teclado en tema ${theme} a ${width}px`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height: 900 })
      await page.emulateMedia({ reducedMotion: 'reduce' })
      await page.goto('/preferencias')
      await page.getByLabel('Tema', { exact: true }).selectOption(theme)
      await page.getByRole('button', { name: 'Aplicar cambios' }).click()
      await page.goto('/espacios/minidepa')
      await page.addStyleTag({ content: 'html { font-size: 200% !important; }' })
      await page.getByRole('button', { name: 'Más detalles' }).click()
      const details = page.getByRole('dialog', { name: 'Más detalles' })
      await expect(details.getByRole('heading', { name: 'Más detalles' })).toBeFocused()
      const bounds = await details.boundingBox()
      expect(bounds).not.toBeNull()
      if (width === 390) {
        expect(bounds?.x).toBe(0)
        expect(bounds?.width).toBe(width)
      } else {
        expect(bounds?.x).toBeGreaterThan(width / 2)
      }
      await page.getByRole('button', { name: 'Precio y gastos' }).click()
      const costs = page.getByRole('dialog', { name: 'Precio y gastos' })
      await expect(costs.getByRole('heading', { name: 'Precio y gastos' })).toBeFocused()
      const audit = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
        .analyze()
      expect(audit.violations).toEqual([])
      await costs.getByRole('button', { name: 'Ver ubicación aproximada' }).focus()
      await page.keyboard.press('Enter')
      await expect(costs).toHaveCount(0)
      const location = page.getByRole('button', { name: 'Ubicación', exact: true })
      await expect(location).toBeFocused()
      await expect(location).toHaveAttribute('aria-pressed', 'true')
      const locationAudit = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
        .analyze()
      expect(locationAudit.violations).toEqual([])
      const surroundingsTrigger = page.getByRole('button', { name: /Alrededores de ejemplo/ })
      await surroundingsTrigger.focus()
      await page.keyboard.press('Enter')
      const surroundings = page.getByRole('dialog', { name: 'Alrededores de ejemplo' })
      await expect(surroundings).toContainText('No se muestran lugares, rutas ni distancias reales')
      const surroundingsAudit = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
        .analyze()
      expect(surroundingsAudit.violations).toEqual([])
      await page.keyboard.press('Escape')
      await expect(surroundingsTrigger).toBeFocused()
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
      ).toBeTruthy()
    })

    test(`ayuda accesible con búsqueda en tema ${theme} a ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 })
      await page.emulateMedia({ reducedMotion: 'reduce' })
      await page.goto('/preferencias')
      await page.getByLabel('Tema', { exact: true }).selectOption(theme)
      await page.getByRole('button', { name: 'Aplicar cambios' }).click()
      await page.goto('/ayuda')
      await page.addStyleTag({ content: 'html { font-size: 200% !important; }' })
      const search = page.getByRole('searchbox', { name: 'Buscar ayuda' })
      await search.fill('sin coincidencias')
      await expect(page.getByRole('status')).toContainText('No hay temas de ayuda')
      await page.getByRole('button', { name: 'Limpiar búsqueda' }).focus()
      await page.keyboard.press('Enter')
      await expect(search).toHaveValue('')
      await expect(search).toBeFocused()
      await search.fill('codigo')
      const topic = page.getByRole('button', { name: '¿Cómo abro un código QR?' })
      await topic.focus()
      await page.keyboard.press('Enter')
      await expect(topic).toHaveAttribute('aria-expanded', 'true')
      await search.fill('')
      const audit = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
        .analyze()
      expect(audit.violations).toEqual([])
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
      ).toBeTruthy()
    })

    test(`catálogo accesible en tema ${theme} a ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 })
      await page.emulateMedia({ reducedMotion: 'reduce' })
      await page.goto('/preferencias')
      await page.getByLabel('Tema', { exact: true }).selectOption(theme)
      await page.getByRole('button', { name: 'Aplicar cambios' }).click()
      await page.getByRole('link', { name: 'Volver al catálogo' }).click()
      await expect(page.locator('.listing-page')).toHaveAttribute('data-theme', theme)
      await page.addStyleTag({ content: 'html { font-size: 200% !important; }' })
      await expect
        .poll(() => page.evaluate(() => getComputedStyle(document.documentElement).fontSize))
        .toBe('32px')
      const overflow = await page.evaluate(() =>
        [...document.querySelectorAll('body *')]
          .filter((element) => element.getBoundingClientRect().right > innerWidth + 1)
          .map((element) => `${element.tagName}.${element.className}`),
      )
      expect(overflow).toEqual([])
      const audit = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
        .analyze()
      expect(audit.violations).toEqual([])
      const searchButton = page.getByRole('button', { name: 'Buscar en Lima' })
      await searchButton.focus()
      await page.keyboard.press('Enter')
      const search = page.getByRole('dialog', { name: 'Buscar en Lima' })
      await expect(search).toBeVisible()
      const searchAudit = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
        .analyze()
      expect(searchAudit.violations).toEqual([])
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
      ).toBeTruthy()
      const chooseDistrict = search.getByRole('button', { name: 'Elegir distrito' })
      await chooseDistrict.focus()
      await page.keyboard.press('Enter')
      const districts = page.getByRole('dialog', { name: 'Elegir distrito' })
      await expect(districts).toBeVisible()
      const districtAudit = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
        .analyze()
      expect(districtAudit.violations).toEqual([])
      await page.keyboard.press('Escape')
      await expect(chooseDistrict).toBeFocused()
      await search.getByRole('button', { name: 'Limpiar búsqueda' }).focus()
      await page.keyboard.press('Enter')
      await expect(search.getByRole('status')).toContainText('No hay historial de búsquedas')
      const clearedAudit = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
        .analyze()
      expect(clearedAudit.violations).toEqual([])
      await page.keyboard.press('Escape')
      await expect(searchButton).toBeFocused()
      const orderButton = page.getByRole('button', { name: /Ordenar:/ })
      await orderButton.focus()
      await page.keyboard.press('Enter')
      const order = page.getByRole('dialog', { name: 'Ordenar resultados' })
      await expect(order.getByRole('radio', { name: 'Más recientes' })).toBeDisabled()
      await order.getByRole('radio', { name: 'Mayor área' }).focus()
      await page.keyboard.press('Space')
      const orderAudit = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
        .analyze()
      expect(orderAudit.violations).toEqual([])
      await page.keyboard.press('Escape')
      await expect(orderButton).toBeFocused()
      const filterButton = page.getByRole('button', { name: 'Filtros', exact: true })
      await filterButton.focus()
      await page.keyboard.press('Enter')
      const filters = page.getByRole('dialog', { name: 'Filtros' })
      await expect(filters.getByRole('switch', { name: /Con recorrido 360°/ })).toBeDisabled()
      await filters.getByRole('slider', { name: 'Deslizar límite inferior' }).focus()
      await page.keyboard.press('Home')
      await page.keyboard.press('ArrowRight')
      await expect(filters.getByLabel('Alquiler mínimo en soles')).toHaveValue('0.01')
      const filterAudit = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
        .analyze()
      expect(filterAudit.violations).toEqual([])
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
      ).toBeTruthy()
      await page.keyboard.press('Escape')
      await expect(filterButton).toBeFocused()
    })
  }
}

test('ficha móvil conserva el botón de visita con texto ampliado', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/espacios/casa-grau')
  await expect(page.getByRole('button', { name: 'Agendar visita' })).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
  await page.addStyleTag({ content: 'html { font-size: 200% !important; }' })
  await expect
    .poll(() => page.evaluate(() => getComputedStyle(document.documentElement).fontSize))
    .toBe('32px')
  const button = page.getByRole('button', { name: 'Agendar visita' })
  await expect(button).toBeVisible()
  await button.scrollIntoViewIfNeeded()
  const bounds = await button.boundingBox()
  expect(bounds).not.toBeNull()
  expect(bounds!.x).toBeGreaterThanOrEqual(0)
  expect(bounds!.x + bounds!.width).toBeLessThanOrEqual(391)
  expect(bounds!.y + bounds!.height).toBeLessThanOrEqual(845)
  await button.click()
  await expect(page.getByRole('dialog', { name: 'Agendar visita' })).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(button).toBeFocused()
})

test('publicación conserva el recorrido con teclado y texto ampliado', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 900 })
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/admin/publicaciones')
  await page.getByRole('button', { name: 'Ingresar', exact: true }).click()
  await page.getByRole('button', { name: 'Usar código de prueba · 123456' }).click()
  await page.getByRole('button', { name: 'Verificar e ingresar' }).click()
  const detail = page.locator('.p-detail')
  await detail.getByRole('button', { name: 'Nuevo anuncio' }).focus()
  await page.keyboard.press('Enter')
  await page.addStyleTag({ content: 'html { font-size: 200% !important; }' })
  await detail.getByRole('radio', { name: 'Departamento 301 · Casa Grau' }).focus()
  await page.keyboard.press('Space')
  await detail.getByRole('button', { name: 'Continuar', exact: true }).click()
  await expect(detail.getByRole('switch', { name: 'Mostrar dirección exacta' })).toBeDisabled()
  await detail.getByRole('button', { name: 'Continuar a fotos' }).click()
  await expect(detail.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '3')
  await detail.getByRole('button', { name: 'Ordenar fotos' }).focus()
  await page.keyboard.press('Enter')
  const organize = page.getByRole('dialog', { name: 'Organizar fotos' })
  await organize.getByRole('button', { name: 'Elegir cocina como portada' }).focus()
  await page.keyboard.press('Enter')
  await organize.getByRole('button', { name: 'Mover foto seleccionada antes' }).click()
  await organize.getByRole('button', { name: 'Guardar selección de ejemplo' }).click()
  await expect(detail.getByRole('button', { name: 'Usar cocina como portada' })).toHaveAttribute(
    'aria-pressed',
    'true',
  )
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBeTruthy()
  const audit = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
    .analyze()
  expect(audit.violations).toEqual([])
})

for (const path of ['/mapa', '/guardados', '/q/reservado-ejemplo']) {
  for (const theme of ['dark', 'light']) {
    test(`${path} sin infracciones críticas con tema ${theme}`, async ({ page }) => {
      await page.setViewportSize({ width: 390, height: 900 })
      await page.emulateMedia({ reducedMotion: 'reduce' })
      await page.goto('/preferencias')
      await page.getByLabel('Tema', { exact: true }).selectOption(theme)
      await page.getByRole('button', { name: 'Aplicar cambios' }).click()
      await page.goto(path)
      await expect(page.locator('.listing-page')).toHaveAttribute('data-theme', theme)
      const audit = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
        .analyze()
      expect(audit.violations).toEqual([])
    })
  }
}

for (const theme of ['dark', 'light']) {
  for (const width of [390, 1440]) {
    test(`visor de fotos accesible en tema ${theme} a ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 })
      await page.emulateMedia({ reducedMotion: 'reduce' })
      await page.goto('/preferencias')
      await page.getByLabel('Tema', { exact: true }).selectOption(theme)
      await page.getByRole('button', { name: 'Aplicar cambios' }).click()
      await page.goto('/espacios/casa-grau/recorrido')
      await page.addStyleTag({ content: 'html { font-size: 200% !important; }' })
      const categories = page.getByRole('group', { name: 'Filtrar fotos' })
      await categories.getByRole('button', { name: 'Exteriores' }).focus()
      await page.keyboard.press('Enter')
      await expect(categories.getByRole('button', { name: 'Exteriores' })).toHaveAttribute(
        'aria-pressed',
        'true',
      )
      await categories.getByRole('button', { name: 'Todas' }).click()
      const galleryAudit = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
        .analyze()
      expect(galleryAudit.violations).toEqual([])
      const photo = page.getByRole('button', { name: 'Abrir Sala de Casa Grau' })
      await photo.focus()
      await page.keyboard.press('Enter')
      const dialog = page.getByRole('dialog', { name: /Sala de Casa Grau/ })
      await expect(dialog.getByRole('img', { name: 'Sala de Casa Grau' })).toBeVisible()
      const bounds = await dialog.getByRole('img', { name: 'Sala de Casa Grau' }).boundingBox()
      expect(bounds?.height).toBeGreaterThan(100)
      const audit = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
        .analyze()
      expect(audit.violations).toEqual([])
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
      ).toBeTruthy()
      await page
        .getByRole('group', { name: 'Elegir otra foto' })
        .getByRole('button', {
          name: 'Ver Balcón de Casa Grau',
        })
        .click()
      const balcony = page.getByRole('dialog', { name: /Balcón de Casa Grau/ })
      await balcony.getByRole('button', { name: 'Foto siguiente' }).focus()
      await page.keyboard.press('Enter')
      const missing = page.getByRole('dialog', { name: 'Segundo dormitorio' })
      await expect(missing.getByText(/No hay una fotografía autorizada/)).toBeFocused()
      const missingAudit = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
        .analyze()
      expect(missingAudit.violations).toEqual([])
      await page.keyboard.press('Escape')
      await expect(photo).toBeFocused()
    })
  }
}

for (const theme of ['dark', 'light']) {
  for (const width of [390, 1440]) {
    test(`recorrido no disponible accesible en tema ${theme} a ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 })
      await page.emulateMedia({ reducedMotion: 'reduce' })
      await page.goto('/preferencias')
      await page.getByLabel('Tema', { exact: true }).selectOption(theme)
      await page.getByRole('button', { name: 'Aplicar cambios' }).click()
      await page.goto('/espacios/casa-grau')
      await page.addStyleTag({ content: 'html { font-size: 200% !important; }' })
      const trigger = page.getByRole('button', { name: 'Recorrido 360°' })
      await trigger.focus()
      await page.keyboard.press('Enter')
      const dialog = page.getByRole('dialog', { name: 'Recorrido no disponible' })
      await expect(dialog).toBeVisible()
      await dialog.getByRole('button', { name: 'Reintentar' }).focus()
      await page.keyboard.press('Enter')
      await expect(dialog.getByRole('status')).toContainText('sigue sin estar disponible')
      const audit = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
        .analyze()
      expect(audit.violations).toEqual([])
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
      ).toBeTruthy()
      await dialog.getByRole('button', { name: 'Simular carga del recorrido' }).focus()
      await page.keyboard.press('Enter')
      const loading = page.getByRole('dialog', { name: 'Carga del recorrido de ejemplo' })
      await expect(loading.getByRole('status')).toContainText('no se está descargando')
      const loadingAudit = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
        .analyze()
      expect(loadingAudit.violations).toEqual([])
      await loading.getByRole('button', { name: 'Ver resultado de ejemplo' }).click()
      await expect(dialog).toBeVisible()
      await dialog.getByRole('button', { name: 'Cómo explorar las fotos' }).click()
      const guide = page.getByRole('dialog', { name: 'Cómo explorar las fotos' })
      await expect(guide).toContainText('fotos fijas')
      const guideAudit = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
        .analyze()
      expect(guideAudit.violations).toEqual([])
      await guide.getByRole('button', { name: 'Ver ambientes de ejemplo' }).click()
      const environments = page.getByRole('dialog', { name: 'Ambientes de ejemplo' })
      await expect(environments).toContainText('no un panorama 360°')
      await environments.getByRole('button', { name: 'Siguiente' }).focus()
      await page.keyboard.press('Enter')
      await expect(environments.getByRole('img', { name: 'Cocina de Casa Grau' })).toBeVisible()
      await environments.getByRole('button', { name: 'Mostrar descripción' }).click()
      await expect(environments.getByRole('status')).toContainText('cocina con muebles de madera')
      await expect(environments.getByRole('status')).toContainText('No se reproduce audio')
      const environmentsAudit = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
        .analyze()
      expect(environmentsAudit.violations).toEqual([])
      await page.keyboard.press('Escape')
      await expect(trigger).toBeFocused()
    })
  }
}
