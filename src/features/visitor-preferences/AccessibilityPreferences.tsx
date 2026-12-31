'use client'

import { useEffect, useState } from 'react'
import {
  useVisitorPreferences,
  visitorDefaults,
  VisitorThemeScope,
  type VisitorPreferences,
} from '../../entities/visitor/preferences'
import { Button, Image, Overlay, Switch } from '../../shared/ui'
import { visualPreferenceClasses } from '../../shared/ui/VisualPreference'
import { casaGrauPhotos } from '../../entities/listing/photos'
import '../listing/listing-detail/listing-detail.css'
import './visitor-preferences.css'

export function AccessibilityPreferences() {
  const { preferences, save, ready } = useVisitorPreferences()
  const [draft, setDraft] = useState<VisitorPreferences | null>(null)
  const [message, setMessage] = useState('')
  const [preview, setPreview] = useState(false)
  const [description, setDescription] = useState(false)
  const [historyInfo, setHistoryInfo] = useState(false)
  useEffect(() => {
    if (ready && draft === null) setDraft(preferences)
  }, [ready, draft, preferences])
  return (
    <VisitorThemeScope className="listing-page">
      <header className="listing-header">
        <a className="listing-brand" href="/catalogo">
          BH-Lisenhold
        </a>
        <span>Datos de ejemplo</span>
        <a href="/ayuda">Ayuda</a>
      </header>
      <main className="listing-main visitor-settings">
        <h1>Accesibilidad y preferencias</h1>
        <p>Estos ajustes se guardan en este dispositivo para el catálogo de ejemplo.</p>
        {draft ? (
          <div className="visitor-settings-fields">
            <label htmlFor="visitor-theme">Tema</label>
            <select
              id="visitor-theme"
              value={draft.theme}
              onChange={(event) =>
                setDraft({ ...draft, theme: event.target.value === 'light' ? 'light' : 'dark' })
              }
            >
              <option value="dark">Oscuro</option>
              <option value="light">Claro</option>
            </select>
            <label htmlFor="visitor-size">Tamaño del texto</label>
            <select
              id="visitor-size"
              value={draft.size}
              onChange={(event) =>
                setDraft({ ...draft, size: event.target.value as VisitorPreferences['size'] })
              }
            >
              <option value="normal">Normal</option>
              <option value="large">Grande</option>
              <option value="very-large">Muy grande</option>
            </select>
            <Switch
              label="Aumentar contraste"
              checked={draft.highContrast}
              onChange={(highContrast) => setDraft({ ...draft, highContrast })}
            />
            <Switch
              label="Reducir movimiento"
              checked={draft.reducedMotion}
              onChange={(reducedMotion) => setDraft({ ...draft, reducedMotion })}
            />
            <Switch
              label="Mostrar descripciones de fotos"
              checked={draft.photoDescriptions}
              onChange={(photoDescriptions) => setDraft({ ...draft, photoDescriptions })}
            />
            <Switch
              label="Usar controles grandes"
              checked={draft.largeControls}
              onChange={(largeControls) => setDraft({ ...draft, largeControls })}
            />
            <Button
              full
              variant="soft"
              onClick={() => {
                setDescription(false)
                setPreview(true)
              }}
            >
              Vista previa
            </Button>
            <Button
              full
              onClick={() =>
                setMessage(
                  save(draft)
                    ? 'Preferencias aplicadas en este dispositivo.'
                    : 'No se pudieron guardar las preferencias.',
                )
              }
            >
              Aplicar cambios
            </Button>
            <Button
              full
              variant="link"
              onClick={() => {
                setDraft(visitorDefaults)
                setMessage(
                  save(visitorDefaults)
                    ? 'Preferencias restablecidas.'
                    : 'No se pudieron guardar las preferencias.',
                )
              }}
            >
              Restablecer
            </Button>
            {message && <p role="status">{message}</p>}
          </div>
        ) : (
          <p>Cargando preferencias…</p>
        )}
        <h2>Privacidad</h2>
        <p>
          Solo se guardan preferencias de lectura e identificadores de espacios de ejemplo. Las
          búsquedas no se almacenan.
        </p>
        <Button variant="soft" onClick={() => setHistoryInfo(true)}>
          Borrar historial
        </Button>
        <p>
          <a href="/guardados">Administrar y borrar guardados</a>
        </p>
        <p>
          <a href="/alertas">Administrar alertas de ejemplo</a>
        </p>
        <p>
          <a href="/catalogo">Volver al catálogo</a>
        </p>
      </main>
      <Overlay
        title="Vista previa"
        open={preview}
        onDismiss={() => setPreview(false)}
        className="visitor-preferences-overlay"
      >
        {draft && (
          <div
            data-theme={draft.theme}
            className={`visitor-preview ${visualPreferenceClasses(draft)}`}
            style={{
              fontSize:
                draft.size === 'very-large' ? '1.5em' : draft.size === 'large' ? '1.25em' : '1em',
            }}
          >
            <Image src="/casa-grau/sala.webp" alt="Sala de Casa Grau" ratio="4 / 3" />
            <h2>Casa Grau</h2>
            <p>Barranco, Lima · Departamento de ejemplo</p>
            <p>Dos dormitorios, un baño y balcón con vista al mar.</p>
            <p className="listing-photo-description">{casaGrauPhotos[0].description}</p>
            <Button
              full
              variant="soft"
              onClick={() => setDescription(!description)}
              aria-expanded={description}
            >
              Descripción de la foto
            </Button>
            {description && (
              <>
                <p>Una sala amoblada con plantas, una mesa y acceso al balcón.</p>
                <a href="/espacios/casa-grau/recorrido">Ver la sala en la galería de ejemplo</a>
              </>
            )}
            <p>Esta vista no cambia las preferencias hasta que decidas aplicarlas.</p>
            <Button
              full
              onClick={() => {
                const success = save(draft)
                setMessage(
                  success
                    ? 'Preferencias aplicadas en este dispositivo.'
                    : 'No se pudieron guardar las preferencias.',
                )
                setPreview(false)
              }}
            >
              Usar estos ajustes
            </Button>
          </div>
        )}
      </Overlay>
      <Overlay
        title="Borrar historial"
        open={historyInfo}
        onDismiss={() => setHistoryInfo(false)}
        className="visitor-preferences-overlay"
      >
        <p>
          Esta demostración no guarda búsquedas ni anuncios vistos, así que no hay historial que
          borrar.
        </p>
        <p>Los guardados de ejemplo se administran por separado.</p>
        <p>
          <a href="/buscar?sinHistorial=1">Ver búsqueda sin historial</a>
        </p>
        <a href="/guardados">Administrar guardados</a>
        <Button full variant="link" onClick={() => setHistoryInfo(false)}>
          Volver
        </Button>
      </Overlay>
    </VisitorThemeScope>
  )
}
