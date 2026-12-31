import { useEffect, useState, type FormEvent } from 'react'
import { usePrivate } from '../../../entities/session/flow'
import {
  Avatar,
  Button,
  ChatBubble,
  DemoFilePicker,
  IconButton,
  ListRow,
  MessageComposer,
  Notice,
  Overlay,
  SearchField,
  SegmentedControl,
  TextArea,
} from '../../../shared/ui'
import { assets } from '../../../entities/session/model'
import { MessageThread } from '../../../entities/communication/MessageThread'

type DemoMessage = { text: string; attachment?: string; pending: boolean }

// This component holds its drafts only in memory and is keyed by the active stay.
export function TenantMessages() {
  const { main, view, go } = usePrivate()
  const [draft, setDraft] = useState('')
  const [attachment, setAttachment] = useState('')
  const [error, setError] = useState('')
  const [query, setQuery] = useState('')
  const [message, setMessage] = useState<DemoMessage | null>(null)
  const [focusResult, setFocusResult] = useState<'sample' | 'local' | null>(null)
  useEffect(() => {
    if (!focusResult || main !== 'I601') return
    const frame = requestAnimationFrame(() => {
      document.getElementById(`tenant-message-${focusResult}`)?.focus()
      setFocusResult(null)
    })
    return () => cancelAnimationFrame(frame)
  }, [focusResult, main])

  function review(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!draft.trim() && !attachment) {
      setError('Escribe un mensaje o elige un archivo de ejemplo.')
      return
    }
    setError('')
    go('I603')
  }

  function simulate(pending: boolean) {
    setMessage({ text: draft.trim(), attachment: attachment || undefined, pending })
    setDraft('')
    setAttachment('')
    go(pending ? 'I608' : 'I604')
  }

  const chat = ['I601', 'I602', 'I603', 'I604', 'I607', 'I608'].includes(main)
  const files = main === 'I606' || main === 'I609'
  const search = query.trim().toLocaleLowerCase('es-PE')
  const matchesSample =
    search &&
    'hola diego cómo se calculó el agua agua julio recibo'
      .toLocaleLowerCase('es-PE')
      .includes(search)
  const matchesLocal =
    search &&
    message &&
    `${message.text} ${message.attachment ?? ''}`.toLocaleLowerCase('es-PE').includes(search)
  return (
    <div className="p-flow p6-messages">
      <Notice icon="info">
        Conversación de demostración aislada. No se envían mensajes ni se guardan archivos.
      </Notice>
      {chat && (
        <>
          <div className="p6-contact">
            <Avatar name="Diego Rojas" src={assets('diego')} size={46} />
            <span>
              <strong>Diego Rojas</strong>
              <small>Administrador · ejemplo</small>
            </span>
            <IconButton icon="search" label="Buscar en mensajes" onClick={() => go('I605')} />
          </div>
          <MessageThread>
            <small>3 de julio de 2026 · ejemplo</small>
            <ChatBubble own id="tenant-message-sample">
              Hola, Diego. ¿Cómo se calculó el agua?
            </ChatBubble>
            <ChatBubble>
              Dividimos S/ 240 entre 5 departamentos. A cada uno le toca S/ 48.
            </ChatBubble>
            <ListRow
              leading="file"
              title="Agua-julio.pdf"
              detail="Recibo de ejemplo · sin archivo"
              onOpen={() => go('I503')}
            />
            <ChatBubble own>¡Gracias!</ChatBubble>
            {message && (
              <div className="p6-outgoing">
                {message.attachment && (
                  <p
                    className="p6-attachment"
                    id={!message.text ? 'tenant-message-local' : undefined}
                    tabIndex={!message.text ? -1 : undefined}
                  >
                    {message.attachment} · selección temporal
                  </p>
                )}
                {message.text && (
                  <ChatBubble own id="tenant-message-local">
                    {message.text}
                  </ChatBubble>
                )}
                {message.pending ? (
                  <Button
                    variant="link"
                    onClick={() => {
                      setMessage({ ...message, pending: false })
                      go('I604')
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
          <Button full variant="soft" icon="files" onClick={() => go('I606')}>
            Ver archivos compartidos de ejemplo
          </Button>
          <MessageComposer
            value={draft}
            update={(value) => {
              setDraft(value)
              setError('')
            }}
            error={error}
            onReview={review}
            onAttach={() => go('I602')}
          />
        </>
      )}
      <Overlay
        title="Enviar un archivo de ejemplo"
        open={view === 'I602'}
        onDismiss={() => go('I601')}
      >
        <div className="p-flow">
          <ListRow leading="user" title="Diego Rojas" detail="Administrador · ejemplo" />
          <p>Elige una imagen o PDF para revisar el ejemplo. No se lee su contenido.</p>
          <DemoFilePicker
            label="Archivo para el ejemplo"
            onSelect={(name) => {
              setAttachment(name)
              setError('')
              go('I603')
            }}
          />
          <Button full variant="soft" onClick={() => go('I401')}>
            Adjuntar un comprobante desde Pagos
          </Button>
          <Button full variant="link" onClick={() => go('I601')}>
            Volver al chat
          </Button>
        </div>
      </Overlay>
      <Overlay
        title={view === 'I607' ? 'Consulta a Diego' : 'Revisar mensaje de ejemplo'}
        open={view === 'I603' || view === 'I607'}
        onDismiss={() => go(view === 'I607' ? 'I502' : 'I601')}
      >
        <form
          className="p-flow"
          onSubmit={(event) => {
            event.preventDefault()
            if (!draft.trim() && !attachment) {
              setError('Escribe un mensaje o elige un archivo de ejemplo.')
              return
            }
            simulate(false)
          }}
          noValidate
        >
          {view === 'I607' && (
            <>
              <ListRow leading="user" title="Diego Rojas" detail="Administrador · ejemplo" />
              <ListRow
                leading="water"
                title="Agua de julio · ejemplo"
                detail="S/ 48 · escenario ilustrativo"
              />
            </>
          )}
          {attachment && (
            <ListRow
              leading="file"
              title={attachment}
              detail="Selección temporal · no se enviará"
              onOpen={() => {
                setAttachment('')
                go('I602')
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
          <Notice icon="info">
            Los comprobantes de pago se gestionan desde Pagos. Esta demostración no transmite
            archivos.
          </Notice>
          {view === 'I607' && (
            <Button full variant="soft" icon="paperclip" onClick={() => go('I602')}>
              Añadir archivo de ejemplo
            </Button>
          )}
          <Button type="submit" full>
            Ver resultado de ejemplo
          </Button>
          <Button
            full
            variant="soft"
            onClick={() => {
              if (!draft.trim() && !attachment) {
                setError('Escribe un mensaje o elige un archivo de ejemplo.')
                return
              }
              simulate(true)
            }}
          >
            Simular fallo de envío
          </Button>
          <Button full variant="link" onClick={() => go(view === 'I607' ? 'I502' : 'I601')}>
            {view === 'I607' ? 'Volver al detalle' : 'Volver al chat'}
          </Button>
        </form>
      </Overlay>
      {main === 'I605' && (
        <>
          <SearchField
            label="Buscar en mensajes de ejemplo"
            value={query}
            update={setQuery}
            placeholder="Escribe una palabra"
          />
          {matchesSample || matchesLocal ? (
            <ListRow
              leading="search"
              title={
                matchesLocal && !matchesSample
                  ? 'Mensaje local de ejemplo'
                  : 'Agua de julio · ejemplo'
              }
              detail="Conversación con Diego"
              onOpen={() => {
                setFocusResult(matchesLocal && !matchesSample ? 'local' : 'sample')
                go('I601')
              }}
            />
          ) : query.trim() ? (
            <p role="status">No hay coincidencias. Prueba con otra palabra.</p>
          ) : (
            <p>Escribe una palabra para buscar en este ejemplo.</p>
          )}
          <Button full variant="link" onClick={() => go('I601')}>
            Volver al chat
          </Button>
        </>
      )}
      {files && (
        <>
          <SegmentedControl
            label="Contenido compartido de ejemplo"
            items={['Archivos', 'Fotos']}
            value={main === 'I609' ? 1 : 0}
            onChange={(index) => go(index ? 'I609' : 'I606')}
          />
          {main === 'I606' ? (
            <>
              <ListRow
                leading="file"
                title="Agua-julio.pdf"
                detail="Recibo de ejemplo · sin archivo"
                onOpen={() => go('I503')}
              />
              {message?.attachment && !message.pending && (
                <ListRow
                  leading="file"
                  title={message.attachment}
                  detail="Selección temporal de ejemplo · sin archivo"
                />
              )}
            </>
          ) : (
            <p role="status">No hay fotos compartidas en este ejemplo.</p>
          )}
          <Button full onClick={() => go('I601')}>
            Volver al chat
          </Button>
        </>
      )}
    </div>
  )
}
