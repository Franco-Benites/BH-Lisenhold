'use client'

import { useState } from 'react'
import { Button, DiscardPrompt, Overlay } from '../../../shared/ui'
import '../../../shared/ui/example-form.css'
import './express-interest.css'

export function ExpressInterest({ open, onDismiss }: { open: boolean; onDismiss: () => void }) {
  const [message, setMessage] = useState('')
  const [discard, setDiscard] = useState(false)
  const [next, setNext] = useState(false)
  function dismiss() {
    setNext(false)
    if (message.trim()) setDiscard(true)
    else onDismiss()
  }
  return (
    <Overlay
      title="Interés por alquilar · ejemplo"
      open={open}
      onDismiss={dismiss}
      className="interest-demo"
    >
      <div className="alert-summary">
        <strong>Casa Grau</strong>
        <p>Barranco · S/ 1,800 al mes</p>
      </div>
      <label htmlFor="interest-message">Mensaje de ejemplo</label>
      <textarea
        id="interest-message"
        rows={4}
        value={message}
        onChange={(event) => setMessage(event.target.value)}
      />
      <p>
        El mensaje no se enviará. Este ejemplo no comprueba disponibilidad ni inicia un alquiler.
      </p>
      <Button
        full
        variant="soft"
        onClick={() => {
          if (message.trim()) {
            setNext(true)
            setDiscard(true)
          } else window.location.assign('/espacios/casa-grau#requisitos')
        }}
      >
        Ver ficha y requisitos de ejemplo
      </Button>
      <Button full variant="link" onClick={dismiss}>
        Volver al historial
      </Button>
      {discard && (
        <DiscardPrompt
          title="Descartar mensaje de interés"
          description="Si sales perderás el texto de ejemplo."
          discardLabel="Descartar texto"
          keepLabel="Seguir editando"
          onDiscard={() => {
            setMessage('')
            setDiscard(false)
            if (next) window.location.assign('/espacios/casa-grau#requisitos')
            else onDismiss()
            setNext(false)
          }}
          onKeep={() => {
            setDiscard(false)
            setNext(false)
          }}
        />
      )}
    </Overlay>
  )
}
