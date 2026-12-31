import type { DemoResident } from '../../../entities/resident/demo'
import { usePrivate } from '../../../entities/session/flow'
import { Avatar, Button, ListRow, Notice } from '../../../shared/ui'

export function ResidentDetail({
  resident,
  openLease,
  openContract,
  openMessage,
}: {
  resident: DemoResident
  openLease?: () => void
  openContract?: () => void
  openMessage?: () => void
}) {
  const { go, future } = usePrivate()
  return (
    <div className="p-flow p3-lease-list">
      <Notice icon="info">Datos de demostración.</Notice>
      <div className="p2-management-profile">
        <Avatar name={resident.name} />
        <p>
          <strong>{resident.name}</strong>
          <br />
          {resident.detail}
        </p>
      </div>
      <Notice icon="home">{resident.detail}</Notice>
      <ListRow leading="mail" title="Correo" detail={resident.email || 'Sin registrar'} />
      <ListRow leading="smartphone" title="Celular" detail={resident.phone || 'Sin registrar'} />
      <div className="p2-quick-grid">
        <ListRow leading="lease" title="Alquiler" onOpen={openLease ?? (() => go('A501'))} />
        <ListRow leading="payments" title="Cobros" onOpen={() => go('A701')} />
        <ListRow leading="security" title="Acceso" onOpen={() => go('A607')} />
        <ListRow leading="file" title="Contrato" onOpen={openContract ?? (() => go('A501'))} />
      </div>
      <ListRow
        leading="maintenance"
        title="Solicitudes"
        onOpen={() => future('Solicitudes', 'P6')}
      />
      <div className="p-actions">
        <Button full icon="conversations" onClick={openMessage ?? (() => future('Mensajes', 'P6'))}>
          Enviar mensaje
        </Button>
        <Button full variant="link" onClick={() => go('A605')}>
          Editar datos
        </Button>
      </div>
    </div>
  )
}
