import { useEffect, useState } from 'react'
import { usePrivate } from '../../../entities/session/flow'
import { Button, Feedback, ListRow, Notice, SegmentedControl } from '../../../shared/ui'

export function NotificationInbox({
  read,
  setRead,
  onOpenProof,
}: {
  read: boolean
  setRead: (read: boolean) => void
  onOpenProof: () => void
}) {
  const { go, back, view, commit } = usePrivate()
  const [unreadOnly, setUnreadOnly] = useState(view === 'A207')
  useEffect(() => {
    if (view === 'A207' && !read) go('A206', undefined, true)
  }, [view, read])
  if (view === 'A207' && !read) return null
  return (
    <div className="p-flow p3-lease-list">
      <Notice icon="info">Avisos de demostración. No corresponden a movimientos reales.</Notice>
      <SegmentedControl
        label="Filtrar notificaciones"
        items={['Todas', 'Sin leer']}
        value={unreadOnly ? 1 : 0}
        onChange={(index) => setUnreadOnly(index === 1)}
      />
      {unreadOnly && read ? (
        <Feedback icon="notifications" title="Estás al día" tone="info">
          No tienes avisos sin leer.
        </Feedback>
      ) : (
        <>
          <ListRow
            leading="payments"
            title="Comprobante de ejemplo"
            detail={read ? 'Leído · Cobros' : 'Sin leer · Cobros'}
            onOpen={onOpenProof}
          />
          <ListRow
            leading="visit"
            title="Solicitud de visita de ejemplo"
            detail={read ? 'Leído · Visitas' : 'Sin leer · Visitas'}
            onOpen={() => go('A1102')}
          />
          <ListRow
            leading="maintenance"
            title="Reporte de ejemplo"
            detail={read ? 'Leído · Solicitudes' : 'Sin leer · Solicitudes'}
            onOpen={() => go('A910')}
          />
          <ListRow
            leading="lease"
            title="Alquiler de ejemplo por vencer"
            detail={read ? 'Leído · Alquileres' : 'Sin leer · Alquileres'}
            onOpen={() => go('A512')}
          />
        </>
      )}
      {!(unreadOnly && read) && (
        <Button
          variant="soft"
          icon="checkCheck"
          onClick={() =>
            commit(() => {
              setRead(true)
              setUnreadOnly(true)
              go('A207', 'Avisos marcados como leídos.')
            })
          }
        >
          Marcar todas como leídas
        </Button>
      )}
      <div className="p-actions">
        {unreadOnly && read ? (
          <Button full onClick={() => setUnreadOnly(false)}>
            Ver todas
          </Button>
        ) : (
          <Button full icon="settings" onClick={() => go('A1305')}>
            Configurar avisos
          </Button>
        )}
        <Button full variant="link" onClick={back}>
          Volver
        </Button>
      </div>
    </div>
  )
}
