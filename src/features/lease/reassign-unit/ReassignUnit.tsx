import { useRef, useState } from 'react'
import type { DemoLease } from '../../../entities/lease/demo'
import type { DemoResident } from '../../../entities/resident/demo'
import { Actions, usePrivate } from '../../../entities/session/flow'
import {
  Button,
  ChoiceRow,
  Feedback,
  FileRow,
  FormField,
  Input,
  KeyValue,
  ListRow,
  Notice,
  Overlay,
  Surface,
} from '../../../shared/ui'
import { money } from '../../../shared/utils/money'
import { calendarDate } from '../../../shared/utils/calendar-date'

export function ReassignUnit({
  lease,
  residents,
  onHistory,
  result,
  saveResult,
}: {
  lease: DemoLease
  residents: DemoResident[]
  onHistory?: () => void
  result?: { name: string; start: string } | null
  saveResult?: (value: { name: string; start: string }) => void
}) {
  const { main, view, go, amountsHidden } = usePrivate()
  const [personId, setPersonId] = useState('')
  const [start, setStart] = useState('')
  const [end, setEnd] = useState('')
  const [method, setMethod] = useState<'email' | 'temporary'>('email')
  const [fileName, setFileName] = useState('')
  const fileInput = useRef<HTMLInputElement>(null)
  const person = residents.find((item) => item.id === personId)
  if (main === 'A525')
    return (
      <div className="p-flow p3-lease-list">
        <div className="p2-property-result">
          <Feedback icon="lease" title="Demostración completada">
            No se creó una estancia ni se modificaron accesos.
          </Feedback>
          <Surface tone="panel" radius="md" padding={0}>
            <ListRow
              leading="calendar"
              title={result?.name ?? person?.name ?? 'Persona de ejemplo'}
              detail={`Estancia de ejemplo · Desde ${calendarDate(result?.start ?? start)}`}
            />
          </Surface>
          <Surface tone="panel" radius="md" padding={0}>
            <ListRow leading="security" title="Cuenta de ejemplo" detail="Sin invitación enviada" />
          </Surface>
          {onHistory && (
            <ListRow leading="history" title="Ver historial de ejemplo" onOpen={onHistory} />
          )}
          <Button full variant="soft" onClick={() => go('A618')}>
            Consultar cuenta de ejemplo
          </Button>
        </div>
        <Actions primary="Volver a alquileres" accept={() => go('A501')} />
      </div>
    )
  return (
    <form
      className="p-flow p3-lease-list p3-reassign"
      onSubmit={(event) => {
        event.preventDefault()
        go('A524')
      }}
    >
      <Notice icon="info">Datos de demostración. No se cambiarán accesos reales.</Notice>
      <Notice icon="home">
        <strong>{lease.detail}</strong>
      </Notice>
      <FormField label="Inquilino" required>
        {(props) => (
          <select
            {...props}
            className="p2-select"
            value={personId}
            onChange={(event) => setPersonId(event.target.value)}
          >
            <option value="">Selecciona una persona</option>
            {residents
              .filter((item) => item.status === 'unassigned')
              .map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name}
                </option>
              ))}
          </select>
        )}
      </FormField>
      <FormField label="Inicio del periodo" required>
        {(props) => (
          <Input
            {...props}
            icon="calendar"
            type="date"
            value={start}
            onChange={(event) => setStart(event.target.value)}
          />
        )}
      </FormField>
      <FormField label="Fin del periodo" required>
        {(props) => (
          <Input
            {...props}
            icon="calendar"
            type="date"
            min={start}
            value={end}
            onChange={(event) => setEnd(event.target.value)}
          />
        )}
      </FormField>
      <div className="p2-availability-summary">
        <div>
          <span>Renta de ejemplo</span>
          <strong>{amountsHidden ? 'Monto oculto' : money(lease.rent)}</strong>
        </div>
        <div>
          <span>Garantía de ejemplo</span>
          <strong>{amountsHidden ? 'Monto oculto' : money(lease.rent)}</strong>
        </div>
      </div>
      <FormField label="Contrato de la nueva estancia">
        {(props) => (
          <input
            {...props}
            ref={fileInput}
            type="file"
            accept="application/pdf,image/*"
            hidden
            onChange={(event) => setFileName(event.target.files?.[0]?.name ?? '')}
          />
        )}
      </FormField>
      {fileName && (
        <FileRow
          icon="file"
          name={fileName}
          detail="Archivo seleccionado para la demostración"
          remove
          onOpen={() => {
            if (fileInput.current) fileInput.current.value = ''
            setFileName('')
          }}
        />
      )}
      <Button full variant="soft" icon="paperclip" onClick={() => fileInput.current?.click()}>
        {fileName ? 'Cambiar archivo' : 'Seleccionar archivo'}
      </Button>
      <Notice icon="security">
        Los permisos y documentos se verificarán al integrar el servicio.
      </Notice>
      <Actions primary="Revisar acceso" secondary="Cancelar" cancel={() => go('A518')} />
      <Overlay
        title="Revisar nueva estancia"
        open={view === 'A524'}
        onDismiss={() => go('A523', undefined, true)}
      >
        <div className="p-flow">
          <Notice icon="user">
            <strong>{person?.name ?? 'Sin seleccionar'}</strong>
            <br />
            {lease.detail}
          </Notice>
          <div className="p3-review-facts">
            <KeyValue label="Desde" value={calendarDate(start)} />
            <KeyValue label="Hasta" value={calendarDate(end)} />
            <KeyValue label="Usuario del espacio" value="Cuenta de ejemplo" />
            <KeyValue label="Acceso anterior" value="Sin cambios reales" />
            <KeyValue label="Historial previo" value="Solo ejemplo" />
          </div>
          <ChoiceRow
            icon="mail"
            label="Enviar enlace de activación"
            name="activation"
            checked={method === 'email'}
            onChange={() => setMethod('email')}
          />
          <ChoiceRow
            icon="lease"
            label="Crear una clave temporal"
            name="activation"
            checked={method === 'temporary'}
            onChange={() => setMethod('temporary')}
          />
          <Notice icon="info">No se enviará una invitación ni se generará una clave.</Notice>
          <Button
            full
            onClick={() => {
              saveResult?.({ name: person?.name ?? 'Persona de ejemplo', start })
              setFileName('')
              go('A525')
            }}
          >
            Confirmar demostración
          </Button>
          <Button full variant="link" onClick={() => go('A523', undefined, true)}>
            Editar
          </Button>
        </div>
      </Overlay>
    </form>
  )
}
