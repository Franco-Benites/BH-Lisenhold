import { Overlay } from '../../../shared/ui'
import { ContactSummary } from '../../../entities/session/Summaries'
import { Actions, usePrivate } from '../../../entities/session/flow'
export function SignOut() {
  const { data, api, view, root, go, admin, login } = usePrivate()
  const close = () => go(root, undefined, true)
  return (
    <Overlay title="Cerrar sesión" open={view === 'A1313' || view === 'I904'} onDismiss={close}>
      <div className="p-flow">
        <ContactSummary
          profile={data.profile}
          detail={admin ? 'Administrador' : 'Los Olivos · Dpto. 302'}
        />
        <p>
          {admin
            ? 'Vas a salir de este dispositivo. Para volver a gestionar tus inmuebles, ingresa con tu correo y contraseña.'
            : '¿Quieres salir de este dispositivo? Para volver a entrar necesitarás tu usuario y contraseña.'}
        </p>
        <Actions
          primary="Cerrar sesión"
          icon="logOut"
          variant="destructive"
          secondary={admin ? 'Seguir aquí' : 'Cancelar'}
          accept={() => {
            api.logout()
            go(login, undefined, true)
          }}
          cancel={close}
        />
      </div>
    </Overlay>
  )
}
