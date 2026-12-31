import { usePrivate } from '../../../entities/session/flow'
import { Button, ListRow, Notice } from '../../../shared/ui'

export function ChargeBreakdown() {
  const { go, main } = usePrivate()
  const electricity = main === 'I504'
  return (
    <div className="p-flow p5-demo">
      <Notice icon="info">Este cálculo es un ejemplo y no representa un cargo real.</Notice>
      <div>
        <span>{electricity ? 'Tu consumo' : 'Tu parte'} de julio · ejemplo</span>
        <p className="p4-amount">{electricity ? 'S/ 62' : 'S/ 48'}</p>
      </div>
      <ListRow
        leading={electricity ? 'maintenance' : 'water'}
        title={electricity ? 'Luz del departamento' : 'Agua compartida'}
        detail="Los Olivos · Julio 2026 · ejemplo"
      />
      <dl className="p5-values">
        {electricity ? (
          <>
            <div>
              <dt>Lectura anterior</dt>
              <dd>1,250 kWh</dd>
            </div>
            <div>
              <dt>Lectura actual</dt>
              <dd>1,350 kWh</dd>
            </div>
            <div>
              <dt>Consumo</dt>
              <dd>100 kWh</dd>
            </div>
          </>
        ) : (
          <>
            <div>
              <dt>Consumo del edificio</dt>
              <dd>60 m³</dd>
            </div>
            <div>
              <dt>Total del recibo</dt>
              <dd>S/ 240</dd>
            </div>
            <div>
              <dt>Departamentos</dt>
              <dd>5</dd>
            </div>
          </>
        )}
      </dl>
      <div className="p5-highlight">
        <span>
          {electricity ? 'Precio por kWh · S/ 0.62 · ejemplo' : 'En partes iguales · ejemplo'}
        </span>
        <strong>{electricity ? '100 × S/ 0.62 = S/ 62' : 'S/ 240 ÷ 5 = S/ 48'}</strong>
      </div>
      <p>
        {electricity
          ? 'El monto ilustrativo corresponde a la diferencia entre dos lecturas.'
          : 'El consumo ilustrativo corresponde a todo el edificio.'}
      </p>
      <Button full onClick={() => go(electricity ? 'I505' : 'I503')}>
        Ver recibo de ejemplo
      </Button>
      <Button full variant="link" onClick={() => go('I607')}>
        Consultar al administrador
      </Button>
    </div>
  )
}
