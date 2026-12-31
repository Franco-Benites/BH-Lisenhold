import { Feedback } from '../../../shared/ui'
import { Actions, useFlow } from '../../../entities/session/flow'
export function SessionExpiry() {
  const { admin, login, go } = useFlow()
  return (
    <>
      <Feedback tone={admin ? 'plain' : 'info'} icon="clock" title="Vuelve a ingresar">
        {admin
          ? 'La sesión terminó por inactividad. Ingresa de nuevo para continuar.'
          : 'Cerramos tu sesión por inactividad. Ingresa otra vez para consultar tu información.'}
      </Feedback>
      <Actions
        primary="Ingresar"
        accept={() => go(login)}
        secondary={admin ? undefined : 'Ayuda para ingresar'}
        cancel={() => go('I108')}
      />
    </>
  )
}
