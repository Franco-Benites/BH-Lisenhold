'use client'

import { useEffect, useRef, useState, type MouseEvent } from 'react'
import { demoListings } from '../../../entities/listing/demo'
import { VisitorThemeScope } from '../../../entities/visitor/preferences'
import { ScheduleVisit } from '../../../features/visit/schedule-visit/ScheduleVisit'
import { Button, Image, Overlay } from '../../../shared/ui'
import '../../../features/listing/listing-detail/listing-detail.css'
import './contact-page.css'

export function VisitPage({ id }: { id: string }) {
  const [dirty, setDirty] = useState(false)
  const [exitHref, setExitHref] = useState<string | null>(null)
  const confirmedExit = useRef(false)
  const listing = demoListings.find((item) => item.id === id)
  useEffect(() => {
    if (!dirty) return
    const onBeforeUnload = (event: BeforeUnloadEvent) => {
      if (confirmedExit.current) return
      event.preventDefault()
      event.returnValue = ''
    }
    window.addEventListener('beforeunload', onBeforeUnload)
    return () => window.removeEventListener('beforeunload', onBeforeUnload)
  }, [dirty])
  function requestExit(href: string) {
    if (!dirty) return false
    setExitHref(href)
    return true
  }
  function guardLink(event: MouseEvent<HTMLAnchorElement>, href: string) {
    if (
      !event.defaultPrevented &&
      event.button === 0 &&
      !event.metaKey &&
      !event.ctrlKey &&
      !event.shiftKey &&
      !event.altKey &&
      requestExit(href)
    )
      event.preventDefault()
  }
  if (!listing)
    return (
      <p>
        Espacio de ejemplo no encontrado. <a href="/catalogo">Volver al catálogo</a>
      </p>
    )
  return (
    <VisitorThemeScope className="listing-page">
      <header className="listing-header">
        <a
          className="listing-brand"
          href="/catalogo"
          onClick={(event) => guardLink(event, '/catalogo')}
        >
          BH-Lisenhold
        </a>
        <span>Datos de ejemplo</span>
        <a
          href={`/espacios/${listing.id}`}
          onClick={(event) => guardLink(event, `/espacios/${listing.id}`)}
        >
          Volver al anuncio
        </a>
      </header>
      <main className="contact-layout">
        <aside
          className={`contact-context contact-context--visit${listing.photo ? ' has-photo' : ''}`}
          aria-label="Espacio de ejemplo"
        >
          {listing.photo && (
            <Image src={listing.photo} alt={`Imagen de ${listing.name}`} ratio="16 / 9" />
          )}
          {!listing.photo && (
            <div className="catalog-no-photo">Sin fotos de ejemplo para este espacio.</div>
          )}
          {listing.id === 'casa-grau' && (
            <div className="contact-context-photos" aria-hidden="true">
              {['sala', 'cocina', 'dormitorio', 'balcon'].map((photo) => (
                <Image key={photo} src={`/casa-grau/${photo}.webp`} alt="" ratio="4 / 3" />
              ))}
            </div>
          )}
          <h2>{listing.name}</h2>
          <p>{listing.district}</p>
        </aside>
        <ScheduleVisit listing={listing} onDraftChange={setDirty} onRequestExit={requestExit} />
      </main>
      <Overlay
        title="Descartar solicitud de ejemplo"
        open={exitHref !== null}
        onDismiss={() => setExitHref(null)}
      >
        <p>Si sales, perderás los datos escritos y la selección de esta demostración.</p>
        <Button
          full
          variant="destructive"
          onClick={() => {
            if (!exitHref) return
            confirmedExit.current = true
            window.location.assign(exitHref)
          }}
        >
          Descartar y salir
        </Button>
        <Button full variant="link" onClick={() => setExitHref(null)}>
          Seguir editando
        </Button>
      </Overlay>
    </VisitorThemeScope>
  )
}
