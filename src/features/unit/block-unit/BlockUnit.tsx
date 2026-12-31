import { useRef, useState } from 'react'
import { Actions, usePrivate } from '../../../entities/session/flow'
import { limaDate, type DemoUnit, type UnitBlock } from '../../../entities/unit/demo'
import { FormField, Input, Notice, Overlay } from '../../../shared/ui'

export function BlockUnit({
  unit,
  block,
}: {
  unit?: DemoUnit
  block: (id: string, details: UnitBlock) => void
}) {
  const { view, commit } = usePrivate()
  const [until, setUntil] = useState('')
  const [reason, setReason] = useState('')
  const [error, setError] = useState('')
  const reasonRef = useRef<HTMLTextAreaElement>(null)
  const close = () => history.back()
  if (view !== 'A414') return null
  return (
    <Overlay title="Bloquear espacio" open={view === 'A414' && !!unit} onDismiss={close}>
      <form
        className="p-flow"
        onSubmit={(event) => {
          event.preventDefault()
          if (!reason.trim()) {
            setError('Escribe el motivo del bloqueo.')
            reasonRef.current?.focus()
            return
          }
          if (unit)
            commit(() => {
              block(unit.id, { until, reason })
              history.replaceState({ ...history.state, consumedBlock: true }, '')
              setUntil('')
              setReason('')
              setError('')
              history.back()
            })
        }}
      >
        {unit && (
          <Notice icon="home">
            <strong>
              {unit.type} {unit.number}
            </strong>
          </Notice>
        )}
        <FormField label="Hasta" required>
          {(props) => (
            <Input
              {...props}
              type="date"
              icon="calendar"
              min={limaDate()}
              name="until"
              value={until}
              onChange={(e) => setUntil(e.target.value)}
            />
          )}
        </FormField>
        <FormField label="Motivo" required error={error}>
          {(props) => (
            <textarea
              {...props}
              ref={reasonRef}
              name="reason"
              className="bh-input pc-area"
              rows={3}
              value={reason}
              onChange={(e) => {
                setReason(e.target.value)
                setError('')
              }}
            />
          )}
        </FormField>
        <Notice tone="warning" icon="triangleAlert">
          La disponibilidad y las visitas deben verificarse en el servicio antes de aplicar este
          cambio.
        </Notice>
        <Actions
          primary="Bloquear espacio"
          secondary="Cancelar"
          icon="security"
          variant="destructive"
          cancel={close}
        />
      </form>
    </Overlay>
  )
}
