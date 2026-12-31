import { useState } from 'react'
import type { DemoLease } from '../../../entities/lease/demo'
import { Actions, usePrivate } from '../../../entities/session/flow'
import { Avatar, FormField, Input, Notice, Switch } from '../../../shared/ui'
import { inputAmount, parseCents } from '../../../shared/utils/money'

export function EditLease({ lease }: { lease: DemoLease }) {
  const { go } = usePrivate()
  const [rent, setRent] = useState(() => inputAmount(lease.rent))
  const [day, setDay] = useState('5')
  const [effective, setEffective] = useState('')
  const [notify, setNotify] = useState(false)
  let valid = true
  try {
    parseCents(rent)
  } catch {
    valid = false
  }
  return (
    <form
      className="p-flow p3-lease-list"
      onSubmit={(event) => {
        event.preventDefault()
        go('A502', 'Demostración: no se guardaron cambios.')
      }}
    >
      <Notice icon="info">
        Cambios de demostración. No se modificarán las condiciones reales.
      </Notice>
      <div className="p2-management-profile">
        <Avatar name={lease.name} />
        <p>
          <strong>{lease.name}</strong>
          <br />
          {lease.detail}
        </p>
      </div>
      <FormField label="Renta mensual" required>
        {(props) => (
          <Input
            {...props}
            icon="payments"
            inputMode="decimal"
            value={rent}
            onChange={(event) => setRent(event.target.value)}
          />
        )}
      </FormField>
      <FormField label="Día de pago" required>
        {(props) => (
          <Input
            {...props}
            icon="calendar"
            type="number"
            min="1"
            max="28"
            value={day}
            onChange={(event) => setDay(event.target.value)}
          />
        )}
      </FormField>
      <FormField label="Aplicar desde" required>
        {(props) => (
          <Input
            {...props}
            icon="calendar"
            type="date"
            value={effective}
            onChange={(event) => setEffective(event.target.value)}
          />
        )}
      </FormField>
      <Switch label="Avisar al inquilino" checked={notify} onChange={setNotify} />
      <Notice icon="history">Esta demostración no modifica cobros ni envía avisos.</Notice>
      <Actions
        primary="Continuar demostración"
        secondary="Cancelar"
        disabled={!valid}
        cancel={() => go('A502')}
      />
    </form>
  )
}
