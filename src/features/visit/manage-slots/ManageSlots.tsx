'use client'

import { useState } from 'react'
import { Button, Overlay } from '../../../shared/ui'
import './manage-slots.css'

type Slot = { time: string; duration: string; repeats: boolean; until: string }
export function ManageSlots({ onFinish }: { onFinish: () => void }) {
  const [open, setOpen] = useState(false)
  const [time, setTime] = useState('17:00')
  const [duration, setDuration] = useState('30')
  const [repeats, setRepeats] = useState(false)
  const [until, setUntil] = useState('2027-07-24')
  const [error, setError] = useState('')
  const [slots, setSlots] = useState<Slot[]>([
    { time: '12:00', duration: '30', repeats: false, until: '' },
    { time: '16:00', duration: '30', repeats: false, until: '' },
  ])
  function dismiss() {
    setError('')
    setOpen(false)
  }
  return (
    <div className="demo-slots">
      <p>Agenda ilustrativa: no se envían mensajes ni se confirman reservas.</p>
      <div className="demo-slot-card">
        <strong>Casa Grau · Departamento 301</strong>
        <p>Sábado 10 de julio de 2027 · Hora de Lima</p>
      </div>
      <h3>Turnos de ejemplo</h3>
      <p>Son horarios ficticios: no reflejan disponibilidad ni reservas reales.</p>
      <div className="demo-slot-card">
        <strong>10:00 · Ocupado en el ejemplo</strong>
        <p>El turno ilustrativo se conserva para explicar un cruce.</p>
      </div>
      {slots.map((slot) => (
        <div className="demo-slot-card" key={slot.time}>
          <strong>{slot.time} · Hora de Lima</strong>
          <p>
            {slot.duration} minutos
            {slot.repeats ? ` · Repetición ilustrativa hasta ${slot.until}` : ''}
          </p>
          <Button
            variant="link"
            onClick={() => setSlots((items) => items.filter((item) => item.time !== slot.time))}
          >
            Quitar horario {slot.time} del ejemplo
          </Button>
        </div>
      ))}
      <Button full variant="soft" onClick={() => setOpen(true)}>
        Agregar horario de ejemplo
      </Button>
      <Button full onClick={onFinish}>
        Terminar edición temporal
      </Button>
      <p>Los cambios se descartan al salir de la demostración y no modifican una agenda real.</p>
      <Overlay
        title="Agregar horario de ejemplo"
        open={open}
        onDismiss={dismiss}
        className="demo-slot-overlay"
      >
        <p>Casa Grau · 10 de julio de 2027 · Hora de Lima</p>
        <label htmlFor="example-slot-time">Hora de inicio</label>
        <input
          id="example-slot-time"
          type="time"
          value={time}
          aria-invalid={error.startsWith('Elige una hora') || undefined}
          aria-describedby={error ? 'slot-error' : undefined}
          onChange={(event) => {
            setTime(event.target.value)
            setError('')
          }}
        />
        <label htmlFor="example-slot-duration">Duración de ejemplo</label>
        <select
          id="example-slot-duration"
          value={duration}
          onChange={(event) => setDuration(event.target.value)}
        >
          <option value="30">30 minutos</option>
          <option value="60">60 minutos</option>
        </select>
        <label className="demo-slot-repeat">
          <input
            type="checkbox"
            checked={repeats}
            onChange={(event) => setRepeats(event.target.checked)}
          />{' '}
          Repetir en el ejemplo
        </label>
        {repeats && (
          <>
            <label htmlFor="example-slot-until">Repetir hasta</label>
            <input
              id="example-slot-until"
              type="date"
              value={until}
              aria-invalid={error.startsWith('Elige una fecha') || undefined}
              aria-describedby={error ? 'slot-error' : undefined}
              onChange={(event) => {
                setUntil(event.target.value)
                setError('')
              }}
            />
          </>
        )}
        <p>La repetición es ilustrativa y no crea horarios en un calendario real.</p>
        {error && (
          <p id="slot-error" role="alert">
            {error}
          </p>
        )}
        <Button
          full
          onClick={() => {
            if (!time || time === '10:00' || slots.some((slot) => slot.time === time)) {
              setError('Elige una hora distinta de los horarios de ejemplo.')
              document.getElementById('example-slot-time')?.focus()
              return
            }
            if (repeats && !until) {
              setError('Elige una fecha final para la repetición de ejemplo.')
              document.getElementById('example-slot-until')?.focus()
              return
            }
            setSlots((items) =>
              [...items, { time, duration, repeats, until }].sort((a, b) =>
                a.time.localeCompare(b.time),
              ),
            )
            dismiss()
          }}
        >
          Agregar al ejemplo
        </Button>
        <Button full variant="link" onClick={dismiss}>
          Cancelar
        </Button>
      </Overlay>
    </div>
  )
}
