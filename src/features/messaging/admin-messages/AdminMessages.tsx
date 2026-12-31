import { useEffect, useState, type FormEvent } from 'react'
import { usePrivate } from '../../../entities/session/flow'
import {
  demoContacts,
  demoContactLeases,
  type DemoContact,
} from '../../../entities/communication/demo'
import { MessageThread } from '../../../entities/communication/MessageThread'
import { money } from '../../../shared/utils/money'
import {
  Button,
  ChatBubble,
  DemoFilePicker,
  Field,
  Feedback,
  ListRow,
  MessageComposer,
  Notice,
  Overlay,
  SearchField,
  SegmentedControl,
  Select,
  Switch,
  TextArea,
} from '../../../shared/ui'

export function AdminMessages({
  contact,
  selectContact,
  renew,
}: {
  contact: DemoContact
  selectContact: (contact: DemoContact) => void
  renew: () => void
}) {
  const { main, view, go } = usePrivate()
  const [query, setQuery] = useState('')
  const [drafts, setDrafts] = useState<Record<string, string>>({})
  const [files, setFiles] = useState<Record<string, string>>({})
  const draft = drafts[contact.id] ?? ''
  const file = files[contact.id] ?? ''
  const setDraft = (value: string) =>
    setDrafts((previous) => ({ ...previous, [contact.id]: value }))
  const setFile = (value: string) => setFiles((previous) => ({ ...previous, [contact.id]: value }))
  const [error, setError] = useState('')
  const [subject, setSubject] = useState('')
  const [broadcastDraft, setBroadcastDraft] = useState('')
  const [broadcastFile, setBroadcastFile] = useState('')
  const [emailNotice, setEmailNotice] = useState(false)
  const [audience, setAudience] = useState('Los Olivos · ejemplo')
  const [messages, setMessages] = useState<
    Record<string, { text: string; file: string; pending: boolean }>
  >({})
  const message = messages[contact.id]
  const setMessage = (value: { text: string; file: string; pending: boolean }) =>
    setMessages((previous) => ({ ...previous, [contact.id]: value }))
  const [renewalDraft, setRenewalDraft] = useState('')
  const [renewalPreview, setRenewalPreview] = useState('')
  const [renewalFile, setRenewalFile] = useState('')
  const [focusResult, setFocusResult] = useState<'sample' | 'local' | null>(null)
  useEffect(() => {
    if (!focusResult || main !== 'A902') return
    const frame = requestAnimationFrame(() => {
      document.getElementById(`admin-message-${focusResult}`)?.focus()
      setFocusResult(null)
    })
    return () => cancelAnimationFrame(frame)
  }, [focusResult, main])
  function review(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!draft.trim() && !file) {
      setError('Escribe un mensaje o elige un archivo de ejemplo.')
      return
    }
    setError('')
    go('A904')
  }
  function simulate(pending: boolean) {
    setMessage({ text: draft.trim(), file, pending })
    setDraft('')
    setFile('')
    go(pending ? 'A917' : 'A905')
  }
  const chat = ['A902', 'A903', 'A904', 'A905', 'A917'].includes(main)
  const search = query.trim().toLocaleLowerCase('es-PE')
  const matchesSample =
    contact.id === 'chat-lucia' &&
    search &&
    'hola diego cómo se calculó el agua agua julio recibo'
      .toLocaleLowerCase('es-PE')
      .includes(search)
  const matchesLocal =
    search &&
    message &&
    `${message.text} ${message.file}`.toLocaleLowerCase('es-PE').includes(search)
  return (
    <div className="p-flow p6-messages">
      <Notice icon="info">
        Conversaciones de ejemplo aisladas. No se envían mensajes ni se guardan archivos.
      </Notice>
      {(main === 'A901' || main === 'A906') && (
        <>
          {main === 'A901' && (
            <SegmentedControl
              label="Bandeja de ejemplo"
              items={['Chats', 'Solicitudes']}
              value={0}
              onChange={(index) => {
                if (index) go('A910')
              }}
            />
          )}
          <SearchField
            label={main === 'A906' ? 'Para' : 'Buscar conversación'}
            value={query}
            update={setQuery}
            placeholder="Nombre o espacio"
          />
          {demoContacts
            .filter((item) =>
              `${item.name} ${item.detail}`.toLowerCase().includes(query.toLowerCase().trim()),
            )
            .map((item) => (
              <ListRow
                key={item.id}
                leading="user"
                title={item.name}
                detail={`${item.detail} · ejemplo`}
                onOpen={() => {
                  setError('')
                  setQuery('')
                  selectContact(item)
                  go(item.id === 'chat-andres' ? 'A921' : 'A902')
                }}
              />
            ))}
          <Button full variant="soft" icon="maintenance" onClick={() => go('A910')}>
            Solicitudes de ejemplo
          </Button>
          <Button full variant="soft" icon="megaphone" onClick={() => go('A907')}>
            Aviso grupal de ejemplo
          </Button>
          <Button full onClick={() => go('A906')}>
            Nuevo mensaje
          </Button>
        </>
      )}
      {chat && (
        <>
          <ListRow leading="user" title={contact.name} detail={`${contact.detail} · ejemplo`} />
          <MessageThread>
            <small>3 de julio de 2026 · ejemplo</small>
            {contact.id === 'chat-lucia' && (
              <>
                <ChatBubble id="admin-message-sample">
                  Hola, Diego. ¿Cómo se calculó el agua?
                </ChatBubble>
                <ListRow
                  leading="water"
                  title="Agua de julio · ejemplo"
                  detail="Dpto. 302 · S/ 48"
                  onOpen={() => go('A824')}
                />
              </>
            )}
            {contact.id !== 'chat-lucia' && <p>Conversación de ejemplo para {contact.name}.</p>}
            {message && (
              <div className="p6-outgoing">
                {message.file && (
                  <p
                    id={!message.text ? 'admin-message-local' : undefined}
                    tabIndex={!message.text ? -1 : undefined}
                  >
                    {message.file} · selección temporal
                  </p>
                )}
                {message.text && (
                  <ChatBubble own id="admin-message-local">
                    {message.text}
                  </ChatBubble>
                )}
                {message.pending ? (
                  <Button
                    variant="link"
                    onClick={() => {
                      setMessage({ ...message, pending: false })
                      go('A905')
                    }}
                  >
                    Reintentar demostración
                  </Button>
                ) : (
                  <small>Resultado simulado · no enviado</small>
                )}
              </div>
            )}
          </MessageThread>
          <Button full variant="soft" onClick={() => go('A918')}>
            Archivos compartidos de ejemplo
          </Button>
          <Button full variant="link" onClick={() => go('A919')}>
            Buscar en el chat
          </Button>
          <MessageComposer
            value={draft}
            update={(value) => {
              setDraft(value)
              setError('')
            }}
            error={error}
            onReview={review}
            onAttach={() => go('A903')}
          />
        </>
      )}
      <Overlay
        title={`Adjuntar al chat de ${contact.name} · ejemplo`}
        open={view === 'A903'}
        onDismiss={() => go('A902')}
      >
        <div className="p-flow">
          <ListRow leading="user" title={contact.name} detail={`${contact.detail} · ejemplo`} />
          <p>Elige un PDF o imagen para la demostración. No se lee su contenido.</p>
          <DemoFilePicker
            label="Archivo de ejemplo"
            onSelect={(name) => {
              setFile(name)
              setError('')
              go('A904')
            }}
          />
          {contact.id === 'chat-lucia' && (
            <Button
              full
              variant="soft"
              icon="receipt"
              onClick={() => {
                setFile('Agua-julio.pdf · ejemplo')
                go('A904')
              }}
            >
              Usar recibo ilustrativo
            </Button>
          )}
          <Button full variant="link" onClick={() => go('A902')}>
            Volver al chat
          </Button>
        </div>
      </Overlay>
      <Overlay
        title={`Revisar mensaje para ${contact.name} · ejemplo`}
        open={view === 'A904'}
        onDismiss={() => go('A902')}
      >
        <form
          className="p-flow"
          onSubmit={(event) => {
            event.preventDefault()
            if (!draft.trim() && !file) {
              setError('Escribe un mensaje o elige un archivo de ejemplo.')
              return
            }
            simulate(false)
          }}
          noValidate
        >
          {file && (
            <ListRow
              leading="file"
              title={file}
              detail="Selección temporal · no se enviará"
              onOpen={() => {
                setFile('')
                go('A903')
              }}
            />
          )}
          <TextArea
            label="Mensaje"
            value={draft}
            update={(value) => {
              setDraft(value)
              setError('')
            }}
            error={error}
          />
          <Button full type="submit">
            Ver resultado de ejemplo
          </Button>
          <Button
            full
            variant="soft"
            onClick={() => {
              if (!draft.trim() && !file) {
                setError('Escribe un mensaje o elige un archivo de ejemplo.')
                return
              }
              simulate(true)
            }}
          >
            Simular fallo de envío
          </Button>
          <Button full variant="link" onClick={() => go('A902')}>
            Volver al chat
          </Button>
        </form>
      </Overlay>
      {main === 'A918' && (
        <>
          {contact.id === 'chat-lucia' ? (
            <ListRow
              leading="file"
              title="Agua-julio.pdf"
              detail="Recibo de ejemplo · sin archivo"
              onOpen={() => go('A824')}
            />
          ) : (
            <p>No hay archivos compartidos en esta conversación de ejemplo.</p>
          )}
          {message?.file && !message.pending && (
            <ListRow
              leading="file"
              title={message.file}
              detail="Selección temporal de ejemplo · sin archivo"
            />
          )}
          <Button full onClick={() => go('A902')}>
            Volver al chat
          </Button>
        </>
      )}
      {main === 'A919' && (
        <>
          <SearchField label="Buscar en mensajes de ejemplo" value={query} update={setQuery} />
          {matchesSample || matchesLocal ? (
            <ListRow
              leading="search"
              title={
                matchesLocal && !matchesSample
                  ? 'Mensaje local de ejemplo'
                  : 'Agua de julio · ejemplo'
              }
              onOpen={() => {
                setFocusResult(matchesLocal && !matchesSample ? 'local' : 'sample')
                go('A902')
              }}
            />
          ) : search ? (
            <p role="status">No hay coincidencias. Prueba con otra palabra.</p>
          ) : (
            <p>Escribe una palabra para buscar en este ejemplo.</p>
          )}
          <Button full onClick={() => go('A902')}>
            Volver al chat
          </Button>
        </>
      )}
      {(main === 'A907' || main === 'A908') && (
        <form
          className="p-flow"
          onSubmit={(event) => {
            event.preventDefault()
            if (!subject.trim() || !broadcastDraft.trim()) {
              setError('Completa el asunto y el mensaje.')
              return
            }
            setError('')
            go('A908')
          }}
          noValidate
        >
          <Select
            label="Destinatarios de ejemplo"
            value={audience}
            update={setAudience}
            items={['Los Olivos · ejemplo']}
            icon="usersRound"
          />
          <Field
            label="Asunto"
            value={subject}
            update={(value) => {
              setSubject(value)
              setError('')
            }}
          />
          <TextArea
            label="Mensaje"
            value={broadcastDraft}
            update={(value) => {
              setBroadcastDraft(value)
              setError('')
            }}
            error={error}
          />
          <DemoFilePicker
            label="Archivo del aviso de ejemplo"
            triggerLabel="Añadir archivo de ejemplo"
            onSelect={setBroadcastFile}
          />
          {broadcastFile && <p>Selección temporal: {broadcastFile}. No se guarda ni transmite.</p>}
          <div className="p6-actions">
            <Button type="submit" full>
              Revisar aviso de ejemplo
            </Button>
            <Button full variant="link" onClick={() => go('A901')}>
              Cancelar
            </Button>
          </div>
        </form>
      )}
      <Overlay
        title="Confirmar aviso de ejemplo"
        open={view === 'A908'}
        onDismiss={() => go('A907')}
      >
        <div className="p-flow">
          <h3>{subject || 'Aviso de ejemplo'}</h3>
          <p>{audience}</p>
          <p>{broadcastDraft}</p>
          {broadcastFile && <p>{broadcastFile} · selección temporal</p>}
          <Notice icon="info">Ninguna persona recibirá este aviso.</Notice>
          <Switch
            label="Simular aviso por correo"
            checked={emailNotice}
            onChange={setEmailNotice}
          />
          <Button full onClick={() => go('A909')}>
            Ver resultado de ejemplo
          </Button>
          <Button full variant="link" onClick={() => go('A907')}>
            Volver a editar
          </Button>
        </div>
      </Overlay>
      {main === 'A909' && (
        <>
          <Feedback icon="send" title="Aviso simulado">
            No se enviaron mensajes ni correos.
          </Feedback>
          <Button full onClick={() => go('A901')}>
            Volver a mensajes
          </Button>
        </>
      )}
      {main === 'A921' && (
        <>
          <ListRow leading="user" title="Andrés Soto" detail="Alquiler de ejemplo" />
          <ListRow
            leading="lease"
            title="Alquiler de ejemplo"
            detail={demoContactLeases[0].detail}
            end={money(demoContactLeases[0].rent)}
          />
          <p>¿Renovamos en agosto?</p>
          <TextArea
            label="Respuesta de ejemplo"
            value={renewalDraft}
            update={setRenewalDraft}
            error={error}
          />
          <DemoFilePicker
            label="Propuesta de renovación de ejemplo"
            triggerLabel="Adjuntar propuesta de ejemplo"
            onSelect={setRenewalFile}
          />
          {renewalFile && <p>Selección temporal: {renewalFile}. No se guarda ni transmite.</p>}
          {renewalPreview && <p>Vista previa local: {renewalPreview}</p>}
          <div className="p6-actions">
            <Button
              full
              onClick={() => {
                if (!renewalDraft.trim()) {
                  setError('Escribe una respuesta de ejemplo.')
                  return
                }
                setError('')
                setRenewalPreview(renewalDraft.trim())
              }}
            >
              Ver respuesta de ejemplo
            </Button>
            <Button full variant="link" onClick={renew}>
              Preparar renovación de ejemplo
            </Button>
          </div>
        </>
      )}
    </div>
  )
}
