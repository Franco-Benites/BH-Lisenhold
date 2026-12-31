import { usePrivate } from '../../../entities/session/flow'
import { Button, ListRow, Notice, SegmentedControl } from '../../../shared/ui'

export function PaymentInstructions({ onSubmitProof }: { onSubmitProof: () => void }) {
  const { main, go, future } = usePrivate()
  const wallet = main === 'I403'
  return (
    <div className="p-flow p4-balance">
      <Notice icon="info">
        Medios de pago de ejemplo. No hay una cuenta o número real disponible.
      </Notice>
      <div>
        <span>Monto de ejemplo · Julio 2026</span>
        <p className="p4-amount">S/ 1,310</p>
      </div>
      <p>
        El pago se realiza fuera de la aplicación. La interfaz de envío y revisión es una
        demostración: no lee ni envía archivos.
      </p>
      <SegmentedControl
        label="Medio de pago"
        items={['Transferencia', 'Yape o Plin']}
        value={wallet ? 1 : 0}
        onChange={(index) => go(index ? 'I403' : 'I402')}
      />
      <ListRow
        leading={wallet ? 'smartphone' : 'landmark'}
        title={wallet ? 'Yape o Plin' : 'Transferencia bancaria'}
        detail="Datos no disponibles en la demostración"
      />
      <Notice icon="shieldCheck">
        Consulta los datos reales con el administrador antes de pagar.
      </Notice>
      <div className="p-actions">
        <Button full icon="upload" onClick={onSubmitProof}>
          Ver envío de comprobante
        </Button>
        <Button full variant="link" onClick={() => go('I601')}>
          Consultar al administrador
        </Button>
      </div>
    </div>
  )
}
