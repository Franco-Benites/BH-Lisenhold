import { usePrivate } from '../../../entities/session/flow'
import { Button, ListRow, Notice, SegmentedControl } from '../../../shared/ui'

export function BrowseUtilities() {
  const { go, future } = usePrivate()
  return (
    <div className="p-flow p5-demo">
      <Notice icon="info">Montos y recibos ilustrativos; no representan cargos reales.</Notice>
      <div>
        <span>Servicios de julio · ejemplo</span>
        <p className="p4-amount">S/ 110</p>
      </div>
      <SegmentedControl
        label="Servicios"
        items={['Este mes', 'Consumos']}
        value={0}
        onChange={(index) => index && go('I506')}
      />
      <ListRow
        leading="water"
        title="Agua"
        detail="Reparto entre 5 · ejemplo"
        end="S/ 48"
        onOpen={() => go('I502')}
      />
      <ListRow
        leading="maintenance"
        title="Luz"
        detail="Medidor individual"
        end="S/ 62"
        onOpen={() => go('I504')}
      />
      <h3>Recibos</h3>
      <ListRow
        leading="file"
        title="Recibo de agua de ejemplo"
        detail="Vista ilustrativa"
        onOpen={() => go('I503')}
      />
      <ListRow
        leading="file"
        title="Recibo de luz de ejemplo"
        detail="Vista ilustrativa"
        onOpen={() => go('I505')}
      />
      <Button full variant="soft" onClick={() => go('I508')}>
        Ver ejemplo sin recibos
      </Button>
      <Button full onClick={() => go('I401')}>
        Ver total de julio
      </Button>
      <Button full variant="link" onClick={() => go('I601')}>
        Consultar al administrador
      </Button>
    </div>
  )
}
