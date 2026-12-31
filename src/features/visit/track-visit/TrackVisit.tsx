'use client'

import { useEffect, useRef, useState } from 'react'
import { Badge, Button, DiscardPrompt, Icon, Image, ListRow, Overlay } from '../../../shared/ui'
import '../../../shared/ui/example-form.css'
import './track-visit.css'

type Step =
  | 'list'
  | 'pending'
  | 'confirmed'
  | 'waiting'
  | 'proposal'
  | 'rescheduled'
  | 'empty'
  | 'before'
  | 'history'
  | 'cancelled'
  | 'rejected'
  | 'unavailable'
type Dialog = 'reschedule' | 'cancel' | 'withdraw' | 'reject' | null
const exampleTime = '10 de julio de 2027 · 10:00 a. m. · Hora de Lima'

export function TrackVisit({
  onLogistics,
  onVideo,
  onInterest,
  initialStep = 'list',
}: {
  onLogistics?: (
    view: 'location' | 'calendar' | 'update-calendar' | 'reminder',
    timeLabel: string,
  ) => void
  onVideo?: () => void
  onInterest?: () => void
  initialStep?: 'list' | 'pending'
}) {
  const [step, setStep] = useState<Step>(initialStep)
  const [dialog, setDialog] = useState<Dialog>(null)
  const [date, setDate] = useState('2027-07-12')
  const [time, setTime] = useState('12:00')
  const [error, setError] = useState('')
  const [currentTime, setCurrentTime] = useState(exampleTime)
  const [rejectionNote, setRejectionNote] = useState('')
  const [cancelReason, setCancelReason] = useState('')
  const [discardRejection, setDiscardRejection] = useState(false)
  const [beforeFrom, setBeforeFrom] = useState<'confirmed' | 'rescheduled'>('confirmed')
  const heading = useRef<HTMLHeadingElement>(null)
  useEffect(() => {
    heading.current?.focus()
  }, [step])
  const newTime = date
    ? `${new Intl.DateTimeFormat('es-PE', { timeZone: 'America/Lima', day: 'numeric', month: 'long', year: 'numeric' }).format(new Date(`${date}T12:00:00-05:00`))} · ${time} · Hora de Lima`
    : ''
  return (
    <section className="inquiry-panel tracking-demo">
      <h1 ref={heading} tabIndex={-1}>
        {step === 'cancelled'
          ? 'Cancelación de ejemplo'
          : step === 'rejected'
            ? 'Solicitud no aceptada de ejemplo'
            : step === 'unavailable'
              ? 'Cambio de disponibilidad de ejemplo'
              : step === 'before'
                ? 'Antes de la visita de ejemplo'
                : step === 'history'
                  ? 'Historial de ejemplo'
                  : step === 'list' || step === 'empty'
                    ? 'Mis visitas de ejemplo'
                    : step === 'pending'
                      ? 'Solicitud de ejemplo'
                      : step === 'confirmed'
                        ? 'Visita confirmada de ejemplo'
                        : step === 'waiting'
                          ? 'Cambio pendiente de ejemplo'
                          : step === 'proposal'
                            ? 'Propuesta de ejemplo'
                            : 'Cambio aceptado de ejemplo'}
      </h1>
      <p>
        Todos los estados son ilustrativos. No corresponden a visitas reales ni modifican reservas.
      </p>
      {step === 'list' && (
        <>
          <div className="alert-summary">
            <strong>Casa Grau · Presencial</strong>
            <p>{exampleTime}</p>
            <p>
              <Badge tone="warning">Pendiente · ejemplo</Badge>
            </p>
          </div>
          <div className="tracking-cover">
            <Image src="/casa-grau/sala.webp" alt="Sala de Casa Grau de ejemplo" ratio="16 / 7" />
            <strong>Casa Grau · Barranco</strong>
          </div>
          <Button full onClick={() => setStep('pending')}>
            Ver solicitud de ejemplo
          </Button>
          <Button
            full
            variant="soft"
            onClick={() => {
              setCurrentTime(exampleTime)
              setStep('confirmed')
            }}
          >
            Ver visita confirmada de ejemplo
          </Button>
          <Button
            full
            variant="link"
            onClick={() => {
              setCurrentTime(exampleTime)
              setStep('proposal')
            }}
          >
            Ver propuesta de ejemplo
          </Button>
          <Button full variant="link" onClick={() => setStep('history')}>
            Ver historial de ejemplo
          </Button>
          {onVideo && (
            <Button full variant="link" onClick={onVideo}>
              Ver videollamada de ejemplo
            </Button>
          )}
          <Button full variant="link" onClick={() => setStep('unavailable')}>
            Ver cambio de disponibilidad de ejemplo
          </Button>
          <a href="/mis-visitas/recuperar">Explorar recuperación de ejemplo</a>
        </>
      )}
      {step === 'pending' && (
        <>
          <div className="alert-summary">
            <strong>Casa Grau · Pendiente de ejemplo</strong>
            <p>{exampleTime}</p>
          </div>
          <p>La solicitud es ficticia; nadie recibirá una notificación.</p>
          <ol className="tracking-steps" aria-label="Estado ilustrativo de la solicitud">
            <li>
              <strong>Recepción de ejemplo</strong>
              <span>Sin envío real.</span>
            </li>
            <li>
              <strong>En espera en el ejemplo</strong>
              <span>La respuesta no se consulta a ningún servicio.</span>
            </li>
          </ol>
          <Button
            full
            variant="soft"
            onClick={() => {
              setCurrentTime(exampleTime)
              setStep('confirmed')
            }}
          >
            Simular confirmación
          </Button>
          <Button full variant="link" onClick={() => setStep('rejected')}>
            Ver solicitud no aceptada de ejemplo
          </Button>
          <Button full variant="link" onClick={() => setDialog('withdraw')}>
            Retirar solicitud de ejemplo
          </Button>
          <Button full variant="link" onClick={() => setStep('list')}>
            Volver a mis visitas
          </Button>
        </>
      )}
      {(step === 'confirmed' || step === 'rescheduled') && (
        <>
          <div className="tracking-cover">
            <Image src="/casa-grau/sala.webp" alt="Sala de Casa Grau de ejemplo" ratio="16 / 7" />
            <strong>Casa Grau · Barranco</strong>
          </div>
          <div className="alert-summary">
            <strong>Casa Grau · Confirmada en el ejemplo</strong>
            <p>{currentTime}</p>
            <Badge tone="success">Confirmada · ejemplo</Badge>
          </div>
          <p>No se muestra una dirección real ni se ha confirmado una cita.</p>
          <ListRow
            leading="list"
            title="Antes de la visita · ejemplo"
            onOpen={() => {
              setBeforeFrom(step)
              setStep('before')
            }}
          />
          {onLogistics && (
            <>
              <ListRow
                leading="location"
                title="Cómo llegar · ejemplo"
                onOpen={() => onLogistics('location', currentTime)}
              />
              <ListRow
                leading="calendar"
                title={
                  step === 'rescheduled'
                    ? 'Actualizar calendario · ejemplo'
                    : 'Calendario · ejemplo'
                }
                onOpen={() =>
                  onLogistics(step === 'rescheduled' ? 'update-calendar' : 'calendar', currentTime)
                }
              />
              <ListRow
                leading="alarmClock"
                title="Recordatorio · ejemplo"
                onOpen={() => onLogistics('reminder', currentTime)}
              />
            </>
          )}
          <ListRow
            leading="calendarClock"
            title="Cambiar horario de ejemplo"
            onOpen={() => setDialog('reschedule')}
          />
          <ListRow
            leading="contact"
            title="Ver propuesta de ejemplo"
            onOpen={() => setStep('proposal')}
          />
          <Button full variant="soft" onClick={() => setDialog('cancel')}>
            Cancelar visita de ejemplo
          </Button>
          <Button full variant="link" onClick={() => setStep('list')}>
            Volver a mis visitas
          </Button>
        </>
      )}
      {step === 'waiting' && (
        <>
          <div className="alert-summary">
            <strong>Horario original de ejemplo</strong>
            <p>{currentTime}</p>
          </div>
          <div className="alert-summary">
            <strong>Propuesta de ejemplo</strong>
            <p>{newTime}</p>
          </div>
          <p>
            El horario original del ejemplo se mantiene mientras se espera la respuesta simulada.
          </p>
          <Button
            full
            onClick={() => {
              setCurrentTime(newTime)
              setStep('rescheduled')
            }}
          >
            Simular aceptación
          </Button>
          <Button
            full
            variant="link"
            onClick={() => setStep(currentTime === exampleTime ? 'confirmed' : 'rescheduled')}
          >
            Conservar el original
          </Button>
        </>
      )}
      {step === 'before' && (
        <>
          <div className="alert-summary">
            <strong>Casa Grau · Visita de ejemplo</strong>
            <p>{currentTime}</p>
          </div>
          <h2>Prepara tus preguntas</h2>
          <p>En el ejemplo puedes revisar servicios, garantía y fecha de mudanza.</p>
          <ul className="tracking-steps">
            <li>Llega a la hora indicada en el ejemplo.</li>
            <li>El punto de encuentro se confirmaría por un canal verificado.</li>
            <li>No se solicita ningún depósito en esta demostración.</li>
          </ul>
          {onLogistics && (
            <Button full onClick={() => onLogistics('location', currentTime)}>
              Cómo llegar · ejemplo
            </Button>
          )}
          <Button full variant="link" onClick={() => setStep(beforeFrom)}>
            Volver a la visita de ejemplo
          </Button>
        </>
      )}
      {step === 'history' && (
        <>
          <div className="alert-summary">
            <strong>Casa Grau · visita realizada de ejemplo</strong>
            <p>{exampleTime}</p>
          </div>
          <p>Este historial es ficticio y no confirma una visita real.</p>
          {onInterest && (
            <Button full onClick={onInterest}>
              Explorar interés por alquilar
            </Button>
          )}
          <a href="/espacios/casa-grau">Consultar el espacio de ejemplo</a>
          <a href="/contacto">Enviar otra consulta de ejemplo</a>
          <Button full variant="link" onClick={() => setStep('list')}>
            Volver a mis visitas
          </Button>
        </>
      )}
      {(step === 'cancelled' || step === 'rejected' || step === 'unavailable') && (
        <>
          {step === 'unavailable' && (
            <div className="tracking-cover">
              <Image src="/casa-grau/sala.webp" alt="Sala de Casa Grau de ejemplo" ratio="16 / 7" />
              <strong>Casa Grau · Barranco</strong>
            </div>
          )}
          <div className="alert-summary">
            <strong>Casa Grau · estado de ejemplo</strong>
            <p>{step === 'cancelled' ? currentTime : exampleTime}</p>
            <Badge tone={step === 'rejected' ? 'warning' : 'neutral'}>
              {step === 'rejected' ? 'No aceptada · ejemplo' : 'Cancelada · ejemplo'}
            </Badge>
          </div>
          <p>Este estado es ficticio: no modifica una visita ni indica disponibilidad real.</p>
          {step === 'unavailable' ? (
            <>
              <p>Mensaje ficticio: este espacio figura como reservado solo en el ejemplo.</p>
              <a href="/q/reservado-ejemplo">Ver anuncio reservado de ejemplo</a>
              <a href="/alertas">Explorar alertas de ejemplo</a>
            </>
          ) : (
            <a href="/espacios/casa-grau/visita">Explorar otra fecha de ejemplo</a>
          )}
          <Button full variant="link" onClick={() => setStep('list')}>
            Volver a mis visitas de ejemplo
          </Button>
        </>
      )}
      {step === 'proposal' && (
        <>
          <div className="alert-summary">
            <strong>Horario original de ejemplo</strong>
            <p>{currentTime}</p>
          </div>
          <div className="alert-summary">
            <strong>Propuesta de ejemplo</strong>
            <p>{newTime}</p>
          </div>
          <Button
            full
            onClick={() => {
              setCurrentTime(newTime)
              setStep('rescheduled')
            }}
          >
            Aceptar cambio de ejemplo
          </Button>
          <Button full variant="link" onClick={() => setDialog('reject')}>
            Rechazar cambio de ejemplo
          </Button>
        </>
      )}
      {step === 'empty' && (
        <div className="alert-step">
          <Icon name="calendarX" size={32} />
          <h2>No hay visitas en este ejemplo</h2>
          <a href="/espacios/casa-grau/visita">Explorar otra solicitud simulada</a>
          <a href="/mis-visitas/recuperar">Explorar recuperación de ejemplo</a>
          <Button variant="link" onClick={() => setStep('list')}>
            Reiniciar ejemplos
          </Button>
        </div>
      )}
      <Overlay
        title={
          dialog === 'reschedule'
            ? 'Cambiar horario de ejemplo'
            : dialog === 'withdraw'
              ? 'Retirar solicitud de ejemplo'
              : dialog === 'reject'
                ? 'Rechazar cambio de ejemplo'
                : 'Cancelar visita de ejemplo'
        }
        open={dialog !== null}
        focusTitleOnChange
        onDismiss={() => {
          if (dialog === 'reject' && rejectionNote.trim()) setDiscardRejection(true)
          else {
            setError('')
            setDialog(null)
          }
        }}
        className="tracking-overlay"
      >
        {dialog === 'reschedule' ? (
          <>
            <p>Horario original de ejemplo: {currentTime}</p>
            <label htmlFor="tracking-date">Nueva fecha de ejemplo</label>
            <input
              id="tracking-date"
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
            />
            <label htmlFor="tracking-time">Nueva hora de ejemplo · Lima</label>
            <input
              id="tracking-time"
              type="time"
              value={time}
              onChange={(e) => setTime(e.target.value)}
            />
            {error && <p role="alert">{error}</p>}
            <p>El horario original se conserva en el ejemplo hasta la aceptación simulada.</p>
            <Button
              full
              onClick={() => {
                if (!date || !time) {
                  setError('Elige fecha y hora de ejemplo.')
                  return
                }
                setError('')
                setDialog(null)
                setStep('waiting')
              }}
            >
              Simular propuesta
            </Button>
            <Button full variant="link" onClick={() => setDialog(null)}>
              Conservar el original
            </Button>
          </>
        ) : dialog === 'reject' ? (
          <>
            <p>El horario vigente de ejemplo se conserva: {currentTime}</p>
            <label htmlFor="reject-note">Mensaje opcional de ejemplo</label>
            <textarea
              id="reject-note"
              rows={3}
              value={rejectionNote}
              onChange={(event) => setRejectionNote(event.target.value)}
            />
            <p>El texto se descartará y no se enviará ningún mensaje.</p>
            <Button
              full
              onClick={() => {
                setRejectionNote('')
                setDialog(null)
                setStep(currentTime === exampleTime ? 'confirmed' : 'rescheduled')
              }}
            >
              Rechazar propuesta de ejemplo
            </Button>
            <Button
              full
              variant="link"
              onClick={() => (rejectionNote.trim() ? setDiscardRejection(true) : setDialog(null))}
            >
              Volver
            </Button>
            {discardRejection && (
              <DiscardPrompt
                title="Descartar mensaje de rechazo"
                description="Si sales, perderás el texto de ejemplo."
                discardLabel="Descartar texto"
                keepLabel="Seguir editando"
                onDiscard={() => {
                  setRejectionNote('')
                  setDiscardRejection(false)
                  setDialog(null)
                }}
                onKeep={() => setDiscardRejection(false)}
              />
            )}
          </>
        ) : (
          <>
            <div className="alert-summary">
              <strong>Casa Grau · ejemplo</strong>
              <p>{dialog === 'withdraw' ? exampleTime : currentTime}</p>
            </div>
            <p>Esta acción cambia solo la demostración y no cancela ni retira una visita real.</p>
            {dialog === 'cancel' && (
              <>
                <label htmlFor="cancel-reason">Motivo opcional de ejemplo</label>
                <select
                  id="cancel-reason"
                  value={cancelReason}
                  onChange={(event) => setCancelReason(event.target.value)}
                >
                  <option value="">Prefiero no indicar un motivo</option>
                  <option value="schedule">Ya no puedo asistir</option>
                  <option value="other">Otro motivo</option>
                </select>
                <p>El motivo solo se muestra aquí y no se envía.</p>
                <Button full variant="soft" onClick={() => setDialog('reschedule')}>
                  Prefiero reprogramar el ejemplo
                </Button>
              </>
            )}
            <Button
              full
              variant="destructive"
              onClick={() => {
                const target = dialog === 'withdraw' ? 'empty' : 'cancelled'
                setCancelReason('')
                setDialog(null)
                setStep(target)
              }}
            >
              {dialog === 'withdraw' ? 'Retirar ejemplo' : 'Cancelar ejemplo'}
            </Button>
            <Button full variant="link" onClick={() => setDialog(null)}>
              Conservar
            </Button>
          </>
        )}
      </Overlay>
    </section>
  )
}
