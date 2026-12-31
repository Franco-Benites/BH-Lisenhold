import { useRef, useState } from 'react'
import type { DemoLease } from '../../../entities/lease/demo'
import { usePrivate } from '../../../entities/session/flow'
import {
  Avatar,
  Button,
  FileRow,
  FormField,
  Input,
  Notice,
  Overlay,
  Switch,
} from '../../../shared/ui'

export function AttachAddendum({ lease }: { lease: DemoLease }) {
  const { view, go } = usePrivate()
  const [date, setDate] = useState('')
  const [fileName, setFileName] = useState('')
  const [notify, setNotify] = useState(false)
  const fileInput = useRef<HTMLInputElement>(null)
  const reset = () => {
    setDate('')
    setFileName('')
    setNotify(false)
    if (fileInput.current) fileInput.current.value = ''
  }
  const dismiss = () => {
    reset()
    go('A510', undefined, true)
  }
  return (
    <Overlay title="Adjuntar adenda" open={view === 'A511'} onDismiss={dismiss}>
      <form
        className="p-flow"
        onSubmit={(event) => {
          event.preventDefault()
          reset()
          go('A510', 'Demostración: no se guardó ningún archivo.', true)
        }}
      >
        <div className="p2-management-profile">
          <Avatar name={lease.name} />
          <p>
            <strong>{lease.name}</strong>
            <br />
            {lease.detail}
          </p>
        </div>
        <FormField label="Archivo de adenda" required>
          {(props) => (
            <input
              {...props}
              required={false}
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
        <Button
          full
          variant="soft"
          icon="paperclip"
          aria-label={
            fileName ? 'Cambiar archivo de adenda' : 'Seleccionar archivo de adenda obligatorio'
          }
          onClick={() => fileInput.current?.click()}
        >
          {fileName ? 'Cambiar archivo' : 'Seleccionar archivo'}
        </Button>
        <FormField label="Vigente desde" required>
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
        <Switch label="Avisar al inquilino" checked={notify} onChange={setNotify} />
        <Notice icon="info">Esta demostración no guarda archivos ni envía avisos.</Notice>
        <Button full type="submit" disabled={!fileName || !date}>
          Continuar demostración
        </Button>
        <Button full variant="link" onClick={dismiss}>
          Cancelar
        </Button>
      </form>
    </Overlay>
  )
}
