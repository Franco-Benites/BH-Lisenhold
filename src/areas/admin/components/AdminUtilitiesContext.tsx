import { usePrivate } from '../../../entities/session/flow'
import { PropertySummary } from '../../../entities/session/Summaries'
import { Button, ListRow } from '../../../shared/ui'

export function AdminUtilitiesContext() {
  const { go, view } = usePrivate()
  const water = [
    'A801',
    'A802',
    'A803',
    'A804',
    'A805',
    'A806',
    'A807',
    'A808',
    'A809',
    'A817',
    'A818',
    'A821',
    'A827',
    'A828',
    'A829',
  ].includes(view)
  const electricity = ['A810', 'A811', 'A812', 'A813', 'A822'].includes(view)
  const expense = ['A814', 'A815'].includes(view)
  const bills = ['A816', 'A823', 'A824', 'A825'].includes(view)
  const consumption = ['A819', 'A826', 'A830'].includes(view)
  return (
    <aside className="p-context p-card p-flow" aria-label="Servicios de ejemplo">
      <PropertySummary
        title="Los Olivos · ejemplo"
        detail="5 departamentos sintéticos"
        image="verde"
      />
      <ListRow leading="water" title="Agua compartida" selected={water} onOpen={() => go('A803')} />
      <ListRow
        leading="maintenance"
        title="Luz individual"
        selected={electricity}
        onOpen={() => go('A810')}
      />
      <ListRow
        leading="receipt"
        title="Gastos comunes"
        selected={expense}
        onOpen={() => go('A814')}
      />
      <ListRow leading="file" title="Recibos" selected={bills} onOpen={() => go('A823')} />
      <ListRow
        leading="reports"
        title="Consumos"
        selected={consumption}
        onOpen={() => go('A819')}
      />
      <Button full variant="soft" onClick={() => go('A802')}>
        Nuevo recibo
      </Button>
    </aside>
  )
}
