import { useRef, useState } from 'react'
import { usePrivate } from '../../../entities/session/flow'
import { Button, KeyValue, ListRow, Notice, Overlay, Switch } from '../../../shared/ui'

export function DistributeExpense() {
  const { view: main, go } = usePrivate()
  const [amount, setAmount] = useState('100')
  const [error, setError] = useState('')
  const [simulateNotice, setSimulateNotice] = useState(false)
  const amountRef = useRef<HTMLInputElement>(null)
  return (
    <div className="p-flow p4-proof p5-demo">
      <Notice icon="info">
        Gasto ilustrativo: no se distribuye ningún importe ni se envían avisos.
      </Notice>
      <label htmlFor="expense-example-concept">Concepto de ejemplo</label>
      <select id="expense-example-concept" defaultValue="Limpieza">
        <option>Limpieza</option>
      </select>
      <label htmlFor="expense-example-property">Inmueble de ejemplo</label>
      <select id="expense-example-property" defaultValue="Los Olivos">
        <option>Los Olivos</option>
      </select>
      <label htmlFor="expense-example-period">Periodo de ejemplo</label>
      <select id="expense-example-period" defaultValue="Agosto 2026">
        <option>Agosto 2026</option>
      </select>
      <label htmlFor="expense-example-amount">Importe de ejemplo en soles</label>
      <input
        id="expense-example-amount"
        ref={amountRef}
        inputMode="decimal"
        value={amount}
        onChange={(event) => {
          setAmount(event.target.value)
          setError('')
        }}
        aria-invalid={!!error}
        aria-describedby={
          error ? 'expense-example-help expense-example-error' : 'expense-example-help'
        }
      />
      <p id="expense-example-help">Este recorrido usa el importe fijo de S/ 100.</p>
      {error && (
        <p id="expense-example-error" role="alert">
          {error}
        </p>
      )}
      <label htmlFor="expense-example-participants">Distribuir entre</label>
      <select id="expense-example-participants" defaultValue="5 departamentos">
        <option>5 departamentos</option>
      </select>
      <div className="p5-highlight">
        <span>Partes iguales · ejemplo</span>
        <strong>S/ 20 por departamento</strong>
      </div>
      <Button
        full
        onClick={() => {
          if (amount.trim() === '100') go('A815')
          else {
            setError('Ingresa S/ 100 para continuar con este ejemplo.')
            amountRef.current?.focus()
          }
        }}
      >
        Revisar distribución
      </Button>
      <Button full variant="link" onClick={() => go('A801')}>
        Volver
      </Button>
      <Overlay
        title="Confirmar gasto de ejemplo"
        open={main === 'A815'}
        onDismiss={() => go('A814')}
      >
        <div className="p-flow p5-demo">
          <Notice icon="info">No se distribuye ningún importe ni se envían avisos.</Notice>
          <ListRow
            leading="receipt"
            title="Limpieza · Agosto 2026"
            detail="Los Olivos · ejemplo"
            end="S/ 100"
          />
          <KeyValue label="Departamentos" value="5" />
          <KeyValue label="Por departamento" value="S/ 20" />
          <KeyValue label="Total" value="S/ 100" />
          <Switch
            label="Simular avisos individuales"
            checked={simulateNotice}
            onChange={setSimulateNotice}
          />
          <Button full onClick={() => go('A816')}>
            Ver historial de ejemplo
          </Button>
          <Button full variant="link" onClick={() => go('A814')}>
            Volver
          </Button>
        </div>
      </Overlay>
    </div>
  )
}
