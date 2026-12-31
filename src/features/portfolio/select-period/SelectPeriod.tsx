import { useState } from 'react'
import { Button, ChoiceRow, FormField, Icon, Metric, Notice, Overlay } from '../../../shared/ui'

export function currentPeriod(): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Lima',
    year: 'numeric',
    month: '2-digit',
  }).formatToParts(new Date())
  return `${parts.find((part) => part.type === 'year')?.value}-${parts.find((part) => part.type === 'month')?.value}`
}
export function periodLabel(value: string): string {
  const result = new Intl.DateTimeFormat('es-PE', {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(`${value}-01T12:00:00Z`))
  return result.charAt(0).toLocaleUpperCase('es-PE') + result.slice(1)
}
export function SelectPeriod({
  value,
  apply,
  close,
}: {
  value: string
  apply: (value: string) => void
  close: () => void
}) {
  const [draft, setDraft] = useState(value)
  const [year, month] = currentPeriod().split('-').map(Number)
  const periods = Array.from({ length: 12 }, (_, index) => {
    const date = new Date(Date.UTC(year, month - 1 - index, 1))
    return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, '0')}`
  })
  return (
    <Overlay title="Cambiar periodo" open onDismiss={close}>
      <div className="p-flow">
        <Notice icon="info">
          Selección de demostración. Los datos del periodo aún no están disponibles.
        </Notice>
        <Metric icon="calendar" title={String(year)} detail="Resumen del negocio" />
        {periods.slice(0, 3).map((period) => (
          <ChoiceRow
            key={period}
            name="period"
            icon="calendar"
            label={periodLabel(period)}
            checked={draft === period}
            onChange={() => setDraft(period)}
          />
        ))}
        <FormField label="Otro periodo">
          {(props) => (
            <div className="bh-input pc-select">
              <Icon name="calendar" />
              <select
                {...props}
                value={periods.slice(3).includes(draft) ? draft : ''}
                onChange={(event) => {
                  if (event.target.value) setDraft(event.target.value)
                }}
              >
                <option value="">Elige un mes</option>
                {periods.slice(3).map((period) => (
                  <option key={period} value={period}>
                    {periodLabel(period)}
                  </option>
                ))}
              </select>
              <Icon name="chevronDown" />
            </div>
          )}
        </FormField>
        <Button full onClick={() => apply(draft)}>
          Aplicar periodo
        </Button>
        <Button full variant="link" onClick={close}>
          Cancelar
        </Button>
      </div>
    </Overlay>
  )
}
