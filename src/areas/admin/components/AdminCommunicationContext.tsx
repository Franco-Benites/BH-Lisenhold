import { usePrivate } from '../../../entities/session/flow'
import { PropertySummary } from '../../../entities/session/Summaries'
import { MessageThread } from '../../../entities/communication/MessageThread'
import type { DemoContact } from '../../../entities/communication/demo'
import { Button, ChatBubble, ListRow } from '../../../shared/ui'

export function AdminCommunicationContext({ contact }: { contact: DemoContact }) {
  const { main, go } = usePrivate()
  if (['A901', 'A918', 'A919'].includes(main))
    return (
      <aside
        className="p-context p-card p-flow"
        aria-label="Vista previa de conversación de ejemplo"
      >
        <ListRow leading="user" title={contact.name} detail={`${contact.detail} · ejemplo`} />
        <MessageThread>
          {contact.id === 'chat-lucia' ? (
            <ChatBubble>Hola, Diego. ¿Cómo se calculó el agua?</ChatBubble>
          ) : (
            <p>Conversación de ejemplo para {contact.name}.</p>
          )}
        </MessageThread>
        <Button
          full
          variant="soft"
          onClick={() => go(contact.id === 'chat-andres' ? 'A921' : 'A902')}
        >
          Abrir conversación de ejemplo
        </Button>
      </aside>
    )
  if (['A902', 'A905', 'A917'].includes(main))
    return (
      <aside className="p-context p-card p-flow" aria-label="Contacto de ejemplo">
        <ListRow leading="user" title={contact.name} detail={`${contact.detail} · ejemplo`} />
        <PropertySummary title={contact.detail} detail="Inmueble de ejemplo" image="verde" />
        {contact.id === 'chat-lucia' && (
          <ListRow leading="water" title="Agua de julio · ejemplo" onOpen={() => go('A824')} />
        )}
        <ListRow
          leading="files"
          title="Archivos compartidos de ejemplo"
          onOpen={() => go('A918')}
        />
        <ListRow leading="maintenance" title="Solicitudes de ejemplo" onOpen={() => go('A910')} />
      </aside>
    )
  return (
    <aside className="p-context p-card p-flow" aria-label="Comunicación de ejemplo">
      <PropertySummary
        title="Mensajes"
        detail="Conversaciones y reportes de ejemplo"
        image="verde"
      />
      <h2>Mensajes y mantenimiento</h2>
      <ListRow
        leading="conversations"
        title="Conversaciones"
        selected={['A901', 'A902', 'A905', 'A906', 'A917', 'A918', 'A919', 'A921'].includes(main)}
        onOpen={() => go('A901')}
      />
      <ListRow
        leading="megaphone"
        title="Avisos grupales"
        selected={['A907', 'A908', 'A909'].includes(main)}
        onOpen={() => go('A907')}
      />
      <ListRow
        leading="maintenance"
        title="Solicitudes"
        selected={['A910', 'A911', 'A912', 'A913', 'A914', 'A915', 'A916', 'A920'].includes(main)}
        onOpen={() => go('A910')}
      />
      <Button full variant="soft" onClick={() => go('A906')}>
        Nuevo mensaje
      </Button>
    </aside>
  )
}
