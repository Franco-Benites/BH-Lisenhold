import { Feedback, Notice, Overlay, Metric } from '../../../shared/ui'
import { SessionDevice } from '../../../entities/session/Summaries'
import { Actions, usePrivate } from '../../../entities/session/flow'
export function ManageSessions() {
  const { session, api, admin, view, go, commit } = usePrivate()
  const current = session.devices.find((d) => d.current)!
  const other = session.devices.find((d) => !d.current)
  if (view === 'I903')
    return (
      <>
        <Feedback icon="shieldCheck" title="La otra sesión se cerró">
          Solo queda tu sesión actual.
        </Feedback>
        <Metric
          icon={current.desktop ? 'monitor' : 'smartphone'}
          title="Este dispositivo"
          detail={current.detail}
        />
        <Actions primary="Volver a seguridad" accept={() => go('I805')} />
      </>
    )
  const show = () => go(admin ? 'A1320' : 'I902')
  const close = () => go(admin ? 'A1308' : 'I901', undefined, true)
  const change = () => go(admin ? 'A1307' : 'I806')
  return (
    <>
      {!admin && <p>Revisa los dispositivos con acceso a tu cuenta.</p>}
      <h3>Sesión actual</h3>
      <SessionDevice device={current} />
      {other ? (
        <>
          <h3>Otro dispositivo</h3>
          <SessionDevice device={other} onOpen={show} />
        </>
      ) : (
        <Notice tone="success" icon="shieldCheck">
          Solo queda tu sesión actual.
        </Notice>
      )}
      <Notice tone={admin ? 'info' : 'warning'} icon={admin ? 'shieldCheck' : 'shieldAlert'}>
        Si no reconoces un dispositivo, cierra esa sesión y cambia tu contraseña.
      </Notice>
      {other ? (
        <>
          <Actions
            primary={admin ? 'Cerrar otra sesión' : 'Cerrar la otra sesión'}
            icon="logOut"
            variant={admin ? 'destructive' : 'neutral'}
            accept={show}
            secondary="Cambiar contraseña"
            cancel={change}
          />
          <Overlay
            title="Cerrar otra sesión"
            open={view === 'A1320' || view === 'I902'}
            onDismiss={close}
          >
            <div className="p-flow">
              <Metric
                icon={other.desktop ? 'monitor' : 'smartphone'}
                title={other.name}
                detail={other.detail}
              />
              <p>
                Se pedirá la contraseña para volver a ingresar desde ese dispositivo. Esta sesión
                seguirá activa.
              </p>
              <Actions
                primary={admin ? 'Confirmar cierre' : 'Cerrar la otra sesión'}
                variant="destructive"
                icon={admin ? 'logOut' : undefined}
                secondary={admin ? 'Mantener sesión' : 'Cancelar'}
                cancel={close}
                accept={() =>
                  commit(() => {
                    api.revoke(other.id)
                    go(
                      admin ? 'A1308' : 'I903',
                      admin ? 'Se cerró la otra sesión.' : undefined,
                      true,
                    )
                  })
                }
              />
            </div>
          </Overlay>
        </>
      ) : (
        <Actions
          primary="Volver a seguridad"
          accept={() => go(admin ? 'A1306' : 'I805')}
          secondary="Cambiar contraseña"
          cancel={change}
        />
      )}
    </>
  )
}
