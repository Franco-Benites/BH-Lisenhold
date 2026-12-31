import { useState } from 'react'
import { usePrivate } from '../../../entities/session/flow'
import { Button, ListRow, Notice, ResultState, SegmentedControl } from '../../../shared/ui'

export function TenantInbox({ initialRead = false }: { initialRead?: boolean }) {
  const { main, go, future } = usePrivate()
  const [read, setRead] = useState(initialRead)
  const unread = main === 'I203'
  return (
    <div className="p-flow p4-balance">
      <Notice icon="info">Avisos de ejemplo; no se marcará ninguna notificación real.</Notice>
      <SegmentedControl
        label="Filtrar notificaciones"
        items={['Todas', 'Sin leer']}
        value={unread ? 1 : 0}
        onChange={(index) => go(index ? 'I203' : 'I202')}
      />
      {unread && read ? (
        <>
          <ResultState
            headingLevel={2}
            variant="empty"
            title="Estás al día · ejemplo"
            body="No hay avisos de ejemplo sin leer."
          />
          <Button full onClick={() => go('I202')}>
            Ver todas
          </Button>
        </>
      ) : (
        <>
          <h2>Hoy · ejemplos</h2>
          <ListRow
            leading="conversations"
            title="Mensaje de ejemplo"
            detail={read ? 'Leído' : 'Sin leer'}
            onOpen={() => go('I601')}
          />
          <ListRow
            leading="water"
            title="Agua de ejemplo"
            detail="S/ 48"
            onOpen={() => go('I502')}
          />
          <ListRow leading="payments" title="Pago del mes de ejemplo" onOpen={() => go('I417')} />
          <ListRow leading="file" title="Contrato de ejemplo" onOpen={() => go('I302')} />
          <Button
            full
            variant="soft"
            onClick={() => {
              setRead(true)
              go('I203')
            }}
          >
            Marcar ejemplos como leídos
          </Button>
          <Button full onClick={() => go('I804')}>
            Configurar avisos
          </Button>
        </>
      )}
    </div>
  )
}
