'use client'

import { useState } from 'react'
import { Button, DiscardPrompt, Icon, Image, ListRow, Overlay } from '../../../shared/ui'
import '../../../shared/ui/example-form.css'
import './contact-owner.css'

type Dialog = 'message' | 'phone' | 'alternative' | null

export function ContactOwner({ onInquiry }: { onInquiry: () => void }) {
  const [dialog, setDialog] = useState<Dialog>(null)
  const [message, setMessage] = useState('')
  const [discard, setDiscard] = useState(false)
  const [pendingInquiry, setPendingInquiry] = useState(false)
  function dismiss() {
    if ((dialog === 'message' || dialog === 'alternative') && message.trim()) setDiscard(true)
    else setDialog(null)
  }
  function openInquiry() {
    if (message.trim()) {
      setPendingInquiry(true)
      setDiscard(true)
      return
    }
    setDialog(null)
    onInquiry()
  }
  return (
    <section className="inquiry-panel contact-owner" aria-labelledby="contact-title">
      <h1 id="contact-title" tabIndex={-1}>
        Contacto
      </h1>
      <div className="contact-person">
        <span className="contact-person-avatar">
          <Icon name="user" size={32} />
        </span>
        <div>
          <h2>Diego Rojas</h2>
          <p>Administrador de Casa Grau · Ejemplo</p>
        </div>
      </div>
      <div className="inquiry-summary">
        <Image src="/casa-grau/sala.webp" alt="" ratio="1 / 1" />
        <div>
          <strong>Casa Grau</strong>
          <p>Barranco · S/ 1,800 al mes</p>
        </div>
      </div>
      <ListRow
        leading="contact"
        title="Escribir por WhatsApp"
        onOpen={() => setDialog('message')}
      />
      <ListRow leading="phone" title="Llamar por teléfono" onOpen={() => setDialog('phone')} />
      <ListRow leading="mail" title="Enviar consulta de ejemplo" onOpen={onInquiry} />
      <a className="contact-visit-link" href="/espacios/casa-grau/visita">
        <Icon name="calendarPlus" />
        <strong>Agendar visita de ejemplo</strong>
        <Icon name="chevronRight" />
      </a>
      <p className="contact-note">
        Esta demostración no envía mensajes ni muestra disponibilidad real.
      </p>
      <a className="contact-primary-link" href="/ayuda">
        Ver preguntas frecuentes
      </a>
      <p>
        <a href="/espacios/casa-grau">Volver al anuncio</a>
      </p>
      <Overlay
        open={dialog !== null}
        className="contact-overlay"
        title={
          dialog === 'message'
            ? 'Escribir a Diego'
            : dialog === 'phone'
              ? 'Llamar a Diego'
              : 'Otra forma de contacto'
        }
        onDismiss={dismiss}
        focusTitleOnChange
      >
        {dialog === 'message' && (
          <>
            <div className="inquiry-summary">
              <Image src="/casa-grau/sala.webp" alt="" ratio="1 / 1" />
              <div>
                <strong>Casa Grau</strong>
                <p>Barranco · S/ 1,800 al mes</p>
              </div>
            </div>
            <label htmlFor="contact-message">Mensaje de ejemplo para WhatsApp</label>
            <textarea
              id="contact-message"
              rows={4}
              value={message}
              onChange={(event) => setMessage(event.target.value)}
            />
            <p className="contact-note">
              No se abrirá WhatsApp ni se enviará este mensaje. El texto permanece solo en esta
              pantalla.
            </p>
            <Button
              full
              onClick={() => {
                setDiscard(false)
                setDialog('alternative')
              }}
            >
              Ver alternativa de ejemplo
            </Button>
            <Button full variant="link" onClick={dismiss}>
              Cancelar
            </Button>
          </>
        )}
        {dialog === 'phone' && (
          <>
            <div className="contact-person">
              <span className="contact-person-avatar">
                <Icon name="user" size={32} />
              </span>
              <div>
                <h2>Diego Rojas</h2>
                <p>Administrador de Casa Grau · Ejemplo</p>
              </div>
            </div>
            <p className="contact-note">
              Teléfono no disponible en esta demostración. No se abrirá ninguna aplicación de
              llamadas.
            </p>
            <Button full onClick={() => setDialog('alternative')}>
              Ver otra forma de contacto
            </Button>
            <Button full variant="link" onClick={() => setDialog(null)}>
              Volver
            </Button>
          </>
        )}
        {dialog === 'alternative' && (
          <>
            <div className="contact-alternative">
              <Icon name="contact" size={32} />
              <h2>Contacto de ejemplo</h2>
              <p>
                No se abrió ninguna aplicación externa. Puedes explorar el formulario de consulta
                sin enviar datos.
              </p>
            </div>
            <Button full icon="mail" onClick={openInquiry}>
              Enviar consulta de ejemplo
            </Button>
            <Button full variant="link" onClick={() => setDialog('message')}>
              Volver al mensaje
            </Button>
          </>
        )}
        {discard && (
          <DiscardPrompt
            title="Descartar mensaje"
            description="Si continúas, perderás el mensaje de ejemplo."
            discardLabel="Descartar mensaje"
            keepLabel="Conservar mensaje"
            onDiscard={() => {
              setMessage('')
              setDiscard(false)
              setDialog(null)
              if (pendingInquiry) onInquiry()
              setPendingInquiry(false)
            }}
            onKeep={() => {
              setDiscard(false)
              setPendingInquiry(false)
            }}
          />
        )}
      </Overlay>
    </section>
  )
}
