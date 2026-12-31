'use client'

import { useState } from 'react'
import { Button, DiscardPrompt, Overlay } from '../../../shared/ui'
import './contact-visitor.css'

export function ContactVisitor({ open, onDismiss }: { open: boolean; onDismiss: () => void }) {
  const [message, setMessage] = useState('')
  const [discard, setDiscard] = useState(false)
  const [channel, setChannel] = useState('WhatsApp')
  function dismiss() {
    if (message.trim()) setDiscard(true)
    else onDismiss()
  }
  return (
    <Overlay
      title="Contactar al visitante de ejemplo"
      open={open}
      onDismiss={dismiss}
      className="visitor-contact"
    >
      <div className="visitor-contact-summary">
        <strong>Valeria Paz · Casa Grau</strong>
        <p>Visita ficticia</p>
      </div>
      <fieldset>
        <legend>Canal de ejemplo</legend>
        {['Llamada', 'WhatsApp', 'Correo'].map((item) => (
          <label key={item}>
            <input
              type="radio"
              name="visitor-channel"
              checked={channel === item}
              onChange={() => setChannel(item)}
            />
            {item}
          </label>
        ))}
      </fieldset>
      <label htmlFor="visitor-message">Mensaje de ejemplo</label>
      <textarea
        id="visitor-message"
        rows={4}
        value={message}
        onChange={(event) => setMessage(event.target.value)}
      />
      <p>No se llamará, abrirá una aplicación ni se enviará un mensaje.</p>
      <Button full variant="link" onClick={dismiss}>
        Volver
      </Button>
      {discard && (
        <DiscardPrompt
          title="Descartar mensaje"
          description="Si sales perderás el mensaje de ejemplo."
          discardLabel="Descartar mensaje"
          keepLabel="Seguir editando"
          onDiscard={() => {
            setMessage('')
            setDiscard(false)
            onDismiss()
          }}
          onKeep={() => setDiscard(false)}
        />
      )}
    </Overlay>
  )
}
