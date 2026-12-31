import { usePrivate } from '../../../entities/session/flow'
import { Badge, Button, KeyValue, ListRow, Notice, Timeline } from '../../../shared/ui'

export function ProofStatus({ onCorrect }: { onCorrect: () => void }) {
  const { main, go, future } = usePrivate()
  const observed = main === 'I410'
  const preview = main === 'I416'
  return (
    <div className="p-flow p4-balance">
      <Notice icon="info">
        Estado de ejemplo. No se envió ningún archivo ni se modificó un pago.
      </Notice>
      {preview ? (
        <>
          <h2>Vista previa del comprobante</h2>
          <KeyValue label="Periodo" value="Julio 2026" />
          <KeyValue label="Método" value="Transferencia" />
          <KeyValue label="Monto de ejemplo" value="S/ 1,310" />
          <ListRow leading="file" title="Comprobante de ejemplo" detail="Archivo no disponible" />
          <Button full disabled>
            Descargar archivo
          </Button>
          <Button full variant="link" onClick={() => go('I409')}>
            Volver al seguimiento
          </Button>
        </>
      ) : (
        <>
          <span>Julio de 2026 · ejemplo</span>
          <div className="p4-status-heading">
            <p className="p4-amount">S/ 1,310</p>
            <Badge tone="warning">
              {observed ? 'Por corregir · ejemplo' : 'En revisión · ejemplo'}
            </Badge>
          </div>
          {observed ? (
            <>
              <Notice icon="info">
                Ejemplo de observación: el comprobante no se ve completo. No necesitas repetir el
                pago.
              </Notice>
              <p>Mensaje de ejemplo: «¿Puedes enviar una imagen completa del comprobante?»</p>
            </>
          ) : (
            <>
              <ListRow
                leading="file"
                title="Comprobante de ejemplo"
                detail="En revisión"
                onOpen={() => go('I416')}
              />
              <h2>Seguimiento de ejemplo</h2>
              <Timeline
                steps={[
                  ['Envío ilustrado', 'No se envió ningún archivo.'],
                  ['Revisión ilustrada', 'No hay una revisión real en curso.'],
                ]}
              />
              <Notice icon="info">
                Una revisión real requiere el servicio y la verificación del administrador.
              </Notice>
            </>
          )}
          <div className="p-actions">
            {observed ? (
              <Button full onClick={onCorrect}>
                Reemplazar archivo
              </Button>
            ) : (
              <>
                <Button full onClick={() => go('I410')}>
                  Ver ejemplo de corrección
                </Button>
                <Button full variant="soft" onClick={() => go('I412')}>
                  Ver ejemplo de confirmación
                </Button>
              </>
            )}
            <Button full variant="link" onClick={() => go('I401')}>
              Volver a pagos
            </Button>
            <Button full variant="link" onClick={() => go('I601')}>
              Consultar al administrador
            </Button>
          </div>
        </>
      )}
    </div>
  )
}
