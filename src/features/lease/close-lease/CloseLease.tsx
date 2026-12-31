import { useRef, useState } from 'react'
import type { DemoLease } from '../../../entities/lease/demo'
import { Actions, usePrivate } from '../../../entities/session/flow'
import {
  Avatar,
  Button,
  Feedback,
  FileRow,
  FormField,
  Input,
  KeyValue,
  ListRow,
  Notice,
  Overlay,
} from '../../../shared/ui'
import { money, parseCents } from '../../../shared/utils/money'
import { calendarDate } from '../../../shared/utils/calendar-date'

export function CloseLease({ lease, onHistory }: { lease: DemoLease; onHistory?: () => void }) {
  const { main, view, go, future, amountsHidden } = usePrivate()
  const [date, setDate] = useState('')
  const [checks, setChecks] = useState([false, false, false])
  const [discount, setDiscount] = useState('0')
  const [confirmed, setConfirmed] = useState(false)
  const [fileName, setFileName] = useState('')
  const fileInput = useRef<HTMLInputElement>(null)
  let discountCents: number | null = null
  try {
    discountCents = parseCents(discount)
  } catch {
    /* The form keeps the input visible for correction. */
  }
  const refund =
    discountCents !== null && discountCents <= lease.rent ? lease.rent - discountCents : null
  const display = (value: number | null) => (amountsHidden ? 'Monto oculto' : money(value))

  if (main === 'A515')
    return (
      <form
        className="p-flow p3-lease-list"
        onSubmit={(event) => {
          event.preventDefault()
          go('A516')
        }}
      >
        <Notice icon="info">Recorrido de demostración: no se cerrará ninguna estancia.</Notice>
        <div className="p2-management-profile">
          <Avatar name={lease.name} />
          <p>
            <strong>{lease.name}</strong>
            <br />
            {lease.detail}
          </p>
        </div>
        <FormField label="Fecha de entrega" required>
          {(props) => (
            <Input
              {...props}
              icon="calendar"
              type="date"
              value={date}
              onChange={(event) => setDate(event.target.value)}
            />
          )}
        </FormField>
        <KeyValue label="Cobros pendientes" value="Sin información" />
        <KeyValue label="Garantía de ejemplo" value={display(lease.rent)} />
        {['Llaves recibidas', 'Servicios revisados', 'Inspección realizada'].map((label, index) => (
          <label key={label} className="p3-check-row">
            <input
              type="checkbox"
              checked={checks[index]}
              onChange={(event) =>
                setChecks((items) =>
                  items.map((item, i) => (i === index ? event.target.checked : item)),
                )
              }
            />
            <span>{label}</span>
          </label>
        ))}
        <Actions
          primary="Liquidar garantía"
          secondary="Cancelar"
          disabled={!checks.every(Boolean)}
          cancel={() => go('A502')}
        />
      </form>
    )
  if (main === 'A516')
    return (
      <div className="p-flow p3-lease-list">
        <Notice icon="info">Los importes y acciones de esta pantalla son de ejemplo.</Notice>
        <KeyValue label="Garantía de ejemplo" value={display(lease.rent)} />
        <FormField
          label="Descuento acordado"
          error={
            refund === null ? 'Ingresa un importe válido que no supere la garantía.' : undefined
          }
        >
          {(props) => (
            <Input
              {...props}
              icon="payments"
              inputMode="decimal"
              value={discount}
              onChange={(event) => setDiscount(event.target.value)}
            />
          )}
        </FormField>
        <Notice icon="payments">
          <strong>Devolución de ejemplo</strong>
          <br />
          {display(refund)}
        </Notice>
        <FormField label="Comprobante de devolución">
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
        <label className="p3-check-row">
          <input
            type="checkbox"
            checked={confirmed}
            onChange={(event) => setConfirmed(event.target.checked)}
          />
          <span>He revisado la devolución de ejemplo</span>
        </label>
        <Actions
          primary="Revisar cierre"
          secondary="Volver"
          disabled={!confirmed || refund === null}
          accept={() => go('A517')}
          cancel={() => {
            setFileName('')
            go('A515')
          }}
        />
        <Overlay
          title="Confirmar cierre"
          open={view === 'A517'}
          onDismiss={() => go('A516', undefined, true)}
        >
          <div className="p-flow">
            <Notice icon="home">{lease.detail}</Notice>
            <KeyValue label="Fecha de entrega" value={calendarDate(date)} />
            <KeyValue label="Devolución de ejemplo" value={display(refund)} />
            <KeyValue label="Estado al cerrar" value="Sin cambios reales" />
            <Notice icon="security" tone="warning">
              Esta demostración no cierra sesiones ni revoca accesos.
            </Notice>
            <Button
              full
              variant="destructive"
              onClick={() => {
                setFileName('')
                go('A518')
              }}
            >
              Finalizar demostración
            </Button>
            <Button full variant="link" onClick={() => go('A516', undefined, true)}>
              Cancelar
            </Button>
          </div>
        </Overlay>
      </div>
    )
  return (
    <div className="p-flow p3-lease-list">
      <div className="p2-property-result">
        <Feedback icon="security" title="Demostración completada">
          No se modificaron la estancia ni sus accesos.
        </Feedback>
        <ListRow
          leading="history"
          title="Ver historial de ocupación"
          onOpen={onHistory ?? (() => future('Historial', 'P3'))}
        />
        <ListRow leading="userPlus" title="Asignar un nuevo inquilino" onOpen={() => go('A523')} />
      </div>
      <Actions primary="Volver a alquileres" accept={() => go('A501')} />
    </div>
  )
}
