import type { DemoLease } from '../../../entities/lease/demo'
import { usePrivate } from '../../../entities/session/flow'
import { Avatar, Badge, Button, KeyValue, ListRow, Notice, Text } from '../../../shared/ui'
import { money } from '../../../shared/utils/money'

export function LeaseDetail({ lease, onHistory }: { lease: DemoLease; onHistory?: () => void }) {
  const { go, future, amountsHidden } = usePrivate()
  return (
    <div className="p-flow p3-lease-list">
      <Notice icon="info">Datos de demostración.</Notice>
      <div className="p2-management-profile">
        <Avatar name={lease.name} />
        <p>
          <strong>{lease.name}</strong>
          <br />
          {lease.detail}
        </p>
      </div>
      <div className="p3-lease-amount">
        <div>
          <span>Renta mensual</span>
          <Text as="p" variant="amount" weight={700}>
            {amountsHidden ? 'Monto oculto' : money(lease.rent)}
          </Text>
        </div>
        <Badge tone={lease.status === 1 ? 'warning' : 'success'}>
          {lease.status === 1 ? 'Por vencer' : 'Vigente'}
        </Badge>
      </div>
      <div className="p3-lease-facts">
        <KeyValue label="Inicio" value="Fecha de ejemplo" />
        <KeyValue label="Vencimiento" value="Fecha de ejemplo" />
        <KeyValue label="Día de pago" value="Cada día 5" />
        <KeyValue label="Garantía" value={amountsHidden ? 'Monto oculto' : money(lease.rent)} />
      </div>
      <div className="p2-quick-grid">
        <ListRow leading="file" title="Contrato" onOpen={() => go('A510')} />
        <ListRow leading="payments" title="Cobros" onOpen={() => go('A701')} />
        <ListRow leading="security" title="Accesos" onOpen={() => go('A607')} />
        <ListRow
          leading="history"
          title="Historial"
          onOpen={onHistory ?? (() => future('Historial', 'P3'))}
        />
      </div>
      <ListRow leading="pencil" title="Editar condiciones" onOpen={() => go('A519')} />
      <div className="p-actions">
        <Button full onClick={() => go(lease.status === 1 ? 'A521' : 'A513')}>
          Renovar alquiler
        </Button>
        <Button full variant="link" onClick={() => go('A515')}>
          Finalizar estancia
        </Button>
      </div>
    </div>
  )
}
