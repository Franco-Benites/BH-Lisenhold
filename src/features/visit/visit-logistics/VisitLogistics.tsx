'use client'

import { useState } from 'react'
import { Button, Overlay } from '../../../shared/ui'
import '../../../shared/ui/example-form.css'
import './visit-logistics.css'

export type LogisticsView = 'location' | 'calendar' | 'update-calendar' | 'reminder' | null

export function VisitLogistics({
  view,
  onDismiss,
  timeLabel,
}: {
  view: LogisticsView
  onDismiss: () => void
  timeLabel: string
}) {
  const [calendar, setCalendar] = useState('Calendario del dispositivo')
  const [reminder, setReminder] = useState('Una hora antes')
  const title =
    view === 'location'
      ? 'Cómo llegar · ejemplo'
      : view === 'calendar'
        ? 'Calendario · ejemplo'
        : view === 'update-calendar'
          ? 'Actualizar calendario · ejemplo'
          : 'Recordatorio · ejemplo'
  return (
    <Overlay open={view !== null} title={title} onDismiss={onDismiss} className="visit-logistics">
      {view === 'location' ? (
        <>
          <div className="alert-summary">
            <strong>Casa Grau · Barranco</strong>
            <p>Zona de ejemplo, sin dirección de encuentro.</p>
          </div>
          <p>
            La dirección de una visita real requiere acceso verificado. Esta demostración no abre
            mapas externos ni llama a nadie.
          </p>
          <a href="/mapa?espacio=casa-grau">Ver esquema local de zonas de ejemplo</a>
        </>
      ) : view === 'update-calendar' ? (
        <>
          <div className="alert-summary">
            <strong>Nuevo horario de ejemplo</strong>
            <p>{timeLabel}</p>
          </div>
          <p>
            Si hubieras añadido el horario anterior manualmente, tendrías que revisarlo en tu
            calendario. Este ejemplo no crea ni modifica eventos.
          </p>
        </>
      ) : (
        <>
          <div className="alert-summary">
            <strong>Casa Grau · visita de ejemplo</strong>
            <p>{timeLabel}</p>
          </div>
          <fieldset>
            <legend>
              {view === 'calendar' ? 'Opción de calendario' : 'Recordatorio de ejemplo'}
            </legend>
            {(view === 'calendar'
              ? ['Calendario del dispositivo', 'Google Calendar', 'Descargar archivo .ics']
              : ['Un día antes', 'Una hora antes', '15 minutos antes', 'Sin recordatorio']
            ).map((item) => (
              <label key={item}>
                <input
                  type="radio"
                  name="logistics-option"
                  checked={(view === 'calendar' ? calendar : reminder) === item}
                  onChange={() => (view === 'calendar' ? setCalendar(item) : setReminder(item))}
                />
                {item}
              </label>
            ))}
          </fieldset>
          <p>Solo se muestra la selección: no se crea un evento ni se programa un recordatorio.</p>
        </>
      )}
      <Button full onClick={onDismiss}>
        Volver a la visita de ejemplo
      </Button>
    </Overlay>
  )
}
