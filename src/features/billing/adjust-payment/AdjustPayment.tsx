import { useRef, useState, type FormEvent } from 'react'
import { usePrivate } from '../../../entities/session/flow'
import { Button, Notice, Overlay } from '../../../shared/ui'
import { calendarDate } from '../../../shared/utils/calendar-date'

export function AdjustPayment() {
  const { view, go } = usePrivate()
  const [date, setDate] = useState('2026-07-03')
  const [reason, setReason] = useState('')
  const [error, setError] = useState('')
  const dateRef = useRef<HTMLInputElement>(null)
  const reasonRef = useRef<HTMLTextAreaElement>(null)
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!date || !reason.trim()) {
      setError('Completa la fecha y el motivo.')
      if (!date) dateRef.current?.focus()
      else reasonRef.current?.focus()
      return
    }
    setError('')
    go('A711', 'Demostración: no se modificó ningún cobro.')
  }
  return (
    <Overlay title="Corregir cobro de ejemplo" open={view === 'A728'} onDismiss={() => go('A711')}>
      <form className="p-flow p4-proof" onSubmit={submit} noValidate>
        <label htmlFor="adjust-date">Fecha correcta (obligatorio)</label>
        <input
          id="adjust-date"
          ref={dateRef}
          type="date"
          lang="es-PE"
          value={date}
          onChange={(event) => setDate(event.target.value)}
          required
          aria-invalid={!!error && !date}
          aria-describedby={error ? 'adjust-date-help adjust-error' : 'adjust-date-help'}
        />
        <p id="adjust-date-help">Fecha seleccionada: {calendarDate(date)}</p>
        <label htmlFor="adjust-reason">Motivo (obligatorio)</label>
        <textarea
          id="adjust-reason"
          ref={reasonRef}
          value={reason}
          onChange={(event) => setReason(event.target.value)}
          required
          aria-invalid={!!error && !reason.trim()}
          aria-describedby={error ? 'adjust-error' : undefined}
        />
        {error && (
          <p id="adjust-error" role="alert">
            {error}
          </p>
        )}
        <Notice icon="info">No se guarda ninguna corrección ni se envía una constancia.</Notice>
        <Button type="submit" full>
          Continuar demostración
        </Button>
        <Button full variant="link" onClick={() => go('A711')}>
          Cancelar
        </Button>
      </form>
    </Overlay>
  )
}
