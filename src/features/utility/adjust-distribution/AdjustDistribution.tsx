import { useRef, useState } from 'react'
import { usePrivate } from '../../../entities/session/flow'
import { Button, KeyValue, ListRow, Notice, Overlay } from '../../../shared/ui'

export function AdjustDistribution() {
  const { view: main, go } = usePrivate()
  const [total, setTotal] = useState('245')
  const [reason, setReason] = useState('Corrección ilustrativa del proveedor')
  const [error, setError] = useState('')
  const totalRef = useRef<HTMLInputElement>(null)
  const reasonRef = useRef<HTMLTextAreaElement>(null)
  return (
    <div className="p-flow p4-proof p5-demo">
      <Notice icon="info">Ajuste de ejemplo; no modifica repartos, pagos ni cargos reales.</Notice>
      <ListRow
        leading="water"
        title="Agua de julio · ejemplo"
        detail="Los Olivos · 5 departamentos"
      />
      <KeyValue label="Recibo anterior" value="S/ 240" />
      <KeyValue label="Pagos confirmados en el ejemplo" value="2 de 5" />
      <p className="p5-warning">
        Ejemplo de ajuste posterior a pagos: los movimientos reales requieren verificación del
        servicio.
      </p>
      <label htmlFor="adjust-example-total">Nuevo total de ejemplo en soles</label>
      <input
        id="adjust-example-total"
        ref={totalRef}
        inputMode="decimal"
        value={total}
        onChange={(event) => {
          setTotal(event.target.value)
          setError('')
        }}
        aria-invalid={!!error}
        aria-describedby={
          error ? 'adjust-example-help adjust-example-error' : 'adjust-example-help'
        }
      />
      <p id="adjust-example-help">Este escenario usa S/ 245.</p>
      <label htmlFor="adjust-example-reason">Motivo de ejemplo</label>
      <textarea
        id="adjust-example-reason"
        ref={reasonRef}
        value={reason}
        onChange={(event) => {
          setReason(event.target.value)
          setError('')
        }}
        aria-invalid={!!error}
        aria-describedby={error ? 'adjust-example-error' : undefined}
      />
      {error && (
        <p id="adjust-example-error" role="alert">
          {error}
        </p>
      )}
      <Button
        full
        onClick={() => {
          if (total.trim() !== '245') {
            setError('Ingresa S/ 245 para este ejemplo.')
            totalRef.current?.focus()
          } else if (!reason.trim()) {
            setError('Ingresa un motivo de ejemplo.')
            reasonRef.current?.focus()
          } else go('A818')
        }}
      >
        Revisar ajuste de ejemplo
      </Button>
      <Button full variant="link" onClick={() => go('A824')}>
        Volver
      </Button>
      <Overlay
        title="Confirmar ajuste de ejemplo"
        open={main === 'A818'}
        onDismiss={() => go('A817')}
      >
        <div className="p-flow p5-demo">
          <Notice icon="info">No se modifica ningún cargo real.</Notice>
          <div className="p5-highlight">
            <span>Diferencia de S/ 5 entre 5 · ejemplo</span>
            <strong>+ S/ 1 por departamento</strong>
          </div>
          <KeyValue label="Periodo ilustrativo" value="Agosto 2026" />
          <KeyValue label="Recibo anterior" value="S/ 240" />
          <KeyValue label="Total corregido" value="S/ 245" />
          <KeyValue label="Motivo de ejemplo" value={reason} />
          <Button full onClick={() => go('A816')}>
            Volver al historial
          </Button>
          <Button full variant="link" onClick={() => go('A817')}>
            Volver
          </Button>
        </div>
      </Overlay>
    </div>
  )
}
