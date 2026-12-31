'use client'

import { useEffect, useState } from 'react'
import { usePrivate } from '../../../entities/session/flow'
import { Badge, Button, DiscardPrompt, Icon, Image, ListRow, Overlay } from '../../../shared/ui'
import './admin-visits.css'

export function AdminVisits({ onContact }: { onContact?: () => void }) {
  const { main, go } = usePrivate()
  const [proposal, setProposal] = useState(false)
  const [date, setDate] = useState('2027-07-12')
  const [time, setTime] = useState('12:00')
  const [proposalError, setProposalError] = useState('')
  const [manualError, setManualError] = useState('')
  const [manualField, setManualField] = useState('')
  const [outcomeError, setOutcomeError] = useState('')
  const [decision, setDecision] = useState<'cancel' | 'reject' | null>(null)
  const [decisionNote, setDecisionNote] = useState('')
  const [discardDecision, setDiscardDecision] = useState(false)
  const [outcome, setOutcome] = useState('')
  const [note, setNote] = useState('')
  const [manualName, setManualName] = useState('')
  const [manualPhone, setManualPhone] = useState('')
  const [manualTime, setManualTime] = useState('10:00')
  const [manualDone, setManualDone] = useState(false)
  const [manualConflict, setManualConflict] = useState(false)
  const [conflictTime, setConflictTime] = useState('12:00')
  const [manualDiscard, setManualDiscard] = useState(false)
  const [agendaDay, setAgendaDay] = useState('10')
  useEffect(() => {
    if (main !== 'A1106') {
      setManualName('')
      setManualPhone('')
      setManualDone(false)
      setManualError('')
      setManualField('')
    }
    if (main !== 'A1108') {
      setNote('')
      setOutcomeError('')
    }
  }, [main])
  return (
    <div className="admin-visits">
      <p>
        Agenda ilustrativa: las acciones solo cambian esta demostración y no envían mensajes ni
        confirman reservas.
      </p>
      {(main === 'A1101' || main === 'A1112' || main === 'A1109') && (
        <>
          {main === 'A1101' && (
            <>
              <h3>Julio de 2027 · Hora de Lima</h3>
              <div className="admin-visit-days" role="group" aria-label="Días de ejemplo">
                {[
                  ['Jue', '8'],
                  ['Vie', '9'],
                  ['Sáb', '10'],
                  ['Dom', '11'],
                  ['Lun', '12'],
                ].map(([day, number]) => (
                  <button
                    key={number}
                    type="button"
                    aria-pressed={agendaDay === number}
                    onClick={() => setAgendaDay(number)}
                  >
                    <span>{day}</span>
                    <strong>{number}</strong>
                  </button>
                ))}
              </div>
            </>
          )}
          <nav aria-label="Secciones de visitas de ejemplo" className="admin-visit-tabs">
            <Button
              size="md"
              variant={main === 'A1101' ? 'primary' : 'neutral'}
              onClick={() => go('A1101')}
            >
              Agenda
            </Button>
            <Button
              size="md"
              variant={main === 'A1112' ? 'primary' : 'neutral'}
              onClick={() => go('A1112')}
            >
              Solicitudes
            </Button>
            <Button
              size="md"
              variant={main === 'A1109' ? 'primary' : 'neutral'}
              onClick={() => go('A1109')}
            >
              Historial
            </Button>
          </nav>
          <h3>
            {main === 'A1112'
              ? 'Solicitudes por revisar'
              : main === 'A1109'
                ? 'Historial ilustrativo'
                : 'Agenda de ejemplo'}
          </h3>
          {main === 'A1109' ? (
            <>
              <div className="admin-visit-card">
                <strong>Valeria Paz · Casa Grau</strong>
                <p>Resultado de ejemplo: {outcome || 'Quiere alquilar'}</p>
              </div>
              <p>No se ha iniciado ningún alquiler.</p>
              {onContact && (
                <Button full variant="soft" onClick={onContact}>
                  Contactar al visitante de ejemplo
                </Button>
              )}
              <Button full variant="soft" onClick={() => go('A503')}>
                Explorar nuevo alquiler de ejemplo
              </Button>
              <Button full variant="link" onClick={() => go('A1101')}>
                Volver a la agenda
              </Button>
            </>
          ) : main === 'A1101' && agendaDay !== '10' ? (
            <>
              <p>No hay visitas en este día de ejemplo. Esto no refleja una agenda real.</p>
              <Button full variant="link" onClick={() => setAgendaDay('10')}>
                Volver al sábado de ejemplo
              </Button>
            </>
          ) : (
            <>
              <div className="admin-visit-items">
                <ListRow
                  title="Valeria Paz · Casa Grau"
                  detail="10 de julio de 2027 · 10:00 a. m. · Hora de Lima"
                  end={<Badge tone="warning">Pendiente · ejemplo</Badge>}
                  onOpen={() => go('A1102')}
                />
                {main === 'A1101' && (
                  <ListRow
                    title="Visita confirmada de ejemplo"
                    detail="Casa Grau · 10:00 a. m. · Hora de Lima"
                    end={<Badge tone="success">Confirmada · ejemplo</Badge>}
                    onOpen={() => go('A1103')}
                  />
                )}
              </div>
              {main === 'A1101' && (
                <>
                  <Button full variant="soft" onClick={() => go('A1105')}>
                    Ver horarios de ejemplo
                  </Button>
                  <Button
                    full
                    variant="soft"
                    onClick={() => {
                      setManualDone(false)
                      go('A1106')
                    }}
                  >
                    Nueva visita de ejemplo
                  </Button>
                </>
              )}
            </>
          )}
        </>
      )}
      {main === 'A1106' &&
        (manualDone ? (
          <>
            <h3>Registro simulado</h3>
            <p>
              No se registró una visita, no se envió una confirmación y los datos se descartaron.
            </p>
            <Button full variant="soft" onClick={() => go('A1103')}>
              Ver visita confirmada independiente de ejemplo
            </Button>
            <Button full onClick={() => go('A1101')}>
              Volver a la agenda de ejemplo
            </Button>
          </>
        ) : (
          <form
            className="admin-manual-visit"
            noValidate
            onSubmit={(event) => {
              event.preventDefault()
              if (
                !manualName.trim() ||
                !/^9\d{8}$/.test(manualPhone.replace(/[\s-]/g, '')) ||
                !manualTime
              ) {
                const field = !manualName.trim()
                  ? 'name'
                  : !/^9\d{8}$/.test(manualPhone.replace(/[\s-]/g, ''))
                    ? 'phone'
                    : 'time'
                setManualField(field)
                setManualError(
                  'Completa nombre, celular peruano de nueve dígitos y hora para el ejemplo.',
                )
                document.getElementById(`manual-${field}`)?.focus()
                return
              }
              setManualError('')
              setManualField('')
              setManualName('')
              setManualPhone('')
              setManualDone(true)
            }}
          >
            <div className="admin-visit-card">
              <strong>Casa Grau · Departamento 301</strong>
              <p>10 de julio de 2027 · Hora de Lima</p>
            </div>
            <label htmlFor="manual-name">Persona interesada de ejemplo</label>
            <input
              id="manual-name"
              required
              value={manualName}
              aria-invalid={manualField === 'name' || undefined}
              aria-describedby={manualField === 'name' ? 'manual-error' : undefined}
              onChange={(event) => {
                setManualName(event.target.value)
                if (manualField === 'name' && event.target.value.trim()) {
                  setManualError('')
                  setManualField('')
                }
              }}
            />
            <label htmlFor="manual-phone">Celular peruano de ejemplo</label>
            <input
              id="manual-phone"
              type="tel"
              required
              value={manualPhone}
              aria-invalid={manualField === 'phone' || undefined}
              aria-describedby={manualField === 'phone' ? 'manual-error' : undefined}
              onChange={(event) => {
                setManualPhone(event.target.value)
                if (
                  manualField === 'phone' &&
                  /^9\d{8}$/.test(event.target.value.replace(/[\s-]/g, ''))
                ) {
                  setManualError('')
                  setManualField('')
                }
              }}
            />
            <label htmlFor="manual-time">Hora de ejemplo · Lima</label>
            <input
              id="manual-time"
              type="time"
              required
              value={manualTime}
              aria-invalid={manualField === 'time' || undefined}
              aria-describedby={manualField === 'time' ? 'manual-error' : undefined}
              onChange={(event) => {
                setManualTime(event.target.value)
                if (manualField === 'time' && event.target.value) {
                  setManualError('')
                  setManualField('')
                }
              }}
            />
            {manualError && (
              <p id="manual-error" role="alert">
                {manualError}
              </p>
            )}
            <p>Los datos permanecen en memoria y no se enviará una confirmación.</p>
            <Button full type="submit">
              Simular registro
            </Button>
            <Button full variant="soft" onClick={() => setManualConflict(true)}>
              Simular cruce de horario
            </Button>
            <Button
              full
              variant="link"
              onClick={() => (manualName || manualPhone ? setManualDiscard(true) : go('A1101'))}
            >
              Cancelar
            </Button>
          </form>
        ))}
      {main === 'A1102' && (
        <>
          <div className="admin-visit-cover">
            <Image src="/casa-grau/sala.webp" alt="Sala de Casa Grau de ejemplo" ratio="16 / 7" />
            <strong>Casa Grau · Departamento 301</strong>
          </div>
          <div className="admin-visit-card">
            <strong>Valeria Paz · Casa Grau</strong>
            <p>
              <Badge tone="warning">Solicitud pendiente de ejemplo</Badge>
            </p>
          </div>
          <div className="admin-visit-card">
            <strong>10 de julio de 2027</strong>
            <p>10:00 a. m. · Presencial · Hora de Lima</p>
          </div>
          <p>Mensaje de ejemplo: ¿Podría ver también el balcón?</p>
          <Button full onClick={() => go('A1103')}>
            Simular confirmación
          </Button>
          <Button full variant="soft" onClick={() => setProposal(true)}>
            Proponer otro horario de ejemplo
          </Button>
          <Button full variant="link" onClick={() => go('A1112')}>
            Volver a solicitudes
          </Button>
          <Button full variant="link" onClick={() => setDecision('reject')}>
            Rechazar solicitud de ejemplo
          </Button>
        </>
      )}
      {main === 'A1103' && (
        <>
          <div className="admin-visit-cover">
            <Image src="/casa-grau/sala.webp" alt="Sala de Casa Grau de ejemplo" ratio="16 / 7" />
            <strong>Casa Grau · Departamento 301</strong>
          </div>
          <div className="admin-visit-card">
            <strong>Valeria Paz · Casa Grau</strong>
            <p>
              <Badge tone="success">Confirmada en el ejemplo</Badge>
            </p>
          </div>
          <div className="admin-visit-card">
            <strong>10 de julio de 2027</strong>
            <p>10:00 a. m. · Presencial · Hora de Lima</p>
          </div>
          <Button full variant="soft" onClick={() => setProposal(true)}>
            Proponer otro horario de ejemplo
          </Button>
          {onContact && (
            <Button full variant="soft" onClick={onContact}>
              Contactar al visitante de ejemplo
            </Button>
          )}
          <Button full onClick={() => go('A1108')}>
            Registrar resultado de ejemplo
          </Button>
          <Button full variant="link" onClick={() => setDecision('cancel')}>
            Cancelar visita de ejemplo
          </Button>
          <Button full variant="link" onClick={() => go('A1101')}>
            Volver a la agenda
          </Button>
        </>
      )}
      {main === 'A1110' && (
        <>
          <div className="admin-visit-card">
            <strong>Propuesta simulada</strong>
            <p>
              {date} · {time} · Hora de Lima
            </p>
          </div>
          <p>El horario original del ejemplo se mantiene. No se envió ninguna propuesta.</p>
          <Button full onClick={() => go('A1101')}>
            Volver a la agenda
          </Button>
          <Button full variant="link" onClick={() => go('A1103')}>
            Ver visita de ejemplo
          </Button>
        </>
      )}
      {main === 'A1108' && (
        <>
          <fieldset
            id="admin-visit-outcome"
            tabIndex={-1}
            aria-describedby={outcomeError ? 'admin-result-error' : undefined}
            className="admin-visit-outcomes"
          >
            <legend>Resultado de ejemplo</legend>
            {['Quiere alquilar', 'Lo está pensando', 'Sin interés', 'No asistió'].map((item) => (
              <label key={item}>
                <input
                  type="radio"
                  name="visit-result"
                  checked={outcome === item}
                  onChange={() => {
                    setOutcome(item)
                    setOutcomeError('')
                  }}
                />
                {item}
              </label>
            ))}
          </fieldset>
          <label htmlFor="admin-visit-note">Nota opcional de ejemplo</label>
          <textarea
            id="admin-visit-note"
            value={note}
            onChange={(event) => setNote(event.target.value)}
            rows={3}
          />
          <p>La nota permanece en esta pantalla y se descartará al continuar.</p>
          {outcomeError && (
            <p id="admin-result-error" role="alert">
              {outcomeError}
            </p>
          )}
          <Button
            full
            onClick={() => {
              if (!outcome) {
                setOutcomeError('Elige un resultado de ejemplo.')
                document.getElementById('admin-visit-outcome')?.focus()
                return
              }
              setOutcomeError('')
              setNote('')
              go('A1109')
            }}
          >
            Guardar resultado temporal
          </Button>
          <Button full variant="link" onClick={() => go('A1103')}>
            Volver a la visita
          </Button>
        </>
      )}
      {main === 'A1111' && (
        <div className="admin-visit-result" role="status">
          <Icon name="calendarX" size={32} />
          <h3>Cancelación de ejemplo</h3>
          <p>Se simuló la cancelación. No se modificó una visita real ni se envió ningún aviso.</p>
          <div className="admin-visit-card">
            <strong>Casa Grau · Departamento 301</strong>
            <p>10 de julio de 2027 · Hora de Lima</p>
          </div>
          <Button full onClick={() => go('A1101')}>
            Ver agenda de ejemplo
          </Button>
          <Button full variant="link" onClick={() => go('A1002')}>
            Ver anuncio de ejemplo
          </Button>
        </div>
      )}
      <Overlay
        open={manualConflict}
        title="Turno ocupado de ejemplo"
        onDismiss={() => setManualConflict(false)}
      >
        <p>Este cruce es ficticio; no se comprobó una agenda real. El borrador se conserva.</p>
        <fieldset className="admin-visit-outcomes">
          <legend>Otros horarios de ejemplo · Lima</legend>
          {['12:00', '16:00'].map((option) => (
            <label key={option}>
              <input
                type="radio"
                name="conflict-time"
                checked={conflictTime === option}
                onChange={() => setConflictTime(option)}
              />{' '}
              {option} · Hora de Lima
            </label>
          ))}
        </fieldset>
        <Button
          full
          onClick={() => {
            setManualTime(conflictTime)
            setManualConflict(false)
          }}
        >
          Usar las {conflictTime} en el ejemplo
        </Button>
        <Button full variant="link" onClick={() => setManualConflict(false)}>
          Seguir editando
        </Button>
      </Overlay>
      <Overlay
        open={manualDiscard}
        title="Descartar registro de ejemplo"
        onDismiss={() => setManualDiscard(false)}
      >
        <p>Si sales, se perderán los datos escritos.</p>
        <Button
          full
          variant="destructive"
          onClick={() => {
            setManualName('')
            setManualPhone('')
            setManualDiscard(false)
            setManualError('')
            setManualField('')
            go('A1101')
          }}
        >
          Descartar datos
        </Button>
        <Button full variant="link" onClick={() => setManualDiscard(false)}>
          Seguir editando
        </Button>
      </Overlay>
      <Overlay
        open={proposal}
        title="Proponer otro horario de ejemplo"
        onDismiss={() => {
          setProposalError('')
          setProposal(false)
        }}
        className="admin-visit-overlay"
      >
        <p>El horario original del ejemplo se mantiene hasta una aceptación simulada.</p>
        <label htmlFor="admin-visit-date">Fecha de ejemplo</label>
        <input
          id="admin-visit-date"
          type="date"
          value={date}
          aria-invalid={Boolean(proposalError && !date) || undefined}
          aria-describedby={proposalError ? 'proposal-error' : undefined}
          onChange={(event) => {
            setDate(event.target.value)
            setProposalError('')
          }}
        />
        <label htmlFor="admin-visit-time">Hora de ejemplo · Lima</label>
        <input
          id="admin-visit-time"
          type="time"
          value={time}
          aria-invalid={Boolean(proposalError && !time) || undefined}
          aria-describedby={proposalError ? 'proposal-error' : undefined}
          onChange={(event) => {
            setTime(event.target.value)
            setProposalError('')
          }}
        />
        <fieldset className="admin-visit-outcomes">
          <legend>Horarios de ejemplo · Lima</legend>
          {['10:00', '12:00', '16:00'].map((option) => (
            <label key={option}>
              <input
                type="radio"
                name="proposal-time"
                checked={time === option}
                onChange={() => {
                  setTime(option)
                  setProposalError('')
                }}
              />
              {option}
            </label>
          ))}
        </fieldset>
        {proposalError && (
          <p id="proposal-error" role="alert">
            {proposalError}
          </p>
        )}
        <Button
          full
          onClick={() => {
            if (!date || !time) {
              setProposalError('Elige fecha y hora de ejemplo.')
              document.getElementById(!date ? 'admin-visit-date' : 'admin-visit-time')?.focus()
              return
            }
            setProposalError('')
            setProposal(false)
            go('A1110')
          }}
        >
          Simular propuesta
        </Button>
        <Button
          full
          variant="link"
          onClick={() => {
            setProposalError('')
            setProposal(false)
          }}
        >
          Volver
        </Button>
      </Overlay>
      <Overlay
        title={
          decision === 'reject' ? 'Rechazar solicitud de ejemplo' : 'Cancelar visita de ejemplo'
        }
        open={decision !== null}
        onDismiss={() => (decisionNote.trim() ? setDiscardDecision(true) : setDecision(null))}
        className="admin-visit-overlay"
      >
        <div className="admin-visit-card">
          <strong>Valeria Paz · Casa Grau</strong>
          <p>10 de julio de 2027 · 10:00 a. m. · Hora de Lima</p>
        </div>
        <label htmlFor="admin-decision-note">Mensaje opcional de ejemplo</label>
        <textarea
          id="admin-decision-note"
          rows={3}
          value={decisionNote}
          onChange={(event) => setDecisionNote(event.target.value)}
        />
        <p>
          Esta acción solo cambia la demostración. No se notificará a ninguna persona ni se
          modificará una visita real.
        </p>
        <Button
          full
          variant="destructive"
          onClick={() => {
            const target = decision === 'reject' ? 'A1112' : 'A1111'
            setDecisionNote('')
            setDecision(null)
            go(target)
          }}
        >
          Confirmar simulación
        </Button>
        <Button
          full
          variant="link"
          onClick={() => (decisionNote.trim() ? setDiscardDecision(true) : setDecision(null))}
        >
          Conservar
        </Button>
        {discardDecision && (
          <DiscardPrompt
            title="Descartar mensaje de ejemplo"
            description="Si sales, perderás el mensaje escrito."
            discardLabel="Descartar mensaje"
            keepLabel="Seguir editando"
            onDiscard={() => {
              setDecisionNote('')
              setDiscardDecision(false)
              setDecision(null)
            }}
            onKeep={() => setDiscardDecision(false)}
          />
        )}
      </Overlay>
    </div>
  )
}
