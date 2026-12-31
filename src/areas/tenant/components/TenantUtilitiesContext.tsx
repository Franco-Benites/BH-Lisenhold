import { usePrivate } from '../../../entities/session/flow'
import { PropertySummary } from '../../../entities/session/Summaries'
import { Button, ListRow } from '../../../shared/ui'

export function TenantUtilitiesContext() {
  const { session, main, go } = usePrivate()
  if (!session.lease) return null
  return (
    <aside className="p-context p-card p-flow" aria-label="Servicios de ejemplo">
      <PropertySummary title={session.lease.building} detail={session.lease.unit} image="verde" />
      <h2>Julio 2026 · ejemplo</h2>
      <ListRow
        leading="water"
        title="Agua"
        detail="Medidor del edificio"
        end="S/ 48"
        selected={main === 'I502' || main === 'I503'}
        onOpen={() => go('I502')}
      />
      <ListRow
        leading="maintenance"
        title="Luz"
        detail="Medidor individual"
        end="S/ 62"
        selected={main === 'I504' || main === 'I505'}
        onOpen={() => go('I504')}
      />
      <ListRow
        leading="reports"
        title="Historial de consumo"
        detail="Durante tu estancia · ejemplo"
        selected={main === 'I506' || main === 'I507'}
        onOpen={() => go('I506')}
      />
      <Button full variant="soft" onClick={() => go('I401')}>
        Ver pagos
      </Button>
    </aside>
  )
}
