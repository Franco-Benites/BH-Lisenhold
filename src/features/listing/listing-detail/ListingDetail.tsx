'use client'

import { useEffect, useRef, useState } from 'react'
import { Button, Icon, IconButton, Image, ListRow, Overlay } from '../../../shared/ui'
import { VisitorThemeScope } from '../../../entities/visitor/preferences'
import type { Theme } from '../../../shared/tokens/semantic'
import { money } from '../../../shared/utils/money'
import { useSavedListings } from '../../../entities/listing/useSavedListings'
import { demoListings, type DemoListing } from '../../../entities/listing/demo'
import { casaGrauPhotos } from '../../../entities/listing/photos'
import './listing-detail.css'

/** Shared synthetic public projection. Preview never changes visitor state. */
export function ListingDetail({
  preview = false,
  theme,
  onBack,
  listing = demoListings[0],
  projection,
}: {
  preview?: boolean
  theme?: Theme
  onBack?: () => void
  listing?: DemoListing
  projection?: { title: string; rentCents: number; description: string; cover: string }
}) {
  const display = projection ?? {
    title: listing.name,
    rentCents: listing.rentCents,
    description: '',
    cover: 'sala',
  }
  const availablePhotos = listing.id === 'casa-grau' ? casaGrauPhotos : []
  const includedAmenities =
    listing.id === 'casa-grau'
      ? ['Amoblado', 'Ascensor', 'Balcón con vista al mar']
      : listing.amenities
  const [photo, setPhoto] = useState(
    Math.max(
      0,
      casaGrauPhotos.findIndex((item) => item.src === `/casa-grau/${display.cover}.webp`),
    ),
  )
  const [section, setSection] = useState<'Resumen' | 'Fotos' | 'Ubicación'>('Resumen')
  const savedListings = useSavedListings(!preview)
  const saved = savedListings.ids.includes(listing.id)
  const [retried, setRetried] = useState(false)
  const [dialog, setDialog] = useState<
    | 'tour'
    | 'tour-guide'
    | 'tour-demo'
    | 'tour-loading'
    | 'details'
    | 'options'
    | 'visit'
    | 'share'
    | 'shareqr'
    | 'sharecopy'
    | 'sharemessage'
    | 'saved-confirmation'
    | 'costs'
    | 'terms'
    | 'requirements'
    | 'access'
    | 'availability'
    | 'surroundings'
    | null
  >(null)
  const [narration, setNarration] = useState(false)
  useEffect(() => {
    if (preview) return
    const openLinkedRequirements = () => {
      if (window.location.hash === '#requisitos') setDialog('requirements')
    }
    openLinkedRequirements()
    window.addEventListener('hashchange', openLinkedRequirements)
    return () => window.removeEventListener('hashchange', openLinkedRequirements)
  }, [preview])
  const detailPanel =
    dialog !== null &&
    ['details', 'costs', 'terms', 'requirements', 'access', 'availability'].includes(dialog)
  const locationTab = useRef<HTMLButtonElement>(null)
  const dialogReturnFocus = useRef<HTMLElement | null>(null)
  useEffect(() => {
    if (dialog !== null) dialogReturnFocus.current = null
  }, [dialog])
  const Content = preview ? 'div' : 'main'
  const propertySummary = (
    <div className="listing-cost-property">
      {availablePhotos.length > 0 ? (
        <Image src={availablePhotos[photo].src} alt="" ratio="1 / 1" />
      ) : (
        <span className="listing-cost-no-photo">Sin foto</span>
      )}
      <div>
        <strong>{display.title}</strong>
        <p>{listing.district} · Datos de ejemplo</p>
      </div>
    </div>
  )

  return (
    <VisitorThemeScope
      enabled={!preview}
      overrideTheme={preview ? (theme ?? 'dark') : theme}
      className={preview ? 'listing-page listing-preview-page' : 'listing-page'}
    >
      {!preview && (
        <header className="listing-header">
          <a href="/catalogo" className="listing-brand">
            BH-Lisenhold
          </a>
          <span>Datos de ejemplo</span>
          <a href="/guardados">Guardados ({savedListings.ids.length})</a>
          <a href="/catalogo">Explorar espacios</a>
        </header>
      )}
      <Content className={preview ? 'listing-main' : 'listing-main listing-public-main'}>
        {preview && (
          <p className="listing-preview">
            Vista previa de ejemplo. Ninguna acción modifica el catálogo.
          </p>
        )}
        <div
          className={`listing-layout${section === 'Ubicación' ? ' listing-layout-location' : ''}`}
        >
          <section className="listing-media" aria-label={`Fotos de ${listing.name}`}>
            <div className="listing-hero">
              {availablePhotos.length ? (
                <Image
                  src={availablePhotos[photo].src}
                  alt={availablePhotos[photo].label}
                  ratio="4 / 3"
                />
              ) : (
                <div className="catalog-no-photo">Sin fotos de ejemplo para este espacio.</div>
              )}
              <div className="listing-photo-actions">
                {preview ? (
                  <button
                    type="button"
                    className="listing-back"
                    aria-label="Volver a revisión"
                    onClick={onBack}
                  >
                    <Icon name="arrowLeft" />
                  </button>
                ) : (
                  <a href="/catalogo" className="listing-back" aria-label="Volver al catálogo">
                    <Icon name="arrowLeft" />
                  </a>
                )}
                <span className="listing-action-spacer" />
                <IconButton
                  label="Compartir"
                  icon="share"
                  variant="photo"
                  onClick={() => setDialog('share')}
                />
                <IconButton
                  label={saved ? 'Quitar de guardados' : 'Guardar'}
                  icon="favorite"
                  variant="photo"
                  pressed={saved}
                  disabled={preview}
                  onClick={() => {
                    if (!preview && savedListings.toggle(listing.id) && !saved)
                      setDialog('saved-confirmation')
                  }}
                />
              </div>
              <button
                className="listing-tour"
                type="button"
                onClick={() => {
                  setRetried(false)
                  setDialog('tour')
                }}
              >
                <Icon name="tour" /> Recorrido 360°
              </button>
              {availablePhotos.length > 0 && (
                <span className="listing-counter">
                  {photo + 1} / {availablePhotos.length}
                </span>
              )}
            </div>
            {availablePhotos.length > 0 && (
              <p className="listing-photo-description">{availablePhotos[photo].description}</p>
            )}
            {availablePhotos.length > 0 && (
              <div className="listing-thumbnails" role="group" aria-label="Elegir foto">
                {availablePhotos.map((item, index) => (
                  <button
                    key={item.src}
                    type="button"
                    aria-label={item.label}
                    aria-pressed={index === photo}
                    onClick={() => setPhoto(index)}
                  >
                    <Image src={item.src} alt="" ratio="4 / 3" />
                  </button>
                ))}
              </div>
            )}
          </section>
          <section className="listing-summary">
            <p className="listing-available">Disponible · ejemplo</p>
            <h1>{display.title}</h1>
            {saved && (
              <p role="status">
                Guardado en este dispositivo. <a href="/guardados">Ver guardados</a>
              </p>
            )}
            {savedListings.error && <p role="alert">{savedListings.error}</p>}
            <p className="listing-location">
              <Icon name="location" /> {listing.district}, Lima
            </p>
            <ul className="listing-facts">
              <li>
                <Icon name="bed" /> {listing.bedrooms}{' '}
                {listing.bedrooms === 1 ? 'dormitorio' : 'dormitorios'}
              </li>
              <li>
                <Icon name="bath" /> {listing.bathrooms ?? 1}{' '}
                {(listing.bathrooms ?? 1) === 1 ? 'baño' : 'baños'}
                {listing.bathroom === 'Compartido' ? ' compartido' : ''}
              </li>
              <li>
                <Icon name="maximize" /> {listing.area} m²
              </li>
            </ul>
            <div className="listing-sections" aria-label="Secciones del espacio">
              {(['Resumen', 'Fotos', 'Ubicación'] as const).map((item) => (
                <button
                  key={item}
                  type="button"
                  ref={item === 'Ubicación' ? locationTab : undefined}
                  aria-pressed={section === item}
                  onClick={() => setSection(item)}
                >
                  {item}
                </button>
              ))}
            </div>
            {section === 'Resumen' && (
              <div>
                <h2>Lo que incluye</h2>
                {includedAmenities.length ? (
                  <ul className="listing-includes">
                    {includedAmenities.map((item) => (
                      <li key={item}>{item}</li>
                    ))}
                  </ul>
                ) : (
                  <p>No hay características de ejemplo para este espacio.</p>
                )}
                <p>Información ilustrativa, sujeta a confirmación.</p>
                {display.description && <p>{display.description}</p>}
                <ListRow leading="info" title="Más detalles" onOpen={() => setDialog('details')} />
              </div>
            )}
            {section === 'Fotos' && (
              <div>
                <h2>Fotos del espacio</h2>
                <p>
                  {availablePhotos.length
                    ? 'Elige una imagen para verla ampliada.'
                    : 'No hay fotos de ejemplo para este espacio.'}
                </p>
                <div className="listing-photo-list">
                  {availablePhotos.map((item, index) => (
                    <button key={item.src} type="button" onClick={() => setPhoto(index)}>
                      {item.label}
                    </button>
                  ))}
                </div>
                {!preview && (
                  <p>
                    <a href={`/espacios/${listing.id}/recorrido`}>Ver galería completa</a>
                  </p>
                )}
              </div>
            )}
            {section === 'Ubicación' && (
              <div>
                <h2>Ubicación aproximada</h2>
                <div
                  className="listing-location-scheme"
                  role="img"
                  aria-label={`Esquema ilustrativo de ${listing.district}, sin calles ni distancias reales`}
                >
                  <Icon name="location" />
                  <strong>{listing.district}</strong>
                  <span>Zona de ejemplo · Sin calles ni distancias reales</span>
                </div>
                <p>
                  {listing.district}, Lima. La dirección exacta no está disponible en esta
                  demostración.
                </p>
                <ListRow
                  leading="location"
                  title="Alrededores de ejemplo"
                  onOpen={() => setDialog('surroundings')}
                />
                {!preview && (
                  <>
                    <p>
                      <a href={`/mapa?espacio=${encodeURIComponent(listing.id)}`}>
                        Explorar el mapa de ejemplo
                      </a>
                    </p>
                    <p>
                      <a href={`/catalogo?distrito=${encodeURIComponent(listing.district)}`}>
                        Ver espacios de ejemplo en {listing.district}
                      </a>
                    </p>
                  </>
                )}
              </div>
            )}
            <div className="listing-price">
              <p>
                <strong>{money(display.rentCents)}</strong> al mes
              </p>
              <p>Horarios de visita sujetos a disponibilidad.</p>
              <Button icon="calendar" full onClick={() => setDialog('visit')}>
                Agendar visita
              </Button>
            </div>
            {!preview && (
              <p>
                <a href={listing.id === 'casa-grau' ? '/contacto' : '/contacto/otros'}>
                  {listing.id === 'casa-grau'
                    ? 'Consultar · ejemplo'
                    : 'Consultar por este espacio · ejemplo'}
                </a>
              </p>
            )}
            {!preview && listing.id === 'casa-grau' && (
              <p>
                <a href="/espacios/casa-grau/reportar">Reportar anuncio de ejemplo</a>
              </p>
            )}
          </section>
        </div>
      </Content>
      <Overlay
        title={
          dialog === 'surroundings'
            ? 'Alrededores de ejemplo'
            : dialog === 'saved-confirmation'
              ? 'Anuncio guardado'
              : dialog === 'tour-loading'
                ? 'Carga del recorrido de ejemplo'
                : dialog === 'options'
                  ? 'Opciones del anuncio'
                  : dialog === 'details'
                    ? 'Más detalles'
                    : dialog === 'tour-demo'
                      ? 'Ambientes de ejemplo'
                      : dialog === 'tour-guide'
                        ? 'Cómo explorar las fotos'
                        : dialog === 'tour'
                          ? 'Recorrido no disponible'
                          : dialog === 'visit'
                            ? 'Agendar visita'
                            : dialog === 'costs'
                              ? 'Precio y gastos'
                              : dialog === 'terms'
                                ? 'Condiciones del alquiler'
                                : dialog === 'requirements'
                                  ? 'Para alquilar'
                                  : dialog === 'access'
                                    ? 'Acceso al edificio'
                                    : dialog === 'availability'
                                      ? 'Disponibilidad'
                                      : dialog === 'shareqr'
                                        ? 'Código de ejemplo'
                                        : dialog === 'sharecopy'
                                          ? 'Copia simulada'
                                          : dialog === 'sharemessage'
                                            ? 'Mensaje de ejemplo'
                                            : 'Compartir anuncio'
        }
        open={dialog !== null}
        onDismiss={() => setDialog(null)}
        returnFocus={dialogReturnFocus}
        className={detailPanel ? 'listing-detail-panel' : ''}
        veilClassName={detailPanel ? 'listing-detail-panel-veil' : ''}
        focusTitleOnChange={detailPanel}
      >
        {dialog === 'saved-confirmation' && (
          <>
            {propertySummary}
            <p className="listing-saved-notice" role="status">
              {listing.name} se guardó en este dispositivo. Puedes verlo desde guardados.
            </p>
            <Button full variant="soft" onClick={() => setDialog('share')}>
              Compartir ejemplo
            </Button>
            <p>
              <a href="/alertas">Crear alerta de ejemplo</a>
            </p>
            <a className="listing-saved-action" href="/guardados">
              Ver guardados
            </a>
            <Button full variant="link" onClick={() => setDialog(null)}>
              Seguir explorando
            </Button>
          </>
        )}
        {dialog === 'tour' && (
          <>
            <p>
              El recorrido 360° de ejemplo no está disponible. Puedes explorar las fotos del
              espacio.
            </p>
            {retried && (
              <p role="status">El recorrido sigue sin estar disponible en esta demostración.</p>
            )}
            {availablePhotos.length > 0 && (
              <div className="listing-tour-preview" aria-hidden="true">
                {availablePhotos.slice(0, 3).map((item) => (
                  <Image key={item.src} src={item.src} alt="" ratio="4 / 3" />
                ))}
              </div>
            )}
            <Button
              full
              onClick={() => {
                setSection('Fotos')
                setDialog(null)
              }}
            >
              Ver fotos
            </Button>
            <Button full variant="soft" onClick={() => setRetried(true)}>
              Reintentar
            </Button>
            <Button full variant="link" onClick={() => setDialog('tour-loading')}>
              Simular carga del recorrido
            </Button>
            <Button full variant="link" onClick={() => setDialog('tour-guide')}>
              Cómo explorar las fotos
            </Button>
          </>
        )}
        {dialog === 'tour-guide' && (
          <>
            <p>
              El recorrido 360° no está disponible en este ejemplo. La galería ofrece fotos fijas.
            </p>
            <p>
              Elige una miniatura para ampliar una foto y usa los botones de anterior y siguiente.
              Pulsa Escape para cerrar.
            </p>
            {availablePhotos.length > 0 && (
              <Button full variant="soft" onClick={() => setDialog('tour-demo')}>
                Ver ambientes de ejemplo
              </Button>
            )}
            <Button
              full
              onClick={() => {
                setSection('Fotos')
                setDialog(null)
              }}
            >
              Ver fotos
            </Button>
            <Button full variant="link" onClick={() => setDialog('tour')}>
              Volver al estado del recorrido
            </Button>
          </>
        )}
        {dialog === 'tour-demo' && availablePhotos.length > 0 && (
          <>
            <p>Estas son fotos fijas de ejemplo, no un panorama 360°.</p>
            <Image
              src={availablePhotos[photo].src}
              alt={availablePhotos[photo].label}
              ratio="4 / 3"
            />
            <p aria-live="polite">
              {availablePhotos[photo].label} · {photo + 1} de {availablePhotos.length}
            </p>
            <Button
              variant="soft"
              aria-pressed={narration}
              onClick={() => setNarration(!narration)}
            >
              {narration ? 'Ocultar descripción' : 'Mostrar descripción'}
            </Button>
            {narration && (
              <p role="status">{availablePhotos[photo].description} No se reproduce audio.</p>
            )}
            <Button
              variant="soft"
              onClick={() =>
                setPhoto((photo + availablePhotos.length - 1) % availablePhotos.length)
              }
            >
              Anterior
            </Button>
            <Button variant="soft" onClick={() => setPhoto((photo + 1) % availablePhotos.length)}>
              Siguiente
            </Button>
            <Button full variant="link" onClick={() => setDialog('tour-guide')}>
              Volver a la guía
            </Button>
          </>
        )}
        {dialog === 'tour-loading' && (
          <>
            {availablePhotos.length > 0 && (
              <div className="listing-tour-loading-photo">
                <Image src={availablePhotos[photo].src} alt="" ratio="16 / 7" />
                <strong>{display.title}</strong>
              </div>
            )}
            <p role="status">Carga ilustrativa del recorrido: no se está descargando contenido.</p>
            <progress
              className="listing-tour-progress"
              value={65}
              max={100}
              aria-label="Progreso de ejemplo"
            >
              65 %
            </progress>
            <Button full onClick={() => setDialog('tour')}>
              Ver resultado de ejemplo
            </Button>
            <Button
              full
              variant="link"
              onClick={() => {
                setSection('Fotos')
                setDialog(null)
              }}
            >
              Ver fotos
            </Button>
          </>
        )}
        {dialog === 'visit' && (
          <>
            <p>La agenda real no está integrada. No se ha enviado ninguna solicitud.</p>
            {!preview && (
              <p>
                <a href={`/espacios/${listing.id}/visita`}>
                  Explorar solicitud de visita de ejemplo
                </a>
              </p>
            )}
          </>
        )}
        {dialog === 'share' && (
          <>
            {propertySummary}
            <p>
              Opciones de ejemplo para {display.title}. No se envían ni se copian enlaces reales.
            </p>
            <Button full variant="soft" icon="qr" onClick={() => setDialog('shareqr')}>
              Ver código QR ilustrativo
            </Button>
            <Button full variant="soft" icon="copy" onClick={() => setDialog('sharecopy')}>
              Simular copia de enlace
            </Button>
            <Button full variant="soft" icon="contact" onClick={() => setDialog('sharemessage')}>
              Ver mensaje de ejemplo
            </Button>
          </>
        )}
        {dialog === 'shareqr' && (
          <>
            {propertySummary}
            <div className="listing-illustrative-qr" aria-hidden="true">
              <Icon name="qr" size={32} />
            </div>
            <p>Este dibujo es ilustrativo y no se puede escanear.</p>
            {!preview && listing.id === 'casa-grau' && (
              <p>
                <a href="/q/casa-grau-ejemplo">Abrir acceso de ejemplo</a>
              </p>
            )}
            <Button full variant="link" onClick={() => setDialog('share')}>
              Volver a compartir
            </Button>
          </>
        )}
        {dialog === 'sharecopy' && (
          <>
            {propertySummary}
            <p className="listing-saved-notice" role="status">
              Copia simulada: no se modificó el portapapeles.
            </p>
            <Button full variant="link" onClick={() => setDialog('share')}>
              Volver a compartir
            </Button>
          </>
        )}
        {dialog === 'sharemessage' && (
          <>
            {propertySummary}
            <p>
              Ejemplo de mensaje: «Mira {display.title}, en {listing.district}».
            </p>
            <p>No se ha abierto ninguna aplicación ni enviado un mensaje.</p>
            <Button full variant="link" onClick={() => setDialog('share')}>
              Volver a compartir
            </Button>
          </>
        )}
        {dialog === 'details' && (
          <>
            {availablePhotos.length > 0 && (
              <div className="listing-detail-panel-photos" aria-label="Fotos de ejemplo">
                {availablePhotos.slice(0, 3).map((item) => (
                  <Image key={item.src} src={item.src} alt="" ratio="4 / 3" />
                ))}
              </div>
            )}
            <h3>Sobre el espacio</h3>
            <p>
              {listing.district} · {listing.bedrooms}{' '}
              {listing.bedrooms === 1 ? 'dormitorio' : 'dormitorios'} · {listing.area} m²
            </p>
            <p>Información de ejemplo, sujeta a confirmación.</p>
            <ListRow leading="payments" title="Precio y gastos" onOpen={() => setDialog('costs')} />
            <ListRow
              leading="file"
              title="Condiciones del alquiler"
              onOpen={() => setDialog('terms')}
            />
            <ListRow
              leading="doorOpen"
              title="Acceso al edificio"
              onOpen={() => setDialog('access')}
            />
            <ListRow
              leading="calendar"
              title="Disponibilidad"
              onOpen={() => setDialog('availability')}
            />
            <ListRow
              leading="menu"
              title="Opciones del anuncio"
              onOpen={() => setDialog('options')}
            />
            <Button full icon="calendar" onClick={() => setDialog('visit')}>
              Agendar visita
            </Button>
          </>
        )}
        {dialog === 'options' && (
          <>
            {propertySummary}
            <ListRow leading="share" title="Compartir ejemplo" onOpen={() => setDialog('share')} />
            {!preview && (
              <ListRow
                leading="favorite"
                title={saved ? 'Quitar de guardados' : 'Guardar'}
                onOpen={() => savedListings.toggle(listing.id)}
              />
            )}
            {!preview && (
              <a className="listing-option-link" href="/guardados">
                <Icon name="table" /> Comparar espacios guardados <Icon name="chevronRight" />
              </a>
            )}
            {!preview && (
              <a className="listing-option-link" href="/alertas">
                <Icon name="notifications" /> Crear alerta de ejemplo <Icon name="chevronRight" />
              </a>
            )}
            {!preview && listing.id === 'casa-grau' && (
              <a className="listing-option-link" href="/espacios/casa-grau/reportar">
                <Icon name="flag" /> Reportar anuncio de ejemplo <Icon name="chevronRight" />
              </a>
            )}
            <Button full variant="link" onClick={() => setDialog('details')}>
              Volver a detalles
            </Button>
          </>
        )}
        {dialog === 'costs' && (
          <>
            {propertySummary}
            <div className="listing-cost-monthly">
              <span>Alquiler mensual</span>
              <strong>{money(display.rentCents)}</strong>
            </div>
            {!preview && listing.exampleCosts && (
              <dl className="listing-example-rows">
                <div>
                  <dt>Primer mes de ejemplo</dt>
                  <dd>{money(listing.exampleCosts.firstMonthCents)}</dd>
                </div>
                <div>
                  <dt>Garantía de ejemplo</dt>
                  <dd>{money(listing.exampleCosts.guaranteeCents)}</dd>
                </div>
              </dl>
            )}
            {!preview && (
              <div className="listing-cost-entry">
                <span>Ingreso de ejemplo</span>
                <strong>{money(listing.entryCents)}</strong>
              </div>
            )}
            {!preview && listing.exampleCosts && (
              <ul className="listing-example-services" aria-label="Servicios de ejemplo">
                {listing.exampleCosts.services.map((service) => (
                  <li key={service}>{service}</li>
                ))}
              </ul>
            )}
            <p className="listing-cost-note">
              Los gastos y las condiciones reales requieren confirmación.
            </p>
            <div className="listing-cost-actions">
              <Button full onClick={() => setDialog('terms')}>
                Ver condiciones
              </Button>
              {!preview && (
                <a className="listing-option-link" href={`/espacios/${listing.id}/visita`}>
                  Agendar visita de ejemplo
                </a>
              )}
              <Button
                full
                variant="soft"
                onClick={() => {
                  dialogReturnFocus.current = locationTab.current
                  setDialog(null)
                  setSection('Ubicación')
                }}
              >
                Ver ubicación aproximada
              </Button>
            </div>
          </>
        )}
        {dialog === 'terms' && (
          <>
            {propertySummary}
            <p>
              Las condiciones que se muestran son ilustrativas y deben confirmarse antes de
              alquilar.
            </p>
            {!preview && listing.exampleTerms && (
              <dl className="listing-example-rows" aria-label="Condiciones de ejemplo">
                {listing.exampleTerms.map((term) => (
                  <div key={term.label}>
                    <dt>{term.label}</dt>
                    <dd>{term.value}</dd>
                  </div>
                ))}
              </dl>
            )}
            <ListRow leading="file" title="Requisitos" onOpen={() => setDialog('requirements')} />
            {!preview && listing.id === 'casa-grau' && (
              <p>
                <a href="/contacto">Consultar por mascotas · ejemplo</a>
              </p>
            )}
            <Button full variant="soft" onClick={() => setDialog('visit')}>
              Consultar disponibilidad
            </Button>
          </>
        )}
        {dialog === 'requirements' && (
          <>
            {propertySummary}
            <p>Estos requisitos son ejemplos y deben confirmarse con el administrador.</p>
            <ul className="listing-requirements">
              <li>Documento de identidad</li>
              <li>Sustento de ingresos</li>
              <li>Firma del contrato</li>
            </ul>
            {!preview && listing.id === 'casa-grau' && (
              <p>
                <a href="/contacto">Consultar requisitos · ejemplo</a>
              </p>
            )}
            <Button full variant="soft" onClick={() => setDialog('terms')}>
              Volver a condiciones
            </Button>
          </>
        )}
        {dialog === 'access' && (
          <>
            <p>Los detalles de acceso aún no están disponibles en esta demostración.</p>
            <dl className="listing-example-rows" aria-label="Información del acceso">
              <div>
                <dt>Ascensor</dt>
                <dd>Por confirmar</dd>
              </div>
              <div>
                <dt>Rampa de ingreso</dt>
                <dd>Por confirmar</dd>
              </div>
              <div>
                <dt>Ancho de puertas</dt>
                <dd>Por confirmar</dd>
              </div>
            </dl>
            {!preview && listing.id === 'casa-grau' && (
              <p>
                <a href="/contacto">Preguntar por el acceso · ejemplo</a>
              </p>
            )}
            <Button
              full
              variant="soft"
              onClick={() => {
                setDialog(null)
                setSection('Ubicación')
              }}
            >
              Ver ubicación aproximada
            </Button>
          </>
        )}
        {dialog === 'availability' && (
          <>
            {propertySummary}
            <p>La disponibilidad y los horarios reales requieren integración con la agenda.</p>
            {!preview && (
              <p>
                <a href={`/espacios/${listing.id}/visita`}>Elegir horario de ejemplo</a>
              </p>
            )}
            <Button full variant="soft" onClick={() => setDialog('visit')}>
              Agendar visita
            </Button>
          </>
        )}
        {dialog === 'surroundings' && (
          <>
            <p>
              {listing.district}, Lima. No se muestran lugares, rutas ni distancias reales en esta
              demostración.
            </p>
            {!preview && (
              <p>
                <a href={`/mapa?espacio=${encodeURIComponent(listing.id)}`}>Ver esquema de zonas</a>
              </p>
            )}
            {!preview && listing.id === 'casa-grau' && (
              <p>
                <a href="/contacto">Consultar · ejemplo</a>
              </p>
            )}
            <Button full variant="link" onClick={() => setDialog(null)}>
              Volver a ubicación
            </Button>
          </>
        )}
      </Overlay>
    </VisitorThemeScope>
  )
}
