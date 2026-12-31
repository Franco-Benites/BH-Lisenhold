import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'

async function auditStory(page: Page) {
  for (let attempt = 0; ; attempt++) {
    try {
      return await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
        .analyze()
    } catch (error) {
      if (attempt >= 3 || !String(error).includes('Axe is already running')) throw error
      await page.waitForTimeout(500)
    }
  }
}

test('las historias de visitante abren en ambos temas y tamaños', async ({ page, request }) => {
  test.setTimeout(120000)
  const index = await (await request.get('http://127.0.0.1:6010/index.json')).json()
  const stories = (
    Object.values(index.entries) as { id: string; title: string; type: string }[]
  ).filter(
    (entry) => entry.type === 'story' && entry.title === 'Funcionalidades/P7 Visitante de ejemplo',
  )
  expect(stories.length).toBeGreaterThanOrEqual(14)
  expect(stories.some((story) => story.id.endsWith('--mapa-centrado'))).toBeTruthy()
  expect(stories.some((story) => story.id.endsWith('--busqueda-sin-historial'))).toBeTruthy()
  for (const width of [390, 1440]) {
    await page.setViewportSize({ width, height: 900 })
    await page.emulateMedia({ reducedMotion: 'reduce' })
    for (const theme of ['light', 'dark']) {
      for (const story of stories) {
        await page.goto(
          `http://127.0.0.1:6010/iframe.html?id=${story.id}&viewMode=story&globals=theme:${theme}`,
        )
        await expect(page.locator('.listing-page')).toHaveAttribute('data-theme', theme)
        await expect(page.locator('#storybook-error')).not.toBeVisible()
        if (story.id.endsWith('--busqueda-sin-historial')) {
          await expect(
            page.getByRole('dialog', { name: 'Buscar en Lima' }).getByRole('status'),
          ).toContainText('No hay historial de búsquedas')
        }
        if (story.id.endsWith('--mapa-centrado')) {
          await expect(page.getByText('1 en Barranco')).toBeVisible()
          await expect(
            page
              .getByRole('region', { name: 'Esquema de distritos de ejemplo' })
              .getByRole('button', { name: /Casa Grau/ }),
          ).toHaveAttribute('aria-pressed', 'true')
        }
      }
    }
  }
})

