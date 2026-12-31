import { usePrivate } from '../../../entities/session/flow'
import { Button, KeyValue, Notice, SegmentedControl } from '../../../shared/ui'
import { MeterSeries } from '../../../entities/utility/ui/MeterSeries'

export function ConsumptionHistory() {
  const { main, go, future } = usePrivate()
  const electricity = main === 'I507'
  const values = electricity ? [100, 90, 96, 92, 97, 88] : [60, 55, 62, 58, 54, 51]
  const unit = electricity ? 'kWh' : 'm³'
  return (
    <div className="p-flow p5-demo">
      <Notice icon="info">Serie ilustrativa; no representa consumos reales.</Notice>
      <SegmentedControl
        label="Periodo de servicios"
        items={['Este mes', 'Consumos']}
        value={1}
        onChange={(index) => {
          if (!index) go('I501')
        }}
      />
      <SegmentedControl
        label="Servicio"
        items={['Agua', 'Luz']}
        variant="chips"
        value={electricity ? 1 : 0}
        onChange={(index) => go(index ? 'I507' : 'I506')}
      />
      <p>Diciembre 2026 · {electricity ? 'Departamento' : 'Edificio'} · ejemplo</p>
      <p className="p4-amount">
        {values[5]} {unit}
      </p>
      <MeterSeries values={values} unit={unit} />
      <KeyValue label="Noviembre · ejemplo" value={`${values[4]} ${unit}`} />
      <KeyValue label="Diciembre · ejemplo" value={`${values[5]} ${unit}`} />
      <div className="p5-highlight">
        <span>Comparación ilustrativa</span>
        <strong>{electricity ? '9 kWh' : '3 m³'} menos que en noviembre</strong>
      </div>
      <Button full variant="link" onClick={() => go('I601')}>
        Consultar al administrador
      </Button>
    </div>
  )
}
