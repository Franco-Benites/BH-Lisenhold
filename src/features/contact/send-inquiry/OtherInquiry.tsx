'use client'

import { useState } from 'react'
import { demoListings, type DemoListing } from '../../../entities/listing/demo'
import { Button, DiscardPrompt, Overlay } from '../../../shared/ui'
import { money } from '../../../shared/utils/money'
import '../../../shared/ui/example-form.css'
import './other-inquiry.css'

export function OtherInquiry() {
  const [listing, setListing] = useState<DemoListing | null>(null)
  const [message, setMessage] = useState('')
  const [confirmDiscard, setConfirmDiscard] = useState(false)
  const [nextPath, setNextPath] = useState('')
  function open(item: DemoListing) {
    setMessage('')
    setListing(item)
  }
  function dismiss() {
    setNextPath('')
    if (message.trim()) setConfirmDiscard(true)
    else setListing(null)
  }
  return (
    <section className="inquiry-panel" aria-labelledby="other-contact-title">
      <h1 id="other-contact-title">Contactar por otro espacio</h1>
      <p>
        Selecciona un espacio de ejemplo. No se enviarán mensajes ni se consultará disponibilidad
        real.
      </p>
      {demoListings
        .filter((item) => item.id !== 'casa-grau')
        .map((item) => (
          <div className="other-inquiry-card" key={item.id}>
            <strong>{item.name}</strong>
            <p>
              {item.district} · {money(item.rentCents)} al mes
            </p>
            <Button full variant="soft" onClick={() => open(item)}>
              Consultar por {item.name}
            </Button>
          </div>
        ))}
      <a href="/catalogo">Volver al catálogo</a>
      <Overlay
        open={listing !== null}
        title={listing ? `Consultar por ${listing.name}` : 'Consulta de ejemplo'}
        onDismiss={dismiss}
        className="contact-overlay"
      >
        {listing && (
          <>
            <div className="alert-summary">
              <strong>{listing.name}</strong>
              <p>
                {listing.district} · {money(listing.rentCents)} al mes
              </p>
            </div>
            <label htmlFor="other-message">Mensaje de ejemplo</label>
            <textarea
              id="other-message"
              rows={4}
              value={message}
              onChange={(event) => setMessage(event.target.value)}
            />
            <p>No se abrirá WhatsApp ni se enviará este texto.</p>
            <Button
              full
              variant="soft"
              onClick={() => {
                const destination = `/espacios/${listing.id}/visita`
                if (message.trim()) {
                  setNextPath(destination)
                  setConfirmDiscard(true)
                } else window.location.assign(destination)
              }}
            >
              Explorar una visita de ejemplo
            </Button>
            <Button full variant="link" onClick={dismiss}>
              Volver a los espacios
            </Button>
            {confirmDiscard && (
              <DiscardPrompt
                title="Descartar mensaje"
                description="Si sales perderás el texto de ejemplo."
                discardLabel="Descartar texto"
                keepLabel="Seguir editando"
                onDiscard={() => {
                  setMessage('')
                  setConfirmDiscard(false)
                  setListing(null)
                  if (nextPath) window.location.assign(nextPath)
                  setNextPath('')
                }}
                onKeep={() => {
                  setConfirmDiscard(false)
                  setNextPath('')
                }}
              />
            )}
          </>
        )}
      </Overlay>
    </section>
  )
}
