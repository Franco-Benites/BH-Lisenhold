import { usePrivate } from '../../../entities/session/flow'
import { PropertySummary } from '../../../entities/session/Summaries'
import { Badge, Button, ListRow, Notice } from '../../../shared/ui'

export function TenantStayContext() {
  const { main, session, go, future } = usePrivate()
  const lease = session.lease
  if (!lease) return null
  if (main.startsWith('I2'))
    return (
      <aside className="p-context p-card p-flow p4-context" aria-label="Contexto de la estancia">
        <PropertySummary title={lease.building} detail={lease.unit} image="verde" />
        <h2>Mi estancia</h2>
        <ListRow
          leading="notifications"
          title="Notificaciones"
          selected={main === 'I202' || main === 'I203'}
          onOpen={() => go('I202')}
        />
        <ListRow
          leading="history"
          title="Historial"
          selected={main === 'I204'}
          onOpen={() => go('I204')}
        />
        <ListRow leading="file" title="Mi contrato" onOpen={() => go('I302')} />
        <ListRow leading="payments" title="Mis pagos" onOpen={() => go('I401')} />
        <Button full variant="soft" icon="contact" onClick={() => go('I601')}>
          Escribir al administrador
        </Button>
      </aside>
    )
  if (main.startsWith('I4'))
    return (
      <aside className="p-context p-card p-flow p4-context" aria-label="Contexto de la estancia">
        <PropertySummary title={lease.building} detail={lease.unit} image="verde" />
        <div className="p4-status-heading">
          <h2>Julio 2026 · ejemplo</h2>
          <Badge tone="warning">Estado ilustrativo</Badge>
        </div>
        <p className="p4-amount">{main === 'I415' ? 'S/ 0' : 'S/ 1,310'}</p>
        <Notice icon="info">Estos importes no representan tu saldo real.</Notice>
        <ListRow
          leading="payments"
          title="Detalle del mes"
          selected={main === 'I401'}
          onOpen={() => go('I401')}
        />
        <ListRow
          leading="landmark"
          title="Cómo pagar"
          selected={main === 'I402' || main === 'I403'}
          onOpen={() => go('I402')}
        />
        <ListRow
          leading="file"
          title="Seguimiento de ejemplo"
          selected={['I409', 'I410', 'I416'].includes(main)}
          onOpen={() => go('I409')}
        />
        <Button full variant="soft" icon="contact" onClick={() => go('I601')}>
          Consultar al administrador
        </Button>
      </aside>
    )
  return (
    <aside className="p-context p-card p-flow">
      <PropertySummary title={lease.building} detail={lease.unit} image="verde" />
      <h3>Mi estancia</h3>
      <ListRow
        leading="file"
        title="Contrato"
        selected={main === 'I302'}
        onOpen={() => go('I302')}
      />
      <ListRow
        leading="lease"
        title="Alquiler mensual"
        selected={main === 'I305'}
        onOpen={() => go('I305')}
      />
      <ListRow
        leading="user"
        title="Administrador"
        selected={main === 'I304'}
        onOpen={() => go('I304')}
      />
      <Button full variant="soft" icon="payments" onClick={() => go('I401')}>
        Ir a pagos
      </Button>
    </aside>
  )
}
