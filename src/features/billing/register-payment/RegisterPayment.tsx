import { useRef, useState, type FormEvent } from 'react'
import { usePrivate } from '../../../entities/session/flow'
import { Button, KeyValue, ListRow, Notice, Overlay, ResultState } from '../../../shared/ui'
import { formatDemoMoney, type DemoDebt } from '../../../entities/billing/demo'
import { calendarDate } from '../../../shared/utils/calendar-date'

export function RegisterPayment({
  debt,
  onDuplicate,
}: {
  debt: DemoDebt
  onDuplicate: () => void
}) {
  const { main, view, go } = usePrivate()
  const [scenario, setScenario] = useState('parcial')
  const [verified, setVerified] = useState(false)
  const [error, setError] = useState('')
  const [method, setMethod] = useState('Efectivo')
  const [date, setDate] = useState('2026-07-04')
  const [attachmentName, setAttachmentName] = useState('')
  const verificationRef = useRef<HTMLInputElement>(null)
  const dateRef = useRef<HTMLInputElement>(null)
  function review(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!date) {
      setError('Selecciona una fecha de ejemplo para continuar.')
      dateRef.current?.focus()
      return
    }
    setError('')
    go(scenario === 'duplicado' ? 'A719' : scenario === 'total' ? 'A726' : 'A715')
  }
  if (main === 'A716' || main === 'A727')
    return (
      <div className="p-flow p4-balance">
        <ResultState
          headingLevel={2}
          variant="success"
          title={main === 'A716' ? 'Abono parcial · ejemplo' : 'Saldo al día · ejemplo'}
          body="No se registró ningún pago ni se envió una constancia."
        />
        <KeyValue
          label="Saldo de ejemplo"
          value={main === 'A716' ? formatDemoMoney(debt.remainingCents) : 'S/ 0'}
        />
        <Button full onClick={() => go('A701')}>
          Volver a cobros
        </Button>
      </div>
    )
  if (main === 'A726')
    return (
      <div className="p-flow p4-balance">
        <Notice icon="info">Pago completo de ejemplo; no registra ningún movimiento.</Notice>
        <ListRow leading="user" title={debt.name} detail={debt.place} />
        <KeyValue label="Monto de ejemplo" value={formatDemoMoney(debt.amountCents)} />
        <KeyValue label="Medio de ejemplo" value={method} />
        <KeyValue label="Fecha de ejemplo" value={calendarDate(date)} />
        {attachmentName && (
          <ListRow leading="file" title={attachmentName} detail="Archivo no enviado" />
        )}
        <label>
          <input
            ref={verificationRef}
            type="checkbox"
            checked={verified}
            aria-invalid={!!error}
            aria-describedby={error ? 'register-verification-error' : undefined}
            onChange={(event) => {
              setVerified(event.target.checked)
              setError('')
            }}
          />{' '}
          Abono de ejemplo verificado
        </label>
        {error && (
          <p id="register-verification-error" role="alert">
            {error}
          </p>
        )}
        <Button
          full
          onClick={() => {
            if (verified) go('A727')
            else {
              setError('Marca la verificación para continuar.')
              verificationRef.current?.focus()
            }
          }}
        >
          Ver resultado de ejemplo
        </Button>
        <Button
          full
          variant="link"
          onClick={() => {
            setError('')
            go('A714')
          }}
        >
          Editar ejemplo
        </Button>
      </div>
    )
  return (
    <div className="p-flow p4-balance">
      <Notice icon="info">Registro de ejemplo. No se guardará ni aplicará un pago.</Notice>
      <form className="p-flow p4-proof" onSubmit={review} noValidate>
        <ListRow leading="user" title={debt.name} detail={`${debt.place} · Julio 2026`} />
        <label htmlFor="payment-lease">Alquiler de ejemplo</label>
        <input id="payment-lease" value={`${debt.name} · ${debt.place}`} readOnly />
        <label htmlFor="payment-period">Periodo de ejemplo</label>
        <input id="payment-period" value="Julio 2026" readOnly />
        <label htmlFor="payment-scenario">Escenario de ejemplo</label>
        <select
          id="payment-scenario"
          value={scenario}
          onChange={(event) => setScenario(event.target.value)}
        >
          <option value="parcial">Abono parcial · {formatDemoMoney(debt.partialCents)}</option>
          <option value="total">Pago completo · {formatDemoMoney(debt.amountCents)}</option>
          <option value="duplicado">Posible pago repetido · caso aparte de Lucía</option>
        </select>
        <label htmlFor="payment-amount">Monto recibido de ejemplo</label>
        <input
          id="payment-amount"
          value={
            scenario === 'duplicado'
              ? 'S/ 1,310'
              : formatDemoMoney(scenario === 'total' ? debt.amountCents : debt.partialCents)
          }
          readOnly
        />
        <label htmlFor="payment-method">Medio de pago de ejemplo</label>
        <select
          id="payment-method"
          value={method}
          onChange={(event) => setMethod(event.target.value)}
        >
          <option>Efectivo</option>
          <option>Transferencia</option>
          <option>Yape</option>
          <option>Plin</option>
        </select>
        <label htmlFor="payment-date">Fecha de ejemplo (obligatorio)</label>
        <input
          id="payment-date"
          ref={dateRef}
          type="date"
          lang="es-PE"
          required
          value={date}
          onChange={(event) => {
            setDate(event.target.value)
            setError('')
          }}
          aria-invalid={!!error}
          aria-describedby={error ? 'payment-date-help payment-date-error' : 'payment-date-help'}
        />
        <p id="payment-date-help">Fecha seleccionada: {calendarDate(date)}</p>
        {error && (
          <p id="payment-date-error" role="alert">
            {error}
          </p>
        )}
        <label htmlFor="payment-support">Adjuntar respaldo de ejemplo (opcional)</label>
        <p>El contenido no se leerá, guardará ni enviará.</p>
        <div className="p4-file-picker">
          <span aria-hidden="true">Elegir archivo</span>
          <input
            id="payment-support"
            type="file"
            accept="image/jpeg,image/png,application/pdf"
            onChange={(event) => {
              setAttachmentName(event.target.files?.[0]?.name ?? '')
              event.target.value = ''
            }}
          />
        </div>
        {attachmentName && (
          <ListRow leading="file" title={attachmentName} detail="No se lee ni envía" />
        )}
        <Notice icon="info">Los importes son ilustrativos; no se consulta un saldo real.</Notice>
        <div className="p-actions">
          <Button type="submit" full>
            Revisar ejemplo
          </Button>
          <Button full variant="link" onClick={() => go('A701')}>
            Cancelar
          </Button>
        </div>
      </form>
      <Overlay title="Pago parcial de ejemplo" open={view === 'A715'} onDismiss={() => go('A714')}>
        <div className="p-flow p4-proof">
          <ListRow leading="user" title={debt.name} detail={debt.place} />
          <KeyValue label="Total de ejemplo" value={formatDemoMoney(debt.amountCents)} />
          <KeyValue label="Abono de ejemplo" value={formatDemoMoney(debt.partialCents)} />
          <KeyValue label="Saldo ilustrativo" value={formatDemoMoney(debt.remainingCents)} />
          <KeyValue label="Medio de ejemplo" value={method} />
          <KeyValue label="Fecha de ejemplo" value={calendarDate(date)} />
          {attachmentName && (
            <ListRow leading="file" title={attachmentName} detail="Archivo no enviado" />
          )}
          <Notice icon="info">No se registra ni se envía nada.</Notice>
          <Button full onClick={() => go('A716')}>
            Ver resultado de ejemplo
          </Button>
          <Button full variant="link" onClick={() => go('A714')}>
            Volver
          </Button>
        </div>
      </Overlay>
      <Overlay
        title="Posible pago repetido · ejemplo"
        open={view === 'A719'}
        onDismiss={() => go('A714')}
      >
        <div className="p-flow p4-proof">
          <ListRow leading="user" title="Lucía Torres" detail="Julio · S/ 1,310 · ejemplo" />
          <Notice icon="info">Coincidencia ilustrativa: no se comprobó ningún pago real.</Notice>
          <Button full onClick={onDuplicate}>
            Ver pago de ejemplo
          </Button>
          <Button full variant="link" onClick={() => go('A714')}>
            Volver
          </Button>
        </div>
      </Overlay>
    </div>
  )
}
