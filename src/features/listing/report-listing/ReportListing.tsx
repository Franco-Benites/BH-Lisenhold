'use client'

import { useEffect, useRef, useState } from 'react'
import { VisitorThemeScope } from '../../../entities/visitor/preferences'
import { demoListings } from '../../../entities/listing/demo'
import { Button, Icon, Image } from '../../../shared/ui'
import { money } from '../../../shared/utils/money'
import '../listing-detail/listing-detail.css'
import './report-listing.css'

export function ReportListing() {
  const [reason, setReason] = useState('')
  const [comment, setComment] = useState('')
  const [step, setStep] = useState<'form' | 'review' | 'done'>('form')
  const [error, setError] = useState(false)
  const heading = useRef<HTMLHeadingElement>(null)
  const previousStep = useRef(step)
  useEffect(() => {
    if (previousStep.current !== step) {
      previousStep.current = step
      heading.current?.focus()
    }
  }, [step])
  return (
    <VisitorThemeScope className="listing-page">
      <header className="listing-header">
        <a className="listing-brand" href="/catalogo">
          BH-Lisenhold
        </a>
        <span>Datos de ejemplo</span>
        <a href="/espacios/casa-grau">Volver al anuncio</a>
      </header>
      <main className="listing-main visitor-report">
        <h1 ref={heading} tabIndex={-1}>
          {step === 'form'
            ? 'Reportar anuncio'
            : step === 'review'
              ? 'Antes de enviar'
              : 'Reporte simulado'}
        </h1>
        {step !== 'done' && (
          <div className="visitor-report-summary">
            <Image src="/casa-grau/sala.webp" alt="" ratio="1 / 1" />
            <div>
              <strong>{demoListings[0].name}</strong>
              <p>
                {demoListings[0].district} · {money(demoListings[0].rentCents)} al mes
              </p>
            </div>
          </div>
        )}
        {step === 'form' && (
          <>
            <p>Esta operación es una demostración y no enviará información.</p>
            <label htmlFor="report-reason">Motivo del reporte</label>
            <select
              id="report-reason"
              value={reason}
              aria-invalid={error || undefined}
              aria-describedby={error ? 'report-error' : undefined}
              onChange={(event) => {
                setReason(event.target.value)
                if (event.target.value) setError(false)
              }}
            >
              <option value="">Selecciona un motivo</option>
              <option>Información incorrecta</option>
              <option>Contenido inapropiado</option>
              <option>Otro motivo</option>
            </select>
            {error && (
              <p id="report-error" role="alert">
                Selecciona un motivo para continuar.
              </p>
            )}
            <label htmlFor="report-comment">Comentario opcional</label>
            <textarea
              id="report-comment"
              rows={4}
              value={comment}
              onChange={(event) => setComment(event.target.value)}
              aria-describedby="report-comment-help"
            />
            <p id="report-comment-help">
              El comentario solo permanece en esta pantalla de ejemplo y no se enviará.
            </p>
            <Button
              full
              onClick={() => {
                if (!reason) setError(true)
                else {
                  setError(false)
                  setStep('review')
                }
              }}
            >
              Revisar reporte
            </Button>
          </>
        )}
        {step === 'review' && (
          <>
            <p>Motivo: {reason}</p>
            {comment.trim() && <p className="visitor-report-comment">Comentario: {comment}</p>}
            <p>No se enviará ningún reporte real.</p>
            <Button
              full
              onClick={() => {
                setComment('')
                setStep('done')
              }}
            >
              Simular envío
            </Button>
            <Button full variant="link" onClick={() => setStep('form')}>
              Editar motivo
            </Button>
          </>
        )}
        {step === 'done' && (
          <div className="visitor-report-done" role="status">
            <Icon name="check" size={32} />
            <h2>Demostración terminada</h2>
            <p>El recorrido terminó sin enviar datos.</p>
            <a href="/espacios/casa-grau">Volver al anuncio</a>
            <a href="/catalogo">Volver al catálogo</a>
          </div>
        )}
      </main>
    </VisitorThemeScope>
  )
}
