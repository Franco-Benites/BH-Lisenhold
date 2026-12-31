import { Button, KeyValue, ListRow, Notice } from '../../../shared/ui'

export function ViewReceipt({
  person,
  amount,
  onBack,
  onAdjust,
}: {
  person: string
  amount: string
  onBack: () => void
  onAdjust?: () => void
}) {
  return (
    <div className="p-flow p4-balance">
      <Notice icon="info">
        Vista de ejemplo. No hay una constancia real ni un archivo para descargar.
      </Notice>
      <h2>Constancia de pago · ejemplo</h2>
      <KeyValue label="Titular de ejemplo" value={person} />
      <KeyValue label="Periodo" value="Julio 2026" />
      <KeyValue label="Monto de ejemplo" value={amount} />
      <ListRow leading="file" title="Constancia no disponible" detail="Vista ilustrativa" />
      <Button full disabled>
        Descargar constancia
      </Button>
      {onAdjust && (
        <Button full variant="soft" onClick={onAdjust}>
          Corregir cobro de ejemplo
        </Button>
      )}
      <Button full variant="link" onClick={onBack}>
        Volver
      </Button>
    </div>
  )
}
