'use client'

import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Button, Icon } from '../../../shared/ui'
import '../../../shared/ui/example-form.css'

export function RecoverVisits() {
  const [step, setStep] = useState<'form' | 'done' | 'expired'>('form')
  const [email, setEmail] = useState('')
  const [error, setError] = useState(false)
  const heading = useRef<HTMLHeadingElement>(null)
  const input = useRef<HTMLInputElement>(null)
  useEffect(() => {
    heading.current?.focus()
  }, [step])

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!input.current?.validity.valid) {
      setError(true)
      input.current?.focus()
      return
    }
    setEmail('')
    setError(false)
    setStep('done')
  }
  return (
    <section className="inquiry-panel" aria-labelledby="recover-heading">
      <h1 id="recover-heading" ref={heading} tabIndex={-1}>
        {step === 'form'
          ? 'Encontrar una visita de ejemplo'
          : step === 'expired'
            ? 'Enlace vencido de ejemplo'
            : 'Recuperación simulada'}
      </h1>
      <p>Esta demostración no busca visitas, no envía correo ni genera enlaces de acceso.</p>
      {step === 'form' ? (
        <form noValidate onSubmit={submit}>
          <p className="alert-summary">
            Enlace privado · La recuperación real necesita un servicio seguro.
          </p>
          <label htmlFor="recover-email">Correo de ejemplo (obligatorio)</label>
          <input
            ref={input}
            id="recover-email"
            type="email"
            required
            value={email}
            autoComplete="email"
            aria-invalid={error || undefined}
            aria-describedby={error ? 'recover-error' : undefined}
            onChange={(event) => {
              setEmail(event.target.value)
              if (event.target.validity.valid) setError(false)
            }}
          />
          {error && (
            <p id="recover-error" className="inquiry-error">
              Escribe un correo completo para continuar con el ejemplo.
            </p>
          )}
          <Button full type="submit">
            Simular recuperación
          </Button>
          <Button
            full
            variant="link"
            onClick={() => {
              setEmail('')
              setStep('expired')
            }}
          >
            Ver enlace vencido de ejemplo
          </Button>
        </form>
      ) : step === 'expired' ? (
        <div className="alert-step">
          <Icon name="lockKeyhole" size={32} />
          <h2>Solicita un enlace nuevo</h2>
          <p>Este estado es ficticio y no modifica ninguna cita.</p>
          <Button full onClick={() => setStep('form')}>
            Volver a recuperación de ejemplo
          </Button>
          <a href="/contacto">Ver contacto de ejemplo</a>
        </div>
      ) : (
        <div className="alert-step" role="status">
          <Icon name="mail" size={32} />
          <h2>Ejemplo terminado</h2>
          <p>No se envió ningún correo ni se guardó la dirección ingresada.</p>
          <Button full variant="soft" onClick={() => setStep('form')}>
            Volver a intentar el ejemplo
          </Button>
          <a href="/mis-visitas">Ver visitas de ejemplo</a>
        </div>
      )}
    </section>
  )
}
