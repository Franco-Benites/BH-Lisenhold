import { useEffect, useRef, useState, type FormEvent } from 'react'
import { formatDemoMoney, type DemoProof } from '../../../entities/billing/demo'
import { usePrivate } from '../../../entities/session/flow'
import {
  Avatar,
  Badge,
  Button,
  KeyValue,
  ListRow,
  Notice,
  Overlay,
  ResultState,
  Timeline,
} from '../../../shared/ui'

export function ReviewPayment({ proof }: { proof: DemoProof }) {
  const { main, view, go } = usePrivate()
  const [verified, setVerified] = useState(false)
  const [reason, setReason] = useState('')
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const reasonRef = useRef<HTMLSelectElement>(null)
  const checkboxRef = useRef<HTMLInputElement>(null)
  const andres = proof.id === 'andres'
  const base = andres ? 'A723' : 'A707'
  const confirmation = view === 'A709' || view === 'A724'
  const correction = view === 'A712' || view === 'A725'
  useEffect(() => {
    setVerified(false)
    setReason('')
    setMessage('')
    setError('')
  }, [proof.id])
  function observe(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!reason) {
      setError('Selecciona un motivo para continuar.')
      reasonRef.current?.focus()
      return
    }
    setError('')
    go('A713')
  }
  function confirm(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!verified) {
      setError('Marca la verificación de ejemplo para continuar.')
      checkboxRef.current?.focus()
      return
    }
    setError('')
    go('A710')
  }
  if (main === 'A710' || main === 'A713')
    return (
      <div className="p-flow p4-balance">
        <ResultState
          headingLevel={2}
          variant={main === 'A710' ? 'success' : 'waiting'}
          title={main === 'A710' ? 'Pago confirmado · ejemplo' : 'Corrección solicitada · ejemplo'}
          body={
            main === 'A710'
              ? 'No se confirmó ni registró ningún pago real.'
              : 'No se envió ningún mensaje ni se modificó un comprobante real.'
          }
        />
        <ListRow
          leading="user"
          title={proof.person}
          detail={proof.place}
          end={formatDemoMoney(proof.amountCents)}
        />
        {main === 'A713' && (
          <Timeline
            steps={[
              ['Archivo ilustrativo', 'No se recibió ningún archivo.'],
              ['Corrección ilustrativa', 'No se envió ninguna solicitud.'],
              ['Nuevo archivo', 'No hay una revisión real en curso.'],
            ]}
          />
        )}
        {main === 'A710' && (
          <>
            <Button full variant="soft" onClick={() => go('A711')}>
              Ver constancia de ejemplo
            </Button>
            <Button full variant="soft" onClick={() => go('A717')}>
              Ver pagos confirmados de ejemplo
            </Button>
          </>
        )}
        <Button full onClick={() => go('A706')}>
          Volver a revisión
        </Button>
      </div>
    )
  if (main === 'A708')
    return (
      <div className="p-flow p4-balance">
        <Notice icon="info">Vista de ejemplo. No hay un archivo real disponible.</Notice>
        <ListRow leading="file" title={proof.reference} detail={`${proof.person} · Julio 2026`} />
        <KeyValue label="Monto de ejemplo" value={formatDemoMoney(proof.amountCents)} />
        <Button full onClick={() => go(base)}>
          Volver a revisión
        </Button>
        <Button full disabled variant="link">
          Descargar archivo
        </Button>
      </div>
    )
  return (
    <div className="p-flow p4-balance">
      <Notice icon="info">
        Revisión de ejemplo. Ninguna acción modifica pagos ni envía mensajes.
      </Notice>
      <ListRow
        leadingMedia={<Avatar name={proof.person} />}
        title={proof.person}
        detail={proof.place}
      />
      <p>{proof.method} · ejemplo</p>
      <div className="p4-status-heading">
        <p className="p4-amount">{formatDemoMoney(proof.amountCents)}</p>
        <Badge tone="warning">En revisión · ejemplo</Badge>
      </div>
      <KeyValue label="Fecha de ejemplo" value="3 jul 2026" />
      <ListRow
        leading="file"
        title={proof.reference}
        detail="Vista previa sin archivo real"
        onOpen={() => go('A708')}
      />
      <Notice icon="info">
        La comprobación real del abono requiere un servicio y verificación externa.
      </Notice>
      <div className="p-actions">
        <Button full onClick={() => go(andres ? 'A724' : 'A709')}>
          Confirmar pago de ejemplo
        </Button>
        <Button full variant="link" onClick={() => go(andres ? 'A725' : 'A712')}>
          Pedir corrección de ejemplo
        </Button>
      </div>
      <Overlay title="Confirmar pago de ejemplo" open={confirmation} onDismiss={() => go(base)}>
        <form className="p-flow p4-proof" onSubmit={confirm} noValidate>
          <ListRow leading="user" title={proof.person} detail={proof.place} />
          <KeyValue label="Monto de ejemplo" value={formatDemoMoney(proof.amountCents)} />
          <label>
            <input
              ref={checkboxRef}
              type="checkbox"
              checked={verified}
              onChange={(event) => {
                setVerified(event.target.checked)
                setError('')
              }}
              aria-invalid={!!error}
              aria-describedby={error ? 'review-confirm-error' : undefined}
            />{' '}
            He revisado el abono de ejemplo
          </label>
          {error && (
            <p id="review-confirm-error" role="alert">
              {error}
            </p>
          )}
          <Notice icon="info">No se registra un pago ni se envía una constancia.</Notice>
          <Button full type="submit">
            Confirmar demostración
          </Button>
          <Button full variant="link" onClick={() => go(base)}>
            Volver
          </Button>
        </form>
      </Overlay>
      <Overlay title="Pedir corrección de ejemplo" open={correction} onDismiss={() => go(base)}>
        <form className="p-flow p4-proof" onSubmit={observe} noValidate>
          <ListRow leading="user" title={proof.person} detail={proof.place} />
          <label htmlFor="review-reason">Motivo (obligatorio)</label>
          <select
            id="review-reason"
            ref={reasonRef}
            value={reason}
            required
            aria-invalid={!!error}
            aria-describedby={error ? 'review-reason-error' : undefined}
            onChange={(event) => {
              setReason(event.target.value)
              setError('')
            }}
          >
            <option value="">Selecciona un motivo</option>
            <option>Fecha ilegible</option>
            <option>Número de operación ilegible</option>
            <option>Archivo incompleto</option>
          </select>
          {error && (
            <p id="review-reason-error" role="alert">
              {error}
            </p>
          )}
          <label htmlFor="review-message">Mensaje de ejemplo</label>
          <textarea
            id="review-message"
            value={message}
            onChange={(event) => setMessage(event.target.value)}
          />
          <Notice icon="info">El mensaje no será enviado.</Notice>
          <Button full type="submit">
            Ver corrección de ejemplo
          </Button>
          <Button full variant="link" onClick={() => go(base)}>
            Volver
          </Button>
        </form>
      </Overlay>
    </div>
  )
}
