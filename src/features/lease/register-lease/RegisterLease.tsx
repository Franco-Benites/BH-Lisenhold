import { useRef, useState } from 'react'
import type { DemoProperty } from '../../../entities/property/demo'
import type { DemoUnit } from '../../../entities/unit/demo'
import type { DemoResident } from '../../../entities/resident/demo'
import { Actions, usePrivate } from '../../../entities/session/flow'
import {
  Button,
  Badge,
  FileRow,
  FormField,
  Icon,
  Image,
  Input,
  KeyValue,
  ListRow,
  Notice,
  Overlay,
  SearchField,
  Switch,
} from '../../../shared/ui'
import { inputAmount, money, parseCents } from '../../../shared/utils/money'
import { calendarDate } from '../../../shared/utils/calendar-date'

function amount(value: string) {
  try {
    return parseCents(value)
  } catch {
    return null
  }
}

export function RegisterLease({
  properties,
  units,
  residents,
  registerResident,
}: {
  properties: DemoProperty[]
  units: DemoUnit[]
  residents: DemoResident[]
  registerResident?: () => void
}) {
  const { main, view, go } = usePrivate()
  const [spaceId, setSpaceId] = useState('')
  const [personId, setPersonId] = useState('')
  const [query, setQuery] = useState('')
  const [start, setStart] = useState('')
  const [end, setEnd] = useState('')
  const [rent, setRent] = useState('')
  const [deposit, setDeposit] = useState('')
  const [day, setDay] = useState('5')
  const [fileName, setFileName] = useState('')
  const fileInput = useRef<HTMLInputElement>(null)
  const [invite, setInvite] = useState(false)
  const spaces = units.filter(
    (unit) =>
      unit.available &&
      !unit.blocked &&
      properties.some((property) => property.id === unit.propertyId),
  )
  const choices = spaces.length
    ? spaces.map((unit) => ({
        id: unit.id,
        title: `${unit.type} ${unit.number}`,
        detail: properties.find((property) => property.id === unit.propertyId)?.name ?? '',
        rent: unit.rentCents,
        image: undefined as string | undefined,
      }))
    : [
        {
          id: 'demo-space',
          title: 'Departamento de ejemplo',
          detail: 'Inmueble de ejemplo',
          rent: 120000,
          image: '/casa-grau/balcon.webp',
        },
        {
          id: 'demo-studio',
          title: 'Minidepartamento de ejemplo',
          detail: 'Inmueble de ejemplo',
          rent: 95000,
          image: '/casa-grau/sala.webp',
        },
        {
          id: 'demo-room',
          title: 'Habitación de ejemplo',
          detail: 'Inmueble de ejemplo',
          rent: 75000,
          image: '/casa-grau/dormitorio.webp',
        },
      ]
  const space = choices.find((item) => item.id === spaceId)
  const person = residents.find((item) => item.id === personId)
  const exampleConflict = spaceId === 'demo-space' && start <= '2026-06-30' && end >= '2026-06-01'
  const filtered = residents.filter(
    (item) =>
      item.status === 'unassigned' &&
      `${item.name} ${item.document}`
        .toLocaleLowerCase('es-PE')
        .includes(query.toLocaleLowerCase('es-PE')),
  )
  const context = space && (
    <Notice icon="home">
      <strong>{space.title}</strong>
      <br />
      {space.detail} · {money(space.rent)} al mes
    </Notice>
  )

  if (main === 'A503')
    return (
      <div className="p-flow p3-lease-list">
        <p className="p2-step" data-progress="quarter">
          Paso 1 de 4 · Elige un espacio
        </p>
        <Notice icon="info">
          Datos de demostración. La disponibilidad real se verificará al integrar el servicio.
        </Notice>
        {choices.map((item) => (
          <ListRow
            key={item.id}
            leading="home"
            leadingMedia={
              item.image ? (
                <Image className="p3-space-photo" src={item.image} alt="" ratio="1 / 1" />
              ) : undefined
            }
            title={item.title}
            detail={item.detail}
            end={<Badge tone="success">{money(item.rent)}</Badge>}
            selected={spaceId === item.id}
            onOpen={() => {
              setSpaceId(item.id)
              setRent(inputAmount(item.rent))
              setDeposit(inputAmount(item.rent))
            }}
          />
        ))}
        <Actions
          primary="Continuar"
          secondary="Cancelar"
          disabled={!space}
          accept={() => go('A504')}
          cancel={() => go('A501')}
        />
      </div>
    )
  if (main === 'A504')
    return (
      <div className="p-flow p3-lease-list">
        <p className="p2-step" data-progress="half">
          Paso 2 de 4 · Asigna al inquilino
        </p>
        {context}
        <SearchField
          label="Buscar por nombre o documento"
          placeholder="Nombre o documento"
          value={query}
          update={setQuery}
        />
        {filtered.map((item) => (
          <ListRow
            key={item.id}
            leading="user"
            title={item.name}
            detail={item.detail}
            selected={personId === item.id}
            onOpen={() => setPersonId(item.id)}
          />
        ))}
        {!filtered.length && <p>No se encontraron personas.</p>}
        {registerResident && (
          <Button full variant="soft" icon="userPlus" onClick={registerResident}>
            Registrar inquilino
          </Button>
        )}
        <Notice icon="info">Verifica los datos del inquilino antes de continuar.</Notice>
        <Actions
          primary="Continuar"
          secondary="Volver"
          disabled={!person || !space}
          accept={() => go('A505')}
          cancel={() => go('A503')}
        />
      </div>
    )
  if (main === 'A505')
    return (
      <form
        className="p-flow p3-lease-list"
        onSubmit={(event) => {
          event.preventDefault()
          if (space && person) go(exampleConflict ? 'A509' : 'A506')
        }}
      >
        <p className="p2-step" data-progress="three-quarters">
          Paso 3 de 4 · Acuerda las condiciones
        </p>
        <FormField label="Inicio" required>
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
        <FormField label="Fin" required>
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
        <FormField label="Renta mensual" required>
          {(props) => (
            <Input
              {...props}
              icon="payments"
              inputMode="decimal"
              value={rent}
              onChange={(event) => setRent(event.target.value)}
            />
          )}
        </FormField>
        <FormField label="Garantía" required>
          {(props) => (
            <Input
              {...props}
              icon="shieldCheck"
              inputMode="decimal"
              value={deposit}
              onChange={(event) => setDeposit(event.target.value)}
            />
          )}
        </FormField>
        <FormField label="Día de pago" required>
          {(props) => (
            <Input
              {...props}
              icon="calendarCheck"
              type="number"
              min="1"
              max="28"
              value={day}
              onChange={(event) => setDay(event.target.value)}
            />
          )}
        </FormField>
        <Actions
          primary="Continuar"
          secondary="Volver"
          disabled={amount(rent) === null || amount(deposit) === null}
          cancel={() => go('A504')}
        />
        <Button full variant="link" onClick={() => go('A509')}>
          Ver ejemplo de cruce de fechas
        </Button>
        <Overlay
          title="Revisa las fechas"
          open={view === 'A509'}
          onDismiss={() => go('A505', undefined, true)}
        >
          <div className="p-flow">
            {context}
            <FormField label="Nuevo inicio">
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
            <Notice icon="info" tone="danger">
              Ejemplo de fechas cruzadas. El espacio de muestra tiene una reserva ficticia del 1 al
              30 de junio de 2026. La disponibilidad real debe verificarse con el servicio.
            </Notice>
            <Button full onClick={() => go('A505', undefined, true)}>
              Corregir fecha
            </Button>
          </div>
        </Overlay>
      </form>
    )
  if (main === 'A506')
    return (
      <div className="p-flow p3-lease-list">
        <p className="p2-step" data-progress="full">
          Paso 4 de 4 · Adjunta el contrato
        </p>
        {context}
        <FormField label="Archivo de contrato">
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
        <Switch label="Enviar invitación al iniciar" checked={invite} onChange={setInvite} />
        <Notice icon="info">Esta demostración no envía archivos ni invitaciones.</Notice>
        <Actions
          primary="Revisar alquiler"
          secondary="Volver"
          disabled={!space || !person || !start || !end}
          accept={() => go('A507')}
          cancel={() => {
            setFileName('')
            go('A505')
          }}
        />
        <Overlay
          title="Revisar alquiler"
          open={view === 'A507'}
          onDismiss={() => go('A506', undefined, true)}
        >
          <div className="p-flow">
            {space && (
              <ListRow
                title={space.title}
                detail={space.detail}
                leadingMedia={
                  space.image ? (
                    <Image className="p3-space-photo" src={space.image} alt="" ratio="1 / 1" />
                  ) : undefined
                }
                leading="home"
                end={<Badge tone="info">Ejemplo</Badge>}
              />
            )}
            <div>
              <KeyValue label="Inquilino" value={person?.name ?? 'Sin seleccionar'} />
              <KeyValue label="Desde" value={calendarDate(start)} />
              <KeyValue label="Hasta" value={calendarDate(end)} />
              <KeyValue label="Renta mensual" value={money(amount(rent))} />
              <KeyValue label="Garantía" value={money(amount(deposit))} />
              <KeyValue label="Acceso" value={invite ? 'Solo demostración' : 'No programado'} />
            </div>
            <Notice icon="info">No se realizará una reserva real.</Notice>
            <Button full onClick={() => go('A508')}>
              Confirmar demostración
            </Button>
            <Button full variant="link" onClick={() => go('A506', undefined, true)}>
              Editar
            </Button>
          </div>
        </Overlay>
      </div>
    )
  return (
    <div className="p-flow p3-lease-list">
      <div className="p2-result" role="status">
        <Icon name="check" />
        <h3>Demostración completada</h3>
        <p>No se creó una reserva ni se enviaron invitaciones.</p>
      </div>
      <ListRow
        leading="calendar"
        title="Invitación de ejemplo"
        detail="No se envió ninguna invitación"
        onOpen={() => go('A613')}
      />
      <ListRow
        leading="visit"
        title="Explorar visitas de ejemplo"
        detail="Agenda independiente"
        onOpen={() => go('A1101')}
      />
      <Actions
        primary="Ver alquileres"
        accept={() => go('A501')}
        secondary="Ir a publicaciones"
        cancel={() => go('A1001')}
      />
    </div>
  )
}
