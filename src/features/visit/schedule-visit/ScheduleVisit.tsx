'use client'

import { useEffect, useRef, useState, type FormEvent } from 'react'
import type { DemoListing } from '../../../entities/listing/demo'
import { Badge, Button, Icon, Image, Overlay, ProgressBar } from '../../../shared/ui'
import { money } from '../../../shared/utils/money'
import '../../../shared/ui/example-form.css'
import './schedule-visit.css'

type Step = 'time' | 'details' | 'review' | 'conflict' | 'duplicate' | 'done'
const dateLabel = (date: string) => {
  const instant = new Date(`${date}T12:00:00-05:00`)
  return Number.isNaN(instant.valueOf())
    ? ''
    : new Intl.DateTimeFormat('es-PE', {
        timeZone: 'America/Lima',
        weekday: 'long',
        day: 'numeric',
        month: 'long',
        year: 'numeric',
      }).format(instant)
}
const shortDateLabel = (date: string) =>
  new Intl.DateTimeFormat('es-PE', {
    timeZone: 'America/Lima',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(new Date(`${date}T12:00:00-05:00`))

function calendarMonthInfo(month: string) {
  const [year, number] = month.split('-').map(Number)
  const first = new Date(0)
  first.setUTCHours(12, 0, 0, 0)
  first.setUTCFullYear(year, number - 1, 1)
  const last = new Date(first)
  last.setUTCMonth(number, 0)
  return {
    days: last.getUTCDate(),
    offset: (first.getUTCDay() + 6) % 7,
    label: new Intl.DateTimeFormat('es-PE', {
      timeZone: 'UTC',
      month: 'long',
      year: 'numeric',
    }).format(first),
  }
}

export function ScheduleVisit({
  listing,
  onDraftChange,
  onRequestExit,
}: {
  listing: DemoListing
  onDraftChange?: (dirty: boolean) => void
  onRequestExit?: (href: string) => boolean
}) {
  const [step, setStep] = useState<Step>('time')
  const [mode, setMode] = useState('Presencial')
  const [date, setDate] = useState('2027-07-10')
  const [time, setTime] = useState('10:00 a. m.')
  const [name, setName] = useState('')
  const [phone, setPhone] = useState('')
  const [email, setEmail] = useState('')
  const [consent, setConsent] = useState(false)
  const [note, setNote] = useState('')
  const [noteOpen, setNoteOpen] = useState(false)
  const [error, setError] = useState('')
  const [errorField, setErrorField] = useState('')
  const [noSlots, setNoSlots] = useState(false)
  const [newSchedule, setNewSchedule] = useState(false)
  const [calendarOpen, setCalendarOpen] = useState(false)
  const [calendarMonth, setCalendarMonth] = useState('2027-07')
  const [calendarDay, setCalendarDay] = useState(10)
  const [calendarSelectedDay, setCalendarSelectedDay] = useState(10)
  const [calendarTime, setCalendarTime] = useState('10:00 a. m.')
  const [alternativeTime, setAlternativeTime] = useState('12:00 p. m.')
  const heading = useRef<HTMLHeadingElement>(null)
  const noSlotsHeading = useRef<HTMLHeadingElement>(null)
  const monthInfo = calendarMonthInfo(calendarMonth)
  const followupHref = listing.id === 'casa-grau' ? '/mis-visitas?vista=solicitud' : '/mis-visitas'
  const dirty =
    step !== 'done' &&
    Boolean(
      name.trim() ||
      phone.trim() ||
      email.trim() ||
      note.trim() ||
      consent ||
      date !== '2027-07-10' ||
      time !== '10:00 a. m.' ||
      mode !== 'Presencial',
    )
  useEffect(() => {
    onDraftChange?.(dirty)
  }, [dirty, onDraftChange])
  useEffect(() => {
    if (step !== 'conflict' && step !== 'duplicate') heading.current?.focus()
  }, [step])
  useEffect(() => {
    if (noSlots) noSlotsHeading.current?.focus()
  }, [noSlots])
  function validateDetails(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    let field = ''
    let message = ''
    if (!name.trim()) {
      field = 'name'
      message = 'Escribe tu nombre.'
    } else if (!/^9\d{8}$/.test(phone.replace(/[\s-]/g, ''))) {
      field = 'phone'
      message = 'Completa los 9 dígitos del celular de ejemplo.'
    } else if (
      !(document.getElementById('visit-email') as HTMLInputElement | null)?.validity.valid
    ) {
      field = 'email'
      message = 'Escribe un correo completo.'
    } else if (!consent) {
      field = 'consent'
      message = 'Confirma que deseas continuar con el ejemplo.'
    }
    setError(message)
    setErrorField(field)
    if (field) {
      document.getElementById(`visit-${field}`)?.focus()
      return
    }
    setStep('review')
  }
  function clearPrivate() {
    setName('')
    setPhone('')
    setEmail('')
    setNote('')
    setConsent(false)
    setStep('done')
  }
  function changeCalendarMonth(offset: number) {
    const [year, month] = calendarMonth.split('-').map(Number)
    const index = year * 12 + month - 1 + offset
    const nextYear = Math.floor(index / 12)
    if (nextYear < 1 || nextYear > 9999) return
    const nextMonth = `${String(nextYear).padStart(4, '0')}-${String((index % 12) + 1).padStart(2, '0')}`
    const day = Math.min(calendarSelectedDay, calendarMonthInfo(nextMonth).days)
    setCalendarMonth(nextMonth)
    setCalendarDay(day)
    setCalendarSelectedDay(day)
  }
  return (
    <section className="inquiry-panel visit-demo" aria-labelledby="visit-heading">
      <h1 ref={heading} id="visit-heading" tabIndex={-1}>
        {step === 'time'
          ? 'Agendar visita de ejemplo'
          : step === 'details'
            ? 'Tus datos'
            : step === 'review' || step === 'conflict' || step === 'duplicate'
              ? newSchedule
                ? 'Revisa el nuevo horario de ejemplo'
                : mode === 'Videollamada'
                  ? 'Revisa la videollamada de ejemplo'
                  : 'Revisa tu visita de ejemplo'
              : newSchedule
                ? 'Nuevo horario simulado'
                : mode === 'Videollamada'
                  ? 'Videollamada simulada'
                  : 'Solicitud simulada'}
      </h1>
      <p>
        Demostración: no se comprueba disponibilidad, no se envía ninguna solicitud y no se reserva
        un turno.
      </p>
      <div className="alert-summary">
        <strong>{listing.name}</strong>
        <p>
          {listing.district} · {money(listing.rentCents)} al mes
        </p>
        {!listing.photo && <p>Sin fotos de ejemplo para este espacio.</p>}
      </div>
      {step === 'time' && (
        <>
          <fieldset>
            <legend>Modalidad</legend>
            <div className="visit-options">
              {['Presencial', 'Videollamada'].map((item) => (
                <label key={item}>
                  <input
                    type="radio"
                    name="visit-mode"
                    checked={mode === item}
                    onChange={() => setMode(item)}
                  />
                  {item}
                </label>
              ))}
            </div>
          </fieldset>
          <label className="visit-date-label" htmlFor="visit-date">
            Fecha de ejemplo · hora de Lima
          </label>
          <input
            id="visit-date"
            type="date"
            value={date}
            onChange={(e) => {
              setDate(e.target.value)
              if (e.target.value) setError('')
            }}
          />
          {dateLabel(date) && (
            <p className="visit-date-description" aria-live="polite">
              {dateLabel(date)} · Hora de Lima
            </p>
          )}
          <Button
            full
            variant="soft"
            onClick={() => {
              const current =
                /^\d{4}-\d{2}-\d{2}$/.test(date) && dateLabel(date) ? date : '2027-07-10'
              const day = Number(current.slice(-2))
              setCalendarMonth(current.slice(0, 7))
              setCalendarDay(day)
              setCalendarSelectedDay(day)
              setCalendarTime(time)
              setCalendarOpen(true)
            }}
          >
            Elegir un día de ejemplo
          </Button>
          <Overlay
            title="Elige un día de ejemplo"
            open={calendarOpen}
            onDismiss={() => setCalendarOpen(false)}
            className="visit-calendar"
          >
            <div className="visit-calendar-heading">
              <h2>{monthInfo.label} · Hora de Lima</h2>
              <div>
                <button
                  type="button"
                  aria-label="Mes anterior"
                  onClick={() => changeCalendarMonth(-1)}
                  disabled={calendarMonth === '0001-01'}
                >
                  <Icon name="chevronLeft" />
                </button>
                <button
                  type="button"
                  aria-label="Mes siguiente"
                  onClick={() => changeCalendarMonth(1)}
                  disabled={calendarMonth === '9999-12'}
                >
                  <Icon name="chevronRight" />
                </button>
              </div>
            </div>
            <p>Todos los días son ilustrativos. No se consulta disponibilidad.</p>
            <div className="visit-calendar-week" aria-hidden="true">
              {['L', 'M', 'M', 'J', 'V', 'S', 'D'].map((day, index) => (
                <span key={`${day}-${index}`}>{day}</span>
              ))}
            </div>
            <div
              className="visit-calendar-days"
              role="group"
              aria-label={`Días de ${monthInfo.label}`}
              onKeyDown={(event) => {
                const offsets: Record<string, number> = {
                  ArrowRight: 1,
                  ArrowLeft: -1,
                  ArrowDown: 7,
                  ArrowUp: -7,
                }
                if (!(event.key in offsets)) return
                event.preventDefault()
                const next = Math.min(monthInfo.days, Math.max(1, calendarDay + offsets[event.key]))
                setCalendarDay(next)
                document.getElementById(`visit-calendar-day-${next}`)?.focus()
              }}
            >
              {Array.from({ length: monthInfo.offset }, (_, index) => (
                <span key={`blank-${index}`} aria-hidden="true" />
              ))}
              {Array.from({ length: monthInfo.days }, (_, index) => index + 1).map((day) => (
                <button
                  key={day}
                  id={`visit-calendar-day-${day}`}
                  type="button"
                  tabIndex={calendarDay === day ? 0 : -1}
                  aria-label={shortDateLabel(`${calendarMonth}-${String(day).padStart(2, '0')}`)}
                  aria-pressed={calendarSelectedDay === day}
                  onFocus={() => setCalendarDay(day)}
                  onClick={() => setCalendarSelectedDay(day)}
                >
                  {day}
                </button>
              ))}
            </div>
            <p aria-live="polite">
              {dateLabel(`${calendarMonth}-${String(calendarSelectedDay).padStart(2, '0')}`)} · Hora
              de Lima
            </p>
            <fieldset>
              <legend>Horarios ilustrativos</legend>
              <div className="visit-options">
                {['10:00 a. m.', '12:00 p. m.', '4:00 p. m.'].map((item) => (
                  <label key={item}>
                    <input
                      type="radio"
                      name="visit-calendar-time"
                      checked={calendarTime === item}
                      onChange={() => setCalendarTime(item)}
                    />
                    {item}
                  </label>
                ))}
              </div>
            </fieldset>
            <Button
              full
              onClick={() => {
                setDate(`${calendarMonth}-${String(calendarSelectedDay).padStart(2, '0')}`)
                setTime(calendarTime)
                setError('')
                setCalendarOpen(false)
              }}
            >
              Elegir horario de ejemplo
            </Button>
            <Button full variant="link" onClick={() => setCalendarOpen(false)}>
              Volver a la selección
            </Button>
          </Overlay>
          {!noSlots && (
            <fieldset>
              <legend>Horarios de ejemplo</legend>
              <div className="visit-options">
                {['10:00 a. m.', '12:00 p. m.', '4:00 p. m.'].map((item) => (
                  <label key={item}>
                    <input
                      type="radio"
                      name="visit-time"
                      checked={time === item}
                      onChange={() => setTime(item)}
                    />
                    {item}
                  </label>
                ))}
              </div>
            </fieldset>
          )}
          {noSlots ? (
            <div className="alert-summary">
              <h2 ref={noSlotsHeading} tabIndex={-1}>
                Sin horarios en este ejemplo
              </h2>
              <p>Este estado no indica la disponibilidad real del espacio.</p>
              <h3>Otras fechas ilustrativas</h3>
              <div className="visit-no-slots-alternatives">
                {[
                  { date: '2027-07-11', time: '10:00 a. m.' },
                  { date: '2027-07-12', time: '12:00 p. m.' },
                ].map((alternative) => (
                  <Button
                    key={alternative.date}
                    full
                    variant="soft"
                    onClick={() => {
                      setDate(alternative.date)
                      setTime(alternative.time)
                      setNoSlots(false)
                      requestAnimationFrame(() =>
                        document.getElementById('visit-no-slots')?.focus(),
                      )
                    }}
                  >
                    {dateLabel(alternative.date)} · {alternative.time} · ejemplo
                  </Button>
                ))}
              </div>
              <Button
                variant="soft"
                onClick={() => {
                  setNoSlots(false)
                  requestAnimationFrame(() => document.getElementById('visit-no-slots')?.focus())
                }}
              >
                Volver a los horarios de ejemplo
              </Button>
            </div>
          ) : (
            <Button id="visit-no-slots" full variant="link" onClick={() => setNoSlots(true)}>
              Ver ejemplo sin horarios
            </Button>
          )}
          {error && (
            <p role="alert" className="inquiry-error">
              {error}
            </p>
          )}
          {!noSlots && (
            <Button
              full
              onClick={() => {
                if (!dateLabel(date)) {
                  setError('Elige una fecha de ejemplo.')
                  document.getElementById('visit-date')?.focus()
                  return
                }
                setError('')
                setStep('details')
              }}
            >
              Continuar
            </Button>
          )}
        </>
      )}
      {step === 'details' && (
        <>
          <p>Paso 1 de 2 · Datos de contacto</p>
          <ProgressBar value={50} label="Solicitud de ejemplo: paso 1 de 2" />
          <form noValidate onSubmit={validateDetails}>
            <label htmlFor="visit-name">Nombre y apellido (obligatorio)</label>
            <input
              id="visit-name"
              autoComplete="name"
              required
              value={name}
              aria-invalid={errorField === 'name' || undefined}
              aria-describedby={errorField === 'name' ? 'visit-error' : undefined}
              onChange={(e) => {
                setName(e.target.value)
                if (errorField === 'name' && e.target.value.trim()) {
                  setError('')
                  setErrorField('')
                }
              }}
            />
            <label htmlFor="visit-phone">Celular peruano (obligatorio)</label>
            <input
              id="visit-phone"
              type="tel"
              autoComplete="tel-national"
              required
              value={phone}
              aria-invalid={errorField === 'phone' || undefined}
              aria-describedby={errorField === 'phone' ? 'visit-error' : undefined}
              onChange={(e) => {
                setPhone(e.target.value)
                if (
                  errorField === 'phone' &&
                  /^9\d{8}$/.test(e.target.value.replace(/[\s-]/g, ''))
                ) {
                  setError('')
                  setErrorField('')
                }
              }}
            />
            <label htmlFor="visit-email">Correo (obligatorio)</label>
            <input
              id="visit-email"
              type="email"
              autoComplete="email"
              required
              value={email}
              aria-invalid={errorField === 'email' || undefined}
              aria-describedby={errorField === 'email' ? 'visit-error' : undefined}
              onChange={(e) => {
                setEmail(e.target.value)
                if (errorField === 'email' && e.target.validity.valid) {
                  setError('')
                  setErrorField('')
                }
              }}
            />
            <Button full variant="soft" onClick={() => setNoteOpen(true)}>
              {note ? 'Editar pregunta' : 'Añadir una pregunta'}
            </Button>
            <div className="inquiry-consent">
              <input
                id="visit-consent"
                type="checkbox"
                required
                checked={consent}
                aria-invalid={errorField === 'consent' || undefined}
                aria-describedby={errorField === 'consent' ? 'visit-error' : undefined}
                onChange={(e) => {
                  setConsent(e.target.checked)
                  if (errorField === 'consent' && e.target.checked) {
                    setError('')
                    setErrorField('')
                  }
                }}
              />
              <label htmlFor="visit-consent">Acepto continuar con esta visita de ejemplo.</label>
            </div>
            {error && (
              <p id="visit-error" role="alert" className="inquiry-error">
                {error}
              </p>
            )}
            <Button full type="submit">
              Revisar solicitud de ejemplo
            </Button>
            <Button full variant="link" onClick={() => setStep('time')}>
              Volver al horario
            </Button>
          </form>
          <Overlay
            className="visit-note-overlay"
            title="Nota de ejemplo"
            open={noteOpen}
            onDismiss={() => setNoteOpen(false)}
          >
            <label htmlFor="visit-note">Mensaje opcional</label>
            <textarea
              id="visit-note"
              rows={4}
              value={note}
              onChange={(e) => setNote(e.target.value)}
            />
            <p>El mensaje solo permanece en esta pantalla y no será enviado.</p>
            <Button full onClick={() => setNoteOpen(false)}>
              Guardar nota temporal
            </Button>
          </Overlay>
        </>
      )}
      {(step === 'review' || step === 'conflict' || step === 'duplicate') && (
        <>
          <p>Paso 2 de 2 · Revisión</p>
          <ProgressBar value={100} label="Solicitud de ejemplo: paso 2 de 2" />
          <div className="alert-summary">
            <strong>{dateLabel(date)}</strong>
            <p>{time} · Hora de Lima</p>
          </div>
          <dl className="visit-details">
            <div>
              <dt>Modalidad</dt>
              <dd>{mode}</dd>
            </div>
            <div>
              <dt>Visitante</dt>
              <dd>{name}</dd>
            </div>
            <div>
              <dt>Celular</dt>
              <dd>••• ••• {phone.replace(/\D/g, '').slice(-3)}</dd>
            </div>
            {mode === 'Videollamada' && (
              <div>
                <dt>Correo</dt>
                <dd>{email}</dd>
              </div>
            )}
          </dl>
          {note && <p className="alert-summary">Pregunta de ejemplo: {note}</p>}
          <Button full onClick={clearPrivate}>
            Simular solicitud
          </Button>
          <Button
            full
            variant="soft"
            onClick={() => {
              setAlternativeTime(time === '12:00 p. m.' ? '4:00 p. m.' : '12:00 p. m.')
              setStep('conflict')
            }}
          >
            Simular turno ocupado
          </Button>
          <Button full variant="soft" onClick={() => setStep('duplicate')}>
            Simular solicitud repetida
          </Button>
          <Button full variant="link" onClick={() => setStep('details')}>
            Editar datos
          </Button>
        </>
      )}
      <Overlay
        title={step === 'conflict' ? 'Turno ocupado de ejemplo' : 'Solicitud repetida de ejemplo'}
        open={step === 'conflict' || step === 'duplicate'}
        onDismiss={() => setStep('review')}
        className="visit-conflict-overlay"
      >
        {step === 'conflict' ? (
          <>
            <div className="alert-summary">
              <strong>{dateLabel(date)}</strong>
              <p>{time} · Hora de Lima · horario anterior de ejemplo</p>
            </div>
            <p>
              Este estado es ilustrativo. Elige otro horario; tus datos siguen en esta pantalla.
            </p>
            <fieldset>
              <legend>Otros horarios de ejemplo · Lima</legend>
              <div className="visit-options">
                {['12:00 p. m.', '4:00 p. m.'].map((option) => (
                  <label key={option}>
                    <input
                      type="radio"
                      name="visit-alternative"
                      checked={alternativeTime === option}
                      onChange={() => setAlternativeTime(option)}
                    />
                    {option}
                  </label>
                ))}
              </div>
            </fieldset>
            <Button
              full
              variant="soft"
              onClick={() => {
                setTime(alternativeTime)
                setNewSchedule(true)
                setStep('review')
              }}
            >
              Revisar horario alternativo de ejemplo
            </Button>
            <Button
              full
              onClick={() => {
                setNewSchedule(true)
                setStep('time')
              }}
            >
              Elegir otro horario
            </Button>
            <Button full variant="link" onClick={() => setStep('review')}>
              Volver a revisar
            </Button>
          </>
        ) : step === 'duplicate' ? (
          <>
            <div className="inquiry-summary">
              {listing.photo && <Image src={listing.photo} alt="" ratio="1 / 1" />}
              <div>
                <strong>{listing.name}</strong>
                <p>
                  {listing.district} · {money(listing.rentCents)} al mes
                </p>
              </div>
            </div>
            <div className="alert-summary">
              <strong>{dateLabel(date)}</strong>
              <p>{time} · Hora de Lima</p>
            </div>
            <p>Este estado es ficticio; no se consultaron ni detectaron solicitudes reales.</p>
            <a
              href={followupHref}
              onClick={(event) => {
                if (
                  event.button === 0 &&
                  !event.metaKey &&
                  !event.ctrlKey &&
                  !event.shiftKey &&
                  !event.altKey &&
                  onRequestExit?.(followupHref)
                )
                  event.preventDefault()
              }}
            >
              Explorar seguimiento independiente
            </a>
            <Button full variant="link" onClick={() => setStep('review')}>
              Volver a revisar
            </Button>
          </>
        ) : null}
      </Overlay>
      {step === 'done' && (
        <div className="alert-step" role="status">
          <Icon name="calendarClock" size={32} />
          <h2>Ejemplo terminado</h2>
          <p>
            No se envió una solicitud, no se reservó un horario y los datos ingresados se
            descartaron.
          </p>
          <div className="alert-summary">
            <strong>
              {listing.name} · {mode}
            </strong>
            <p>
              {dateLabel(date)} · {time} · Hora de Lima
            </p>
            <Badge tone="warning">Pendiente en el ejemplo</Badge>
          </div>
          <a href={followupHref}>Explorar seguimiento independiente</a>
          {listing.id === 'casa-grau' && mode === 'Videollamada' && (
            <a href="/mis-visitas?vista=videollamada">Explorar videollamada independiente</a>
          )}
          <a href={`/espacios/${listing.id}`}>Volver al anuncio</a>
          <a href="/catalogo">Volver al catálogo</a>
        </div>
      )}
    </section>
  )
}
