'use client'

import { useEffect, useRef, useState } from 'react'
import { Button, Image, Overlay } from '../../../shared/ui'
import '../../../shared/ui/example-form.css'
import './join-video-visit.css'

export function JoinVideoVisit({ onBack }: { onBack: () => void }) {
  const [prepare, setPrepare] = useState(false)
  const [microphone, setMicrophone] = useState(false)
  const [camera, setCamera] = useState(false)
  const heading = useRef<HTMLHeadingElement>(null)
  useEffect(() => {
    heading.current?.focus()
  }, [])
  return (
    <section className="inquiry-panel">
      <h1 ref={heading} tabIndex={-1}>
        Videollamada de ejemplo
      </h1>
      <Image src="/casa-grau/sala.webp" alt="Sala de Casa Grau de ejemplo" ratio="16 / 9" />
      <div className="alert-summary">
        <strong>Casa Grau · Visita virtual de ejemplo</strong>
        <p>10 de julio de 2027 · 12:00 p. m. · Hora de Lima</p>
      </div>
      <p>No existe una llamada confirmada ni un enlace privado en esta demostración.</p>
      <Button full onClick={() => setPrepare(true)}>
        Preparar videollamada de ejemplo
      </Button>
      <Button full variant="link" onClick={onBack}>
        Volver a mis visitas
      </Button>
      <Overlay
        title="Antes de entrar · ejemplo"
        open={prepare}
        onDismiss={() => setPrepare(false)}
        className="video-demo-overlay"
      >
        <p>
          Las opciones son ilustrativas. No se accede a la cámara, el micrófono ni al audio del
          dispositivo.
        </p>
        <label>
          <input
            type="checkbox"
            checked={microphone}
            onChange={(event) => setMicrophone(event.target.checked)}
          />{' '}
          Micrófono de ejemplo
        </label>
        <label>
          <input
            type="checkbox"
            checked={camera}
            onChange={(event) => setCamera(event.target.checked)}
          />{' '}
          Cámara de ejemplo
        </label>
        <p>No se abrirá una videollamada.</p>
        <Button full onClick={() => setPrepare(false)}>
          Volver al ejemplo
        </Button>
      </Overlay>
    </section>
  )
}
