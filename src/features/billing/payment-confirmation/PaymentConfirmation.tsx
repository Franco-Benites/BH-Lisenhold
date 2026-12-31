import { usePrivate } from '../../../entities/session/flow'
import { Button, KeyValue, ListRow, Notice, ResultState } from '../../../shared/ui'

export function PaymentConfirmation() {
  const { go } = usePrivate()
  return (
    <div className="p-flow p4-balance">
      <ResultState
        headingLevel={2}
        variant="success"
        title="Pago confirmado · ejemplo"
        body="Esta pantalla no confirma un pago real."
      />
      <KeyValue label="Total de ejemplo" value="S/ 1,310" />
      <KeyValue label="Medio" value="Transferencia" />
      <KeyValue label="Saldo de ejemplo" value="S/ 0" />
      <ListRow
        leading="file"
        title="Comprobante de ejemplo"
        detail="Sin archivo real"
        onOpen={() => go('I416')}
      />
      <Notice icon="info">La confirmación y la constancia requieren el servicio de cobros.</Notice>
      <Button full onClick={() => go('I413')}>
        Ver constancia de ejemplo
      </Button>
      <Button full variant="link" onClick={() => go('I414')}>
        Ir al historial
      </Button>
    </div>
  )
}
