import type { DemoLease } from '../../../entities/lease/demo'
import { usePrivate } from '../../../entities/session/flow'
import { Button, KeyValue, ListRow, Notice, Surface } from '../../../shared/ui'
import { money } from '../../../shared/utils/money'

export function ContractPreview({ lease }: { lease: DemoLease }) {
  const { back, go, amountsHidden } = usePrivate()
  return (
    <div className="p-flow p3-lease-list">
      <Notice icon="info">Vista de demostración. No hay ningún archivo adjunto.</Notice>
      <ListRow leading="file" title="Contrato de ejemplo" detail="Vista previa" />
      <Surface tone="panel" radius="md" padding={24} className="p-flow">
        <small>Vista de ejemplo</small>
        <h3>Contrato de alquiler</h3>
        <p>
          {lease.detail}
          <br />
          {lease.name}
        </p>
        <KeyValue label="Inicio" value="Fecha de ejemplo" />
        <KeyValue label="Fin" value="Fecha de ejemplo" />
        <KeyValue
          label="Renta mensual"
          value={amountsHidden ? 'Monto oculto' : money(lease.rent)}
        />
      </Surface>
      <div className="p-actions">
        <Button full icon="paperclip" onClick={() => go('A511')}>
          Adjuntar adenda
        </Button>
        <Button full variant="link" onClick={back}>
          Volver al alquiler
        </Button>
      </div>
    </div>
  )
}
