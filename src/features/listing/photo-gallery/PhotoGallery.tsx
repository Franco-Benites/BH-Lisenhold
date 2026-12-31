'use client'

import { useEffect, useRef, useState } from 'react'
import { type DemoListing } from '../../../entities/listing/demo'
import { casaGrauPhotos } from '../../../entities/listing/photos'
import { Button, Image, Overlay } from '../../../shared/ui'
import { VisitorThemeScope } from '../../../entities/visitor/preferences'
import '../listing-detail/listing-detail.css'
import './photo-gallery.css'

export function PhotoGallery({ listing }: { listing: DemoListing }) {
  const [category, setCategory] = useState('Todas')
  const [active, setActive] = useState<number | null>(null)
  const [zoom, setZoom] = useState(false)
  const [missing, setMissing] = useState<string | null>(null)
  const missingMessage = useRef<HTMLParagraphElement>(null)
  const viewerImage = useRef<HTMLDivElement>(null)
  const allPhotosFilter = useRef<HTMLButtonElement>(null)
  const movingBetweenPhotos = useRef(false)
  const photos = listing.id === 'casa-grau' ? casaGrauPhotos : []
  const unavailable =
    listing.id === 'casa-grau'
      ? [
          { label: 'Segundo dormitorio', category: 'Dormitorios' },
          { label: 'Baño', category: 'Baño' },
          { label: 'Vista al mar', category: 'Exteriores' },
          { label: 'Fachada', category: 'Exteriores' },
        ]
      : [
          {
            label:
              listing.id === 'minidepa' ? 'Cocina del minidepa' : 'Escritorio de la habitación',
            category: 'Todas',
          },
        ]
  const visible = photos
    .map((item, index) => ({ ...item, index }))
    .filter((item) => category === 'Todas' || item.category === category)
  const missingIndex = unavailable.findIndex((item) => item.label === missing)

  useEffect(() => {
    if (!movingBetweenPhotos.current) return
    if (missing !== null) missingMessage.current?.focus()
    else if (active !== null) viewerImage.current?.focus()
    movingBetweenPhotos.current = false
  }, [active, missing])

  function showMissing(label: string) {
    movingBetweenPhotos.current = true
    setActive(null)
    setMissing(label)
    setZoom(false)
  }

  function returnToLastPhoto() {
    movingBetweenPhotos.current = true
    setMissing(null)
    setActive(photos.length - 1)
  }

  return (
    <VisitorThemeScope className="listing-page">
      <header className="listing-header">
        <a className="listing-brand" href="/catalogo">
          BH-Lisenhold
        </a>
        <span>Datos de ejemplo</span>
        <a href={`/espacios/${listing.id}`}>Volver a la ficha</a>
      </header>
      <main className="listing-main gallery-page">
        <h1>Fotos de {listing.name}</h1>
        {photos.length ? (
          <>
            <p>Cuatro fotografías de ejemplo disponibles.</p>
            <div className="catalog-filters" role="group" aria-label="Filtrar fotos">
              {['Todas', 'Sala', 'Cocina', 'Dormitorios', 'Exteriores'].map((item) => (
                <button
                  key={item}
                  type="button"
                  ref={item === 'Todas' ? allPhotosFilter : undefined}
                  aria-pressed={category === item}
                  onClick={() => setCategory(item)}
                >
                  {item}
                </button>
              ))}
            </div>
            <div className="gallery-grid">
              {visible.map((item) => (
                <button
                  key={item.src}
                  type="button"
                  aria-label={`Abrir ${item.label}`}
                  onClick={() => {
                    setZoom(false)
                    setActive(item.index)
                  }}
                >
                  <Image src={item.src} alt="" ratio="4 / 3" />
                  <span>{item.shortLabel}</span>
                </button>
              ))}
              {unavailable
                .filter((item) => category === 'Todas' || item.category === category)
                .map((item) => (
                  <button
                    key={item.label}
                    type="button"
                    className="gallery-unavailable"
                    onClick={() => setMissing(item.label)}
                  >
                    {item.label} · Foto no disponible
                  </button>
                ))}
            </div>
            {category !== 'Todas' && (
              <div className="gallery-filter-summary">
                <p>
                  {visible.length} {visible.length === 1 ? 'foto disponible' : 'fotos disponibles'}{' '}
                  en {category.toLocaleLowerCase('es-PE')}.
                </p>
                <Button
                  variant="soft"
                  onClick={() => {
                    setCategory('Todas')
                    allPhotosFilter.current?.focus()
                  }}
                >
                  Ver todas las fotos
                </Button>
              </div>
            )}
          </>
        ) : (
          <>
            <p>No hay fotografías de ejemplo para este espacio.</p>
            <Button variant="soft" onClick={() => setMissing(unavailable[0].label)}>
              Ver {unavailable[0].label}
            </Button>
          </>
        )}
        <p>
          <a href={`/espacios/${listing.id}`}>Volver a la ficha</a>
        </p>
      </main>
      <Overlay
        title={
          active === null
            ? (missing ?? 'Foto no disponible')
            : `${photos[active].label} · ${active + 1} de ${photos.length}`
        }
        open={active !== null || missing !== null}
        onDismiss={() => {
          setActive(null)
          setMissing(null)
        }}
        className={active !== null ? 'gallery-lightbox' : ''}
      >
        {active !== null && (
          <div className="gallery-viewer">
            <div
              ref={viewerImage}
              className="gallery-image"
              data-zoom={zoom}
              role="region"
              aria-label={zoom ? 'Foto ampliada desplazable' : 'Fotografía seleccionada'}
              tabIndex={zoom ? 0 : -1}
            >
              <Image
                src={photos[active].src}
                alt={photos[active].label}
                ratio="4 / 3"
                fit="contain"
              />
            </div>
            <p className="listing-photo-description gallery-photo-description">
              {photos[active].description}
            </p>
            <div className="gallery-controls">
              <Button
                variant="soft"
                disabled={active === 0}
                onClick={() => {
                  setActive(active - 1)
                  setZoom(false)
                }}
              >
                Foto anterior
              </Button>
              <Button variant="soft" onClick={() => setZoom(!zoom)}>
                {zoom ? 'Reducir foto' : 'Ampliar foto'}
              </Button>
              <Button
                variant="soft"
                disabled={active === photos.length - 1 && unavailable.length === 0}
                onClick={() => {
                  if (active === photos.length - 1) showMissing(unavailable[0].label)
                  else {
                    setActive(active + 1)
                    setZoom(false)
                  }
                }}
              >
                Foto siguiente
              </Button>
            </div>
            <div className="gallery-thumbnails" role="group" aria-label="Elegir otra foto">
              {photos.map((item, index) => (
                <button
                  type="button"
                  key={item.src}
                  aria-label={`Ver ${item.label}`}
                  aria-pressed={active === index}
                  onClick={() => {
                    setActive(index)
                    setZoom(false)
                  }}
                >
                  <Image src={item.src} alt="" ratio="4 / 3" />
                </button>
              ))}
            </div>
          </div>
        )}
        {missing !== null && (
          <>
            <p ref={missingMessage} tabIndex={-1}>
              No hay una fotografía autorizada de {missing.toLocaleLowerCase('es-PE')} en esta
              demostración.
            </p>
            {photos.length > 0 && missingIndex >= 0 && (
              <div className="gallery-missing-controls">
                <Button
                  variant="soft"
                  onClick={() => {
                    if (missingIndex === 0) returnToLastPhoto()
                    else showMissing(unavailable[missingIndex - 1].label)
                  }}
                >
                  Foto anterior
                </Button>
                <Button
                  variant="soft"
                  disabled={missingIndex === unavailable.length - 1}
                  onClick={() => showMissing(unavailable[missingIndex + 1].label)}
                >
                  Foto siguiente
                </Button>
              </div>
            )}
            <Button full onClick={() => setMissing(null)}>
              Volver a la galería
            </Button>
          </>
        )}
      </Overlay>
    </VisitorThemeScope>
  )
}