for (const theme of ['light', 'dark']) {
  for (const width of [390, 1440]) {
    test(`borrador sin foto accesible en ${theme} a ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 })
      await page.emulateMedia({ reducedMotion: 'reduce' })
      await page.goto(
        `http://127.0.0.1:6010/iframe.html?id=funcionalidades-p7-publicaciones-de-ejemplo--a-1017-sin-foto&viewMode=story&globals=theme:${theme}`,
      )
      await page.addStyleTag({ content: 'html { font-size: 200% !important; }' })
      await expect(page.getByText('Sin foto autorizada para este espacio de ejemplo')).toBeVisible()
      const rent = page.getByLabel('Alquiler mensual en soles')
      await rent.fill('incorrecto')
      await page.getByRole('button', { name: 'Continuar a fotos' }).focus()
      await page.keyboard.press('Enter')
      await expect(page.getByRole('alert')).toBeVisible()
      expect((await auditStory(page)).violations).toEqual([])
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
      ).toBeTruthy()
      await rent.fill('1250')
      await page.getByRole('button', { name: 'Continuar a fotos' }).click()
      await expect(page.getByText(/Sin fotos autorizadas/)).toBeVisible()
    })

    test(`actividad ilustrativa accesible en ${theme} a ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 })
      await page.emulateMedia({ reducedMotion: 'reduce' })
      await page.goto(
        `http://127.0.0.1:6010/iframe.html?id=funcionalidades-p7-publicaciones-de-ejemplo--a-1016&viewMode=story&globals=theme:${theme}`,
      )
      await page.addStyleTag({ content: 'html { font-size: 200% !important; }' })
      await expect(page.getByText(/Las cifras y eventos son ilustrativos/)).toBeVisible()
      await expect(page.getByRole('button', { name: /Ver visitas/ })).toBeEnabled()
      expect((await auditStory(page)).violations).toEqual([])
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
      ).toBeTruthy()
      await page.getByRole('button', { name: 'Visitas', exact: true }).focus()
      await page.keyboard.press('Enter')
      await expect(page.getByText(/La agenda real no está integrada/)).toBeVisible()
      await page.getByRole('button', { name: 'Actividad', exact: true }).click()
      await page.getByRole('button', { name: 'Ver actividad de ejemplo' }).click()
      await page.getByRole('button', { name: 'Volver al anuncio' }).focus()
      await page.keyboard.press('Enter')
      await expect(page.getByRole('button', { name: 'Editar anuncio de ejemplo' })).toBeVisible()
    })

    test(`editar y confirmar una publicación simulada en ${theme} a ${width}px`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height: 900 })
      await page.emulateMedia({ reducedMotion: 'reduce' })
      await page.goto(
        `http://127.0.0.1:6010/iframe.html?id=funcionalidades-p7-publicaciones-de-ejemplo--a-1012&viewMode=story&globals=theme:${theme}`,
      )
      await page.addStyleTag({ content: 'html { font-size: 200% !important; }' })
      const name = page.getByLabel('Nombre del anuncio')
      await name.fill('')
      await page.getByRole('button', { name: 'Guardar cambios de ejemplo' }).focus()
      await page.keyboard.press('Enter')
      await expect(page.getByRole('alert')).toBeVisible()
      expect((await auditStory(page)).violations).toEqual([])
      await name.fill('Casa Grau')
      await page.getByRole('button', { name: 'Guardar cambios de ejemplo' }).click()
      await page.goto(
        `http://127.0.0.1:6010/iframe.html?id=funcionalidades-p7-publicaciones-de-ejemplo--a-1009&viewMode=story&globals=theme:${theme}`,
      )
      await page.addStyleTag({ content: 'html { font-size: 200% !important; }' })
      await expect(
        page.getByText('No se publicó ningún anuncio real ni se modificó el catálogo.'),
      ).toBeVisible()
      expect((await auditStory(page)).violations).toEqual([])
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
      ).toBeTruthy()
      await page.getByRole('button', { name: 'Compartir QR de ejemplo' }).focus()
      await page.keyboard.press('Enter')
      await expect(page.getByRole('dialog', { name: 'Compartir anuncio' })).toBeVisible()
      expect((await auditStory(page)).violations).toEqual([])
      await page.keyboard.press('Escape')
      await expect(page.getByRole('button', { name: 'Compartir QR de ejemplo' })).toBeFocused()
    })

    test(`fotos y recorrido no disponible accesibles en ${theme} a ${width}px`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height: 900 })
      await page.emulateMedia({ reducedMotion: 'reduce' })
      await page.goto(
        `http://127.0.0.1:6010/iframe.html?id=funcionalidades-p7-publicaciones-de-ejemplo--a-1005&viewMode=story&globals=theme:${theme}`,
      )
      await page.addStyleTag({ content: 'html { font-size: 200% !important; }' })
      const cover = page.getByRole('button', { name: 'Usar cocina como portada' })
      await cover.focus()
      await page.keyboard.press('Enter')
      await expect(cover).toHaveAttribute('aria-pressed', 'true')
      expect((await auditStory(page)).violations).toEqual([])
      await page.getByRole('button', { name: /Recorrido 360°/ }).focus()
      await page.keyboard.press('Enter')
      await expect(page.getByText('Foto fija de ejemplo')).toBeVisible()
      await expect(page.getByRole('button', { name: 'Abrir vista previa' })).toBeDisabled()
      expect((await auditStory(page)).violations).toEqual([])
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
      ).toBeTruthy()
      await page.getByRole('button', { name: 'Volver a fotos' }).focus()
      await page.keyboard.press('Enter')
      await expect(cover).toHaveAttribute('aria-pressed', 'true')
    })

    test(`contenido y revisión de anuncio accesibles en ${theme} a ${width}px`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height: 900 })
      await page.emulateMedia({ reducedMotion: 'reduce' })
      await page.goto(
        `http://127.0.0.1:6010/iframe.html?id=funcionalidades-p7-publicaciones-de-ejemplo--a-1004&viewMode=story&globals=theme:${theme}`,
      )
      await page.addStyleTag({ content: 'html { font-size: 200% !important; }' })
      const rent = page.getByLabel('Alquiler mensual en soles')
      await rent.fill('incorrecto')
      await page.getByRole('button', { name: 'Continuar a fotos' }).focus()
      await page.keyboard.press('Enter')
      await expect(page.getByRole('alert')).toContainText('alquiler mayor que cero')
      expect((await auditStory(page)).violations).toEqual([])
      await rent.fill('1800')
      await page.getByRole('button', { name: 'Continuar a fotos' }).click()
      await expect(page.getByRole('button', { name: 'Revisar anuncio' })).toBeVisible()
      await page.getByRole('button', { name: 'Revisar anuncio' }).click()
      await expect(page.getByText('No disponible', { exact: true })).toBeVisible()
      expect((await auditStory(page)).violations).toEqual([])
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
      ).toBeTruthy()
      await page.getByRole('button', { name: 'Seguir editando' }).focus()
      await page.keyboard.press('Enter')
      await expect(rent).toHaveValue('1800')
    })

    test(`selección de anuncio accesible en ${theme} a ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 })
      await page.emulateMedia({ reducedMotion: 'reduce' })
      await page.goto(
        `http://127.0.0.1:6010/iframe.html?id=funcionalidades-p7-publicaciones-de-ejemplo--a-1003&viewMode=story&globals=theme:${theme}`,
      )
      await page.addStyleTag({ content: 'html { font-size: 200% !important; }' })
      const choice = page.getByRole('radio', { name: 'Minidepa 102 · San Miguel' })
      await choice.focus()
      await page.keyboard.press('Space')
      await expect(page.getByText('Minidepa de ejemplo · 102')).toBeVisible()
      expect((await auditStory(page)).violations).toEqual([])
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
      ).toBeTruthy()
      await page.getByRole('button', { name: 'Guardar borrador de ejemplo' }).focus()
      await page.keyboard.press('Enter')
      await expect(page.getByRole('button', { name: /Minidepa de ejemplo · 102/ })).toBeVisible()
    })

    test(`QR de publicaciones conserva foco y contraste en ${theme} a ${width}px`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height: 900 })
      await page.emulateMedia({ reducedMotion: 'reduce' })
      await page.goto(
        `http://127.0.0.1:6010/iframe.html?id=funcionalidades-p7-publicaciones-de-ejemplo--a-1001&viewMode=story&globals=theme:${theme}`,
      )
      await page.addStyleTag({ content: 'html { font-size: 200% !important; }' })
      const opener = page.getByRole('button', { name: 'Compartir catálogo' })
      await opener.focus()
      await page.keyboard.press('Enter')
      const qr = page.getByRole('dialog', { name: 'Compartir catálogo' })
      await expect(qr).toHaveAttribute('data-theme', theme)
      await expect(qr.getByRole('heading', { name: 'Compartir catálogo' })).toBeFocused()
      await expect(qr.getByText('Código ilustrativo, no escaneable')).toBeVisible()
      const audit = await auditStory(page)
      expect(audit.violations).toEqual([])
      await qr.getByRole('button', { name: 'Compartir enlace de ejemplo' }).focus()
      await page.keyboard.press('Enter')
      const share = page.getByRole('dialog', { name: 'Compartir enlace' })
      await expect(share.getByRole('group', { name: 'Enlace de ejemplo' })).toBeFocused()
      await page.keyboard.press('Escape')
      await expect(qr.getByRole('group', { name: 'Código de ejemplo' })).toBeFocused()
      await page.keyboard.press('Escape')
      await expect(qr).toHaveCount(0)
      await expect(opener).toBeFocused()
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
      ).toBeTruthy()
    })

    test(`diálogos de publicaciones accesibles en ${theme} a ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 })
      await page.emulateMedia({ reducedMotion: 'reduce' })
      for (const [id, title] of [
        ['a-1013', 'Pausar anuncio'],
        ['a-1018', 'Organizar fotos'],
        ['a-1020', 'Eliminar borrador'],
        ['a-1022', 'Agregar fotos'],
        ['a-1023', 'Ubicación pública'],
      ]) {
        await page.goto(
          `http://127.0.0.1:6010/iframe.html?id=funcionalidades-p7-publicaciones-de-ejemplo--${id}&viewMode=story&globals=theme:${theme}`,
        )
        await page.addStyleTag({ content: 'html { font-size: 200% !important; }' })
        const dialog = page.getByRole('dialog', { name: title })
        await expect(dialog).toHaveAttribute('data-theme', theme)
        await expect(dialog.getByRole('heading', { name: title })).toBeFocused()
        const audit = await auditStory(page)
        expect(audit.violations).toEqual([])
        expect(
          await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
        ).toBeTruthy()
        await page.keyboard.press('Escape')
        await expect(dialog).toHaveCount(0)
      }
    })

    test(`catálogo de vista previa accesible en ${theme} a ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 })
      await page.emulateMedia({ reducedMotion: 'reduce' })
      await page.goto(
        `http://127.0.0.1:6010/iframe.html?id=funcionalidades-p7-publicaciones-de-ejemplo--a-1019&viewMode=story&globals=theme:${theme}`,
      )
      await page.addStyleTag({ content: 'html { font-size: 200% !important; }' })
      const filter = page.getByRole('group', { name: 'Tipo de espacio' })
      await filter.getByRole('button', { name: 'Minidepa' }).focus()
      await page.keyboard.press('Enter')
      await expect(page.getByRole('heading', { name: '1 espacio de ejemplo' })).toBeVisible()
      await page.getByLabel('Ordenar espacios de ejemplo').selectOption('precio')
      const audit = await auditStory(page)
      expect(audit.violations).toEqual([])
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
      ).toBeTruthy()
    })
  }
}
