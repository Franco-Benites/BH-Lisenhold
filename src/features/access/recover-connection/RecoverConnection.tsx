import { useState } from 'react'
import { Feedback, Button, Notice } from '../../../shared/ui'
export function RecoverConnection({ retry, close }: { retry: () => boolean; close: () => void }) {
  const [error, set] = useState(false)
  return (
    <>
      <Feedback tone="warning" icon="wifiOff" title="No se guardó el cambio">
        Revisa tu conexión y vuelve a intentarlo. Conservamos los datos en el formulario.
      </Feedback>
      {error && (
        <Notice tone="warning">Sigues sin conexión. Revisa la red y vuelve a intentar.</Notice>
      )}
      <div className="p-actions">
        <Button full icon="refreshCw" onClick={() => set(!retry())}>
          Reintentar
        </Button>
        <Button full variant="link" onClick={close}>
          Volver al formulario
        </Button>
      </div>
    </>
  )
}
