import { usePrivate } from '../../../entities/session/flow'
import { PropertySummary } from '../../../entities/session/Summaries'
import { Button, ListRow, Notice, SegmentedControl } from '../../../shared/ui'

export function TenantHome({ onSubmitProof }: { onSubmitProof: () => void }) {
  const { main, session, go, future } = usePrivate()
  const lease = session.lease
  if (!lease) return <Notice icon="info">No hay una estancia disponible.</Notice>
  return (
    <div className="p-flow p4-balance p4-home">
      <PropertySummary title={lease.building} detail={lease.unit} image="verde" />
      <div className="p4-home-columns">
        <div className="p-flow p4-home-main">
          <Notice icon="info">
            Los movimientos y montos son ejemplos, no corresponden a tu estancia real.
          </Notice>
          <SegmentedControl
            label="Actividad de mi estancia"
            items={['Este mes', 'Historial']}
            value={main === 'I204' ? 1 : 0}
            onChange={(index) => go(index ? 'I204' : 'I201')}
          />
          {main === 'I204' ? (
            <>
              <h2>Movimientos de ejemplo</h2>
              <ListRow
                leading="payments"
                title="Pago confirmado · ejemplo"
                detail="Julio 2026"
                onOpen={() => go('I412')}
              />
              <ListRow leading="file" title="Comprobante de ejemplo" onOpen={() => go('I416')} />
              <ListRow
                leading="lease"
                title="Contrato"
                detail="Sin archivo real"
                onOpen={() => go('I302')}
              />
              <Button full onClick={() => go('I414')}>
                Ver historial de pagos de ejemplo
              </Button>
              <Button full variant="soft" onClick={() => go('I501')}>
                Ver servicios de ejemplo
              </Button>
            </>
          ) : (
            <>
              <span>Total de julio · ejemplo</span>
              <p className="p4-amount">S/ 1,310</p>
              <ListRow leading="lease" title="Alquiler" end="S/ 1,200" onOpen={() => go('I305')} />
              <ListRow
                leading="water"
                title="Agua"
                detail="Reparto de ejemplo"
                end="S/ 48"
                onOpen={() => go('I502')}
              />
              <ListRow leading="payments" title="Luz" end="S/ 62" onOpen={() => go('I504')} />
              <Button full onClick={onSubmitProof}>
                Enviar comprobante
              </Button>
              <Button
                full
                variant="soft"
                className="p4-home-mobile-notices"
                onClick={() => go('I202')}
              >
                Ver notificaciones de ejemplo
              </Button>
              <Button full variant="link" onClick={() => go('I302')}>
                Ver contrato
              </Button>
              <Button full variant="link" onClick={() => go('I205')}>
                Ver ejemplo sin conexión
              </Button>
            </>
          )}
        </div>
        <aside className="p4-home-alerts p-flow" aria-label="Avisos recientes de ejemplo">
          <h2>Avisos recientes · ejemplos</h2>
          <ListRow
            leading="conversations"
            title="Mensaje de ejemplo"
            detail="Sin mensaje real"
            onOpen={() => go('I601')}
          />
          <ListRow
            leading="water"
            title="Agua de ejemplo"
            detail="S/ 48"
            onOpen={() => go('I502')}
          />
          <ListRow
            leading="payments"
            title="Pago del mes de ejemplo"
            detail="Vencimiento ilustrativo"
            onOpen={() => go('I417')}
          />
          <Button full variant="soft" onClick={() => go('I202')}>
            Ver notificaciones de ejemplo
          </Button>
        </aside>
      </div>
    </div>
  )
}
