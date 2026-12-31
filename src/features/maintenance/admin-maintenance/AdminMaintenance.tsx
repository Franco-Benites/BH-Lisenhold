import { useState, type FormEvent } from 'react'
import { usePrivate } from '../../../entities/session/flow'
import { MaintenanceSummary } from '../../../entities/maintenance/MaintenanceSummary'
import {
  Button,
  DemoFilePicker,
  Field,
  ListRow,
  Notice,
  Overlay,
  SegmentedControl,
  Select,
  Switch,
  TextArea,
  Timeline,
} from '../../../shared/ui'

export function AdminMaintenance({ openLucia }: { openLucia: () => void }) {
  const { main, view, go } = usePrivate()
  const [category, setCategory] = useState('Electricidad')
  const [place, setPlace] = useState('Casa Grau · área común')
  const [description, setDescription] = useState('')
  const [date, setDate] = useState('2026-07-08')
  const [time, setTime] = useState('09:00')
  const [responsible, setResponsible] = useState('Equipo de mantenimiento')
  const [response, setResponse] = useState('')
  const [resolutionPhoto, setResolutionPhoto] = useState('')
  const [incidentPhoto, setIncidentPhoto] = useState('')
  const [notifyResolution, setNotifyResolution] = useState(false)
  const [notifyIncident, setNotifyIncident] = useState(false)
  const [notifySchedule, setNotifySchedule] = useState(false)
  const [error, setError] = useState('')
  const [status, setStatus] = useState<'open' | 'scheduled' | 'resolved'>('open')
  function validate(event: FormEvent<HTMLFormElement>, target: 'A913' | 'A915' | 'A920') {
    event.preventDefault()
    if (
      (target === 'A920' && !description.trim()) ||
      (target === 'A913' && (!date || !time || !responsible.trim())) ||
      (target === 'A915' && !response.trim())
    ) {
      setError(
        target === 'A920'
          ? 'Describe la incidencia.'
          : target === 'A913'
            ? 'Completa fecha, hora y responsable.'
            : 'Escribe una respuesta de ejemplo.',
      )
      return
    }
    setError('')
    if (target === 'A913') setStatus('scheduled')
    if (target === 'A915') setStatus('resolved')
    go(target)
  }
  const list = ['A910', 'A915', 'A920'].includes(main)
  return (
    <div className="p-flow p6-layout">
      <Notice icon="info">
        Mantenimiento de ejemplo. No se registra ninguna incidencia ni se notifica a residentes.
      </Notice>
      {list && (
        <>
          {main === 'A910' && (
            <SegmentedControl
              label="Bandeja de ejemplo"
              items={['Chats', 'Solicitudes']}
              value={1}
              onChange={(index) => {
                if (!index) go('A901')
              }}
            />
          )}
          <SegmentedControl
            label="Filtrar solicitudes de ejemplo"
            items={['Abiertas', 'Resueltas', 'Todas']}
            value={main === 'A910' ? 0 : main === 'A915' ? 1 : 2}
            onChange={(index) => go(index === 0 ? 'A910' : index === 1 ? 'A915' : 'A920')}
          />
          {(main !== 'A915' || status === 'resolved') && (
            <MaintenanceSummary
              title="Caño de cocina · ejemplo"
              detail={
                status === 'resolved'
                  ? 'Resuelta · ejemplo'
                  : status === 'scheduled'
                    ? 'En proceso · ejemplo'
                    : 'Nueva · ejemplo'
              }
              onOpen={() => go(status === 'open' ? 'A911' : 'A913')}
            />
          )}
          {main === 'A915' && status !== 'resolved' && (
            <p role="status">No hay solicitudes resueltas en este ejemplo.</p>
          )}
          {main === 'A915' && status === 'resolved' && (
            <>
              <h3>Respuesta de ejemplo</h3>
              <p>{response}</p>
              <ListRow
                leading="history"
                title="Ver seguimiento de ejemplo"
                onOpen={() => go('A913')}
              />
              <Button
                full
                variant="soft"
                onClick={() => {
                  setStatus('open')
                  go('A910')
                }}
              >
                Reabrir solicitud de ejemplo
              </Button>
            </>
          )}
          {main !== 'A915' && (
            <MaintenanceSummary
              title="Luz de pasillo · ejemplo"
              detail="Casa Grau · área común · en proceso"
            />
          )}
          {main === 'A920' && (
            <MaintenanceSummary title="Ducha · ejemplo" detail="Las Palmeras · 202 · resuelta" />
          )}
          {main === 'A920' && description && (
            <ListRow leading="maintenance" title={`${category} · ejemplo`} detail={description} />
          )}
          <div className="p6-actions">
            <Button full onClick={() => go('A916')}>
              Registrar incidencia de ejemplo
            </Button>
            <Button full variant="link" onClick={() => go('A901')}>
              Volver a mensajes
            </Button>
          </div>
        </>
      )}
      {main === 'A911' && (
        <>
          <ListRow leading="user" title="Lucía Torres · ejemplo" detail="Los Olivos · 302" />
          <ListRow
            leading="maintenance"
            title="Caño de cocina · ejemplo"
            detail="Los Olivos · 302"
          />
          <p>El caño de la cocina gotea incluso cuando está cerrado.</p>
          <Timeline
            steps={[
              ['Reporte de ejemplo', '6 jul · 08:30'],
              ['Pendiente de atención', 'Sin visita real programada'],
            ]}
          />
          <div className="p6-actions">
            <Button full onClick={() => go('A912')}>
              Programar atención de ejemplo
            </Button>
            <Button full variant="link" onClick={openLucia}>
              Ir a mensajes de ejemplo
            </Button>
          </div>
        </>
      )}
      {main === 'A912' && (
        <form className="p-flow" onSubmit={(event) => validate(event, 'A913')} noValidate>
          <MaintenanceSummary title="Caño de cocina · ejemplo" detail="Los Olivos · 302" />
          <Field
            label="Fecha acordada de ejemplo"
            type="date"
            value={date}
            update={(value) => {
              setDate(value)
              setError('')
            }}
          />
          <Field
            label="Hora de ejemplo"
            type="time"
            value={time}
            update={(value) => {
              setTime(value)
              setError('')
            }}
          />
          <Field
            label="Responsable de ejemplo"
            value={responsible}
            update={(value) => {
              setResponsible(value)
              setError('')
            }}
            error={error}
          />
          <Switch
            label="Simular aviso de la visita"
            checked={notifySchedule}
            onChange={setNotifySchedule}
          />
          <div className="p6-actions">
            <Button full type="submit">
              Ver seguimiento de ejemplo
            </Button>
            <Button full variant="link" onClick={() => go('A911')}>
              Cancelar
            </Button>
          </div>
        </form>
      )}
      {(main === 'A913' || main === 'A914') && (
        <>
          <ListRow
            leading="maintenance"
            title="Caño de cocina · ejemplo"
            detail={status === 'resolved' ? 'Resuelta · ejemplo' : 'En proceso · ejemplo'}
          />
          <Timeline
            steps={[
              ['Reporte de ejemplo', '6 jul · 08:30'],
              ['Atención ilustrativa', `${date} · ${time}`],
            ]}
          />
          <div className="p6-actions">
            <Button full variant="soft" onClick={() => go('A1204')}>
              Registrar gasto de ejemplo
            </Button>
            {status !== 'resolved' && (
              <>
                <Button full onClick={() => go('A914')}>
                  Resolver solicitud de ejemplo
                </Button>
                <Button full variant="soft" onClick={() => go('A912')}>
                  Cambiar horario de ejemplo
                </Button>
              </>
            )}
            <Button full variant="link" onClick={() => go('A910')}>
              Volver a solicitudes
            </Button>
          </div>
        </>
      )}
      <Overlay
        title="Resolver solicitud de ejemplo"
        open={view === 'A914'}
        onDismiss={() => go('A913')}
      >
        <form className="p-flow" onSubmit={(event) => validate(event, 'A915')} noValidate>
          <MaintenanceSummary title="Caño de cocina · ejemplo" detail="Los Olivos · 302" />
          <TextArea
            label="Respuesta de ejemplo"
            value={response}
            update={(value) => {
              setResponse(value)
              setError('')
            }}
            error={error}
          />
          <DemoFilePicker
            label="Foto de resolución de ejemplo"
            imagesOnly
            triggerLabel="Adjuntar foto de ejemplo"
            onSelect={setResolutionPhoto}
          />
          {resolutionPhoto && (
            <p>Selección temporal: {resolutionPhoto}. No se guarda ni transmite.</p>
          )}
          <Switch
            label="Simular notificación"
            checked={notifyResolution}
            onChange={setNotifyResolution}
          />
          <Button full type="submit">
            Ver resolución de ejemplo
          </Button>
          <Button full variant="link" onClick={() => go('A913')}>
            Volver
          </Button>
        </form>
      </Overlay>
      {main === 'A916' && (
        <form className="p-flow" onSubmit={(event) => validate(event, 'A920')} noValidate>
          <Select
            label="Ubicación de ejemplo"
            icon="property"
            value={place}
            update={setPlace}
            items={['Casa Grau · área común', 'Los Olivos · 302']}
          />
          <Select
            label="Categoría"
            icon="maintenance"
            value={category}
            update={setCategory}
            items={['Electricidad', 'Gasfitería', 'Otro']}
          />
          <TextArea
            label="Problema"
            value={description}
            update={(value) => {
              setDescription(value)
              setError('')
            }}
            error={error}
          />
          <DemoFilePicker
            label="Foto de incidencia de ejemplo"
            imagesOnly
            triggerLabel="Adjuntar foto de ejemplo"
            onSelect={setIncidentPhoto}
          />
          {incidentPhoto && <p>Selección temporal: {incidentPhoto}. No se guarda ni transmite.</p>}
          <Switch
            label="Simular aviso a residentes"
            checked={notifyIncident}
            onChange={setNotifyIncident}
          />
          <div className="p6-actions">
            <Button full type="submit">
              Ver incidencia de ejemplo
            </Button>
            <Button full variant="link" onClick={() => go('A910')}>
              Cancelar
            </Button>
          </div>
        </form>
      )}
    </div>
  )
}
