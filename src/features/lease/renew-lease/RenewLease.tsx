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
  ListRow,
  Notice,
  Surface,
} from '../../../shared/ui'
import { inputAmount, parseCents } from '../../../shared/utils/money'

export function RenewLease({ lease }: { lease: DemoLease }) {
  const { main, go } = usePrivate()
  const [start, setStart] = useState('')
  const [end, setEnd] = useState('')
  const [rent, setRent] = useState(() => inputAmount(lease.rent))
  const [fileName, setFileName] = useState('')
  const fileInput = useRef<HTMLInputElement>(null)
  let validAmount = true
  try {
    parseCents(rent)
  } catch {
    validAmount = false
  }
  if (main === 'A514' || main === 'A522')
    return (
      <div className="p-flow p3-lease-list">
        <div className="p2-property-result">
          <Feedback icon="calendarCheck" title="Demostración completada">
            No se renovó ningún contrato ni se enviaron avisos.
          </Feedback>
          <Surface tone="panel" radius="md" padding={0}>
            <ListRow
              leading="notifications"
              title="Aviso de ejemplo"
              detail="No se envió ninguna notificación."
            />
          </Surface>
        </div>
        <Actions primary="Ver alquileres" accept={() => go('A501')} />
      </div>
    )
  return (
    <form
      className="p-flow p3-lease-list"
      onSubmit={(event) => {
        event.preventDefault()
        setFileName('')
        go(main === 'A521' ? 'A522' : 'A514')
      }}
    >
      <Notice icon="info">Datos de demostración. La renovación no se guardará.</Notice>
      <div className="p2-management-profile">
        <Avatar name={lease.name} />
        <p>
          <strong>{lease.name}</strong>
          <br />
          {lease.detail}
        </p>
      </div>
      <FormField label={main === 'A521' ? 'Inicio' : 'Nuevo inicio'} required>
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
      <FormField label={main === 'A521' ? 'Fin' : 'Nueva fecha de fin'} required>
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
      <FormField label="Alquiler mensual" required>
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
      <FormField label="Documento de renovación">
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
      <Notice icon="security" tone="info">
        La continuidad de la cuenta y el historial se verificará al integrar el servicio.
      </Notice>
      <Actions
        primary="Confirmar demostración"
        secondary="Volver"
        disabled={!validAmount}
        cancel={() => go('A502')}
      />
    </form>
  )
}
