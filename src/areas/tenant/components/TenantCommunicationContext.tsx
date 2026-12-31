import { usePrivate } from '../../../entities/session/flow'
import { PropertySummary } from '../../../entities/session/Summaries'
import { MessageThread } from '../../../entities/communication/MessageThread'
import { Button, ChatBubble, ListRow } from '../../../shared/ui'

export function TenantCommunicationContext() {
  const { main, session, go } = usePrivate()
  const lease = session.lease
  if (!lease) return null
  const help = main.startsWith('I7')
  if (['I605', 'I606', 'I609'].includes(main))
    return (
      <aside
        className="p-context p-card p-flow"
        aria-label="Vista previa de conversación de ejemplo"
      >
        <ListRow leading="user" title="Diego Rojas" detail="Administrador · ejemplo" />
        <MessageThread>
          <ChatBubble own>Hola, Diego. ¿Cómo se calculó el agua?</ChatBubble>
          <ChatBubble>
            Dividimos S/ 240 entre cinco departamentos. A cada uno le toca S/ 48.
          </ChatBubble>
          <ListRow
            leading="file"
            title="Agua-julio.pdf"
            detail="Sin archivo disponible"
            onOpen={() => go('I503')}
          />
        </MessageThread>
        <Button full variant="soft" onClick={() => go('I601')}>
          Volver al chat
        </Button>
      </aside>
    )
  return (
    <aside
      className="p-context p-card p-flow"
      aria-label={help ? 'Ayuda de ejemplo' : 'Contexto de mensajes de ejemplo'}
    >
      <PropertySummary title={lease.building} detail={`${lease.unit} · ejemplo`} image="verde" />
      {help ? (
        <>
          <h3>¿Qué necesitas?</h3>
          <ListRow leading="circleHelp" title="Preguntas frecuentes" onOpen={() => go('I701')} />
          <ListRow leading="search" title="Buscar en ayuda" onOpen={() => go('I702')} />
          <ListRow leading="maintenance" title="Reportar un problema" onOpen={() => go('I704')} />
          <ListRow leading="clipboardList" title="Mis solicitudes" onOpen={() => go('I707')} />
          <Button full variant="soft" onClick={() => go('I601')}>
            Escribir a Diego
          </Button>
        </>
      ) : (
        <>
          <h3>Compartido · ejemplo</h3>
          <ListRow
            leading="file"
            title="Agua-julio.pdf"
            detail="Sin archivo disponible"
            onOpen={() => go('I503')}
          />
          <Button full variant="soft" onClick={() => go('I502')}>
            Ver detalle del agua
          </Button>
          <Button full variant="neutral" onClick={() => go('I606')}>
            Ver archivos de ejemplo
          </Button>
        </>
      )}
    </aside>
  )
}
