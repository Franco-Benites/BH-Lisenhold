import { usePrivate } from '../../../entities/session/flow'
import { Button, ListRow, Notice, ResultState, SegmentedControl } from '../../../shared/ui'

export function ViewUtilityBill() {
  const { future, main, go } = usePrivate()
  if (main === 'I508')
    return (
      <div className="p-flow p5-demo">
        <Notice icon="info">
          Ejemplo de recibos pendientes. No indica el estado real de tu estancia.
        </Notice>
        <SegmentedControl
          label="Servicios"
          items={['Este mes', 'Consumos']}
          value={0}
          onChange={(index) => {
            if (index) go('I506')
          }}
        />
        <ResultState
          variant="waiting"
          title="Recibos pendientes"
          body="En este escenario todavía no hay recibos de ejemplo para este periodo."
        />
        <Notice icon="info">
          Puedes consultar los movimientos de ejemplo en el historial de tu estancia.
        </Notice>
        <Button full onClick={() => go('I204')}>
          Ver historial
        </Button>
        <Button full variant="soft" onClick={() => go('I501')}>
          Volver a servicios
        </Button>
        <Button full variant="link" onClick={() => go('I601')}>
          Consultar al administrador
        </Button>
      </div>
    )
  const electricity = main === 'I505'
  return (
    <div className="p-flow p5-demo">
      <Notice icon="info">
        Vista ilustrativa. No hay un archivo real disponible para descargar.
      </Notice>
      <div className="p5-preview">
        <div className="p5-preview-heading">
          <strong>BH-Lisenhold</strong>
          <span>Vista previa · ejemplo</span>
        </div>
        <strong>Recibo de {electricity ? 'luz' : 'agua'} · ejemplo</strong>
        <p>Los Olivos · Julio 2026</p>
        <p>{electricity ? 'Medidor del departamento' : 'Consumo compartido del edificio'}</p>
        <dl className="p5-values">
          {electricity ? (
            <>
              <div>
                <dt>Lectura inicial</dt>
                <dd>1,250 kWh</dd>
              </div>
              <div>
                <dt>Lectura final</dt>
                <dd>1,350 kWh</dd>
              </div>
              <div>
                <dt>Total del recibo</dt>
                <dd>S/ 62</dd>
              </div>
            </>
          ) : (
            <>
              <div>
                <dt>Volumen</dt>
                <dd>60 m³</dd>
              </div>
              <div>
                <dt>Departamentos</dt>
                <dd>5</dd>
              </div>
              <div>
                <dt>Total del recibo</dt>
                <dd>S/ 240</dd>
              </div>
            </>
          )}
        </dl>
        <p>{electricity ? 'Consumo de ejemplo: 100 kWh' : 'Tu parte de ejemplo: S/ 48'}</p>
      </div>
      <ListRow
        leading="file"
        title={electricity ? 'Recibo de luz' : 'Recibo de agua'}
        detail="Sin archivo disponible"
      />
      <Button full disabled>
        Descargar recibo
      </Button>
      <Button full variant="link" onClick={() => go('I601')}>
        Consultar al administrador
      </Button>
    </div>
  )
}
