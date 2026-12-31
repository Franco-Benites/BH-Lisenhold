import { Feedback, Notice } from '../../../shared/ui'
import { Actions, useFlow } from '../../../entities/session/flow'
export function StayEndNotice() {
  return (
    <Notice icon="lease" tone="info">
      Si tienes un nuevo alquiler, utiliza las credenciales que te entregó el administrador.
    </Notice>
  )
}
export function StayEnded() {
  const { go } = useFlow()
  return (
    <>
      <Feedback tone="plain" icon="lockKeyhole" title="Tu estancia terminó">
        Tu acceso a este departamento se cerró. Los mensajes, recibos y documentos ya no están
        disponibles.
      </Feedback>
      <StayEndNotice />
      <Actions
        primary="Ingresar con otra cuenta"
        accept={() => go('I101')}
        secondary="Ayuda para ingresar"
        cancel={() => go('I108')}
      />
    </>
  )
}
