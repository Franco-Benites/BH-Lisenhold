'use client'

import { useEffect, useRef, useState, type FormEvent } from 'react'
import { demoListings } from '../../../entities/listing/demo'
import { Button, Icon, Image, ListRow, Overlay } from '../../../shared/ui'
import { money, parseCents } from '../../../shared/utils/money'
import '../../../shared/ui/example-form.css'
import './availability-alert.css'

type Step = 'form' | 'pending' | 'active' | 'empty' | 'notice'

export function AvailabilityAlert() {
  const [step, setStep] = useState<Step>('form')
  const [district, setDistrict] = useState('Barranco')
  const [space, setSpace] = useState('Departamento')
  const [budget, setBudget] = useState('1800')
  const [cents, setCents] = useState(180000)
  const [email, setEmail] = useState('')
  const [consent, setConsent] = useState(false)
  const [error, setError] = useState('')
  const [errorField, setErrorField] = useState('')
  const [enabled, setEnabled] = useState(true)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const heading = useRef<HTMLHeadingElement>(null)
  useEffect(() => {
    heading.current?.focus()
  }, [step])

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    let amount: number
    try {
      amount = parseCents(budget)
    } catch {
      setError('Escribe un presupuesto válido, por ejemplo 1800 o 1800.50.')
      setErrorField('budget')
      document.getElementById('alert-budget')?.focus()
      return
    }
    const emailInput = document.getElementById('alert-email') as HTMLInputElement | null
    if (!emailInput?.validity.valid) {
      setError('Escribe un correo completo.')
      setErrorField('email')
      emailInput?.focus()
      return
    }
    if (!consent) {
      setError('Confirma que deseas continuar con el ejemplo.')
      setErrorField('consent')
      document.getElementById('alert-consent')?.focus()
      return
    }
    setCents(amount)
    setEmail('')
    setError('')
    setErrorField('')
    setStep('pending')
  }

  const summary = (
    <div className="alert-summary">
      <strong>{space}</strong>
      <p>
        {district} · Hasta {money(cents)} mensuales
      </p>
    </div>
  )
  return (
    <section className="inquiry-panel alert-demo" aria-labelledby="alert-heading">
      <h1 id="alert-heading" ref={heading} tabIndex={-1}>
        {step === 'form'
          ? 'Crear alerta de ejemplo'
          : step === 'pending'
            ? 'Confirma tu alerta de ejemplo'
            : step === 'notice'
              ? 'Aviso de ejemplo'
              : 'Mis alertas de ejemplo'}
      </h1>
      <p>
        Simulación temporal: no se envían correos, no se activa ninguna alerta real y no se verifica
        disponibilidad.
      </p>
      {step === 'form' && (
        <form onSubmit={submit} noValidate>
          <label htmlFor="alert-district">Distrito</label>
          <select
            id="alert-district"
            value={district}
            onChange={(e) => setDistrict(e.target.value)}
          >
            <option>Barranco</option>
            <option>San Miguel</option>
            <option>Miraflores</option>
          </select>
          <label htmlFor="alert-space">Espacio</label>
          <select id="alert-space" value={space} onChange={(e) => setSpace(e.target.value)}>
            <option>Departamento</option>
            <option>Minidepartamento</option>
            <option>Habitación</option>
          </select>
          <label htmlFor="alert-budget">Presupuesto mensual en soles</label>
          <input
            id="alert-budget"
            inputMode="decimal"
            value={budget}
            aria-invalid={errorField === 'budget' || undefined}
            aria-describedby={errorField === 'budget' ? 'alert-error' : undefined}
            onChange={(e) => {
              setBudget(e.target.value)
              if (errorField === 'budget') {
                try {
                  parseCents(e.target.value)
                  setError('')
                  setErrorField('')
                } catch {}
              }
            }}
            required
          />
          <label htmlFor="alert-email">Correo (obligatorio)</label>
          <input
            id="alert-email"
            type="email"
            autoComplete="email"
            required
            value={email}
            aria-invalid={errorField === 'email' || undefined}
            aria-describedby={errorField === 'email' ? 'alert-error' : undefined}
            onChange={(e) => {
              setEmail(e.target.value)
              if (errorField === 'email' && e.target.validity.valid) {
                setError('')
                setErrorField('')
              }
            }}
          />
          <div className="inquiry-consent">
            <input
              id="alert-consent"
              type="checkbox"
              checked={consent}
              aria-invalid={errorField === 'consent' || undefined}
              aria-describedby={errorField === 'consent' ? 'alert-error' : undefined}
              onChange={(e) => {
                setConsent(e.target.checked)
                if (errorField === 'consent' && e.target.checked) {
                  setError('')
                  setErrorField('')
                }
              }}
              required
            />
            <label htmlFor="alert-consent">Quiero explorar los avisos de ejemplo.</label>
          </div>
          {error && (
            <p id="alert-error" className="inquiry-error" role="alert">
              {error}
            </p>
          )}
          <Button type="submit" full>
            Continuar con el ejemplo
          </Button>
        </form>
      )}
      {step === 'pending' && (
        <div className="alert-step">
          <Icon name="mail" size={32} />
          <h2>Confirmación simulada</h2>
          <p>No se envió ningún enlace. El correo se descartó al continuar.</p>
          {summary}
          <Button full onClick={() => setStep('active')}>
            Simular confirmación
          </Button>
          <Button full variant="link" onClick={() => setStep('form')}>
            Editar preferencias
          </Button>
        </div>
      )}
      {step === 'active' && (
        <>
          {summary}
          <div className="inquiry-consent">
            <input
              id="alert-enabled"
              type="checkbox"
              checked={enabled}
              onChange={(e) => setEnabled(e.target.checked)}
            />
            <label htmlFor="alert-enabled">
              Avisos de ejemplo {enabled ? 'activados' : 'pausados'}
            </label>
          </div>
          <ListRow leading="pencil" title="Editar preferencias" onOpen={() => setStep('form')} />
          <ListRow
            leading="bellOff"
            title="Eliminar alerta de ejemplo"
            onOpen={() => setConfirmDelete(true)}
          />
          <Button full variant="soft" onClick={() => setStep('notice')}>
            Ver aviso de ejemplo
          </Button>
          <p>
            <a href={`/catalogo?distrito=${encodeURIComponent(district)}`}>
              Ver catálogo de ejemplo
            </a>
          </p>
        </>
      )}
      {step === 'empty' && (
        <div className="alert-step">
          <Icon name="bellOff" size={32} />
          <h2>No hay alertas de ejemplo</h2>
          <Button full onClick={() => setStep('form')}>
            Crear alerta de ejemplo
          </Button>
          <a href="/catalogo">Volver al catálogo</a>
        </div>
      )}
      {step === 'notice' && (
        <div className="alert-step">
          <Image src="/casa-grau/sala.webp" alt="Sala de Casa Grau de ejemplo" ratio="16 / 9" />
          <h2>Casa Grau · Aviso ilustrativo</h2>
          <div className="alert-summary">
            <strong>{money(demoListings[0].rentCents)} al mes · ejemplo</strong>
            <p>Barranco</p>
          </div>
          <p>
            Este aviso es independiente de tus filtros, no indica disponibilidad real ni fue enviado
            por correo.
          </p>
          <a href="/espacios/casa-grau">Ver anuncio de ejemplo</a>
          <Button variant="link" onClick={() => setStep('active')}>
            Administrar alerta de ejemplo
          </Button>
        </div>
      )}
      <Overlay
        title="Eliminar alerta de ejemplo"
        open={confirmDelete}
        onDismiss={() => setConfirmDelete(false)}
      >
        {summary}
        <p>Solo se eliminará este estado temporal de la demostración.</p>
        <Button
          full
          variant="destructive"
          onClick={() => {
            setConfirmDelete(false)
            setStep('empty')
          }}
        >
          Eliminar alerta de ejemplo
        </Button>
        <Button full variant="link" onClick={() => setConfirmDelete(false)}>
          Conservar
        </Button>
      </Overlay>
    </section>
  )
}
