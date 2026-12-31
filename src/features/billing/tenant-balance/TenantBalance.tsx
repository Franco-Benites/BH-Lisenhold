import { usePrivate } from '../../../entities/session/flow'
import { Button, ListRow, Notice, SegmentedControl } from '../../../shared/ui'
import './tenant-balance.css'

const amounts = { rent: 120000, water: 4800, electricity: 6200 }
const money = (cents: number) => `S/ ${(cents / 100).toLocaleString('es-PE')}`

export function TenantBalance({ onSubmitProof }: { onSubmitProof: () => void }) {
  const { session, go, main } = usePrivate()
  const history = main === 'I414'
  const settled = main === 'I415'
  const overdue = main === 'I417'
  if (!session.lease) return <Notice icon="info">No hay una estancia disponible.</Notice>
  return (
    <div className="p-flow p4-balance">
      <Notice icon="info">Importes y estados de ejemplo. No representan tu saldo real.</Notice>
      <div>
        <span>Total pendiente de ejemplo</span>
        <p className="p4-amount">
          {settled || history ? 'S/ 0' : money(amounts.rent + amounts.water + amounts.electricity)}
        </p>
      </div>
      <SegmentedControl
        label="Estado de pagos"
        items={['Por pagar', 'Historial']}
        value={history ? 1 : 0}
        onChange={(index) => go(index ? 'I414' : 'I401')}
      />
      {history ? (
        <>
          <h2>Historial de ejemplo</h2>
          <ListRow
            leading="file"
            title="Pago confirmado · ejemplo"
            detail="Julio 2026"
            end="S/ 1,310"
            onOpen={() => go('I412')}
          />
          <ListRow
            leading="file"
            title="Comprobante de ejemplo"
            detail="Sin archivo disponible"
            onOpen={() => go('I416')}
          />
          <Button full variant="soft" onClick={() => go('I415')}>
            Ver ejemplo sin deuda
          </Button>
        </>
      ) : settled ? (
        <>
          <h2>Todo pagado · ejemplo</h2>
          <p>Este estado no representa un saldo real.</p>
          <Button full onClick={() => go('I414')}>
            Ver historial de ejemplo
          </Button>
        </>
      ) : (
        <>
          {overdue && (
            <Notice icon="info">
              Vencimiento de ejemplo. La fecha y el saldo reales requieren el servicio.
            </Notice>
          )}
          <h2>Julio 2026</h2>
          <ListRow
            leading="lease"
            title="Alquiler"
            end={money(amounts.rent)}
            onOpen={() => go('I305')}
          />
          <ListRow
            leading="water"
            title="Agua"
            detail="Reparto de ejemplo"
            end={money(amounts.water)}
          />
          <ListRow leading="payments" title="Luz" end={money(amounts.electricity)} />
          <ListRow
            leading="landmark"
            title="Cómo pagar"
            detail="Medios de pago pendientes de integración"
            onOpen={() => go('I402')}
          />
          <div className="p-actions">
            <Button full icon="upload" onClick={onSubmitProof}>
              Enviar comprobante
            </Button>
          </div>
          {!overdue && (
            <Button full variant="link" onClick={() => go('I417')}>
              Ver ejemplo de pago vencido
            </Button>
          )}
        </>
      )}
    </div>
  )
}
