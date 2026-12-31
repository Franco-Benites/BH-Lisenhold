import { useRef, useState } from 'react'
import { Notice, Feedback, Button, TextArea, Select, Field, FileRow } from '../../../shared/ui'
import { Actions, usePrivate } from '../../../entities/session/flow'
import { imageUpload } from '../../../shared/utils/upload'
export function SupportRequest() {
  const { api, data, view, go, commit, future } = usePrivate()
  const [email, setEmail] = useState(data.profile.email),
    [topic, setTopic] = useState('Acceso de inquilinos'),
    [text, setText] = useState('')
  const [attachment, attach] = useState<File>(),
    [error, fail] = useState(''),
    [busy, setBusy] = useState(false),
    [ticket, setTicket] = useState(0)
  const input = useRef<HTMLInputElement>(null)
  const back = () => go('A1310')
  if (view === 'A1319')
    return (
      <>
        <Feedback title="Recibimos tu mensaje" icon="mailCheck">
          Tu consulta es la N.º {ticket}. Correo de respuesta de prueba: {email}. No se ha enviado
          ningún correo.
        </Feedback>
        <Actions
          primary="Volver a ayuda"
          accept={back}
          secondary="Ir al inicio"
          cancel={() => future('Inicio', 'P2')}
        />
      </>
    )
  return (
    <form
      className="p-flow"
      onSubmit={(e) => {
        e.preventDefault()
        if (!text.trim()) {
          fail('Escribe tu consulta.')
          return
        }
        commit(() => {
          setTicket(api.support())
          attach(undefined)
          setText('')
          go('A1319', undefined, true)
        })
      }}
    >
      <Select
        label="Tema"
        icon="security"
        items={['Acceso de inquilinos', 'Cobros', 'Servicios', 'Catálogo', 'Otro tema']}
        value={topic}
        update={setTopic}
      />
      <Field
        label="Correo de respuesta"
        icon="mail"
        type="email"
        value={email}
        update={setEmail}
        required
      />
      <TextArea
        label="Mensaje"
        value={text}
        update={setText}
        placeholder="Envié la invitación de acceso y aún no llega. ¿Cómo reviso el estado de entrega?"
      />
      <input
        ref={input}
        type="file"
        hidden
        accept="image/jpeg,image/png"
        onChange={async (e) => {
          const f = e.target.files?.[0]
          if (!f) return
          setBusy(true)
          try {
            await imageUpload(f)
            attach(f)
            fail('')
          } catch (e) {
            fail((e as Error).message)
          } finally {
            setBusy(false)
          }
        }}
      />
      {attachment ? (
        <FileRow
          name={attachment.name}
          detail={Math.ceil(attachment.size / 1024) + ' KB'}
          remove
          onOpen={() => {
            attach(undefined)
            input.current!.value = ''
          }}
        />
      ) : (
        <Button variant="soft" icon="paperclip" onClick={() => input.current?.click()}>
          Adjuntar captura
        </Button>
      )}
      <Notice icon="eyeOff">Oculta los datos personales en la captura.</Notice>
      {error && <Notice tone="danger">{error}</Notice>}
      <Actions
        primary="Enviar consulta"
        icon="send"
        disabled={busy}
        secondary="Cancelar"
        cancel={back}
      />
    </form>
  )
}
