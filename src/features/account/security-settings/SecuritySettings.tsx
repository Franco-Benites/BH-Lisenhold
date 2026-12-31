import { useState } from 'react'
import {
  Metric,
  Notice,
  ListRow,
  Field,
  Switch,
  Button,
  KeyValue,
  Feedback,
} from '../../../shared/ui'
import { masked } from '../../../entities/session/model'
import { Actions, usePrivate } from '../../../entities/session/flow'
function Password() {
  const { admin, api, go, commit } = usePrivate()
  const [current, setCurrent] = useState(''),
    [pass, setPass] = useState(''),
    [again, setAgain] = useState(''),
    [other, setOther] = useState(true),
    [err, setErr] = useState('')
  return (
    <form
      className="p-flow"
      onSubmit={(e) => {
        e.preventDefault()
        if (pass !== again) {
          setErr('Las contraseñas no coinciden.')
          return
        }
        if (current === pass) {
          setErr('Usa una clave diferente de la actual.')
          return
        }
        commit(() => {
          if (!api.change(current, pass, other)) {
            setErr('La contraseña actual es incorrecta.')
            return
          }
          go(admin ? 'A1306' : 'I810', admin ? 'Contraseña actualizada.' : undefined, true)
        })
      }}
    >
      <Field
        label="Contraseña actual"
        type="password"
        icon="security"
        autoComplete="current-password"
        value={current}
        update={setCurrent}
        required
        error={err.startsWith('La contraseña actual') ? err : undefined}
      />
      <Field
        label={admin ? 'Contraseña nueva' : 'Nueva contraseña'}
        type="password"
        icon="lease"
        autoComplete="new-password"
        value={pass}
        update={setPass}
        placeholder="Mínimo 8 caracteres"
        minLength={8}
        required
      />
      <Field
        label={admin ? 'Repetir contraseña' : 'Repite la nueva contraseña'}
        type="password"
        icon="security"
        autoComplete="new-password"
        value={again}
        update={setAgain}
        required
        error={!err.startsWith('La contraseña actual') ? err : undefined}
      />
      {admin && <Switch label="Cerrar otras sesiones" checked={other} onChange={setOther} />}
      <Notice icon={admin ? 'mail' : 'shieldCheck'} tone={admin ? 'plain' : 'info'}>
        {admin
          ? 'El aviso por correo se simula en esta versión.'
          : 'Al cambiar la contraseña, se cerrarán las otras sesiones de tu cuenta.'}
      </Notice>
      <Actions
        primary={admin ? 'Guardar contraseña' : 'Actualizar contraseña'}
        icon={admin ? 'check' : undefined}
        secondary="Olvidé mi contraseña"
        cancel={() => {
          api.logout()
          go(admin ? 'A104' : 'I104', undefined, true)
        }}
      />
    </form>
  )
}
export function SecuritySettings() {
  const { view, api, admin, data, go, session, commit, refresh, future } = usePrivate()
  const count = session.devices.length
  if (view === 'I806' || view === 'A1307') return <Password />
  if (view === 'I810')
    return (
      <>
        <Feedback title="Contraseña actualizada" icon="shieldCheck">
          Tu sesión actual sigue abierta. Cerramos las sesiones de los demás dispositivos.
        </Feedback>
        <Metric
          icon={session.devices[0].desktop ? 'monitor' : 'smartphone'}
          title="Este dispositivo"
          detail="Sesión activa"
        />
        <Actions primary="Volver a seguridad" accept={() => go('I805')} />
      </>
    )
  if (view === 'A1317')
    return (
      <>
        <Metric icon="shieldCheck" title="Verificación activa" detail="Correo de seguridad" />
        <KeyValue label="Destino" value={masked(data.profile.email)} />
        <p>Al ingresar desde un equipo nuevo te pediremos un código enviado a este correo.</p>
        <Button
          variant="soft"
          icon="send"
          onClick={() =>
            commit(() => {
              api.testCode()
              go('A102')
            })
          }
        >
          Enviar código de prueba
        </Button>
        <Notice icon="security">No compartas tus códigos. Nuestro equipo no te los pedirá.</Notice>
        <Actions primary="Volver a seguridad" accept={() => go('A1306')} />
      </>
    )
  return (
    <>
      <Metric
        icon="shieldCheck"
        title={admin ? 'Protección de tu cuenta' : 'Acceso vigente'}
        detail={admin ? 'Último acceso · Hoy' : 'Usuario del departamento · ' + api.identifier}
      />
      {!admin && <h3>Cuenta</h3>}
      <div>
        <ListRow
          title="Cambiar contraseña"
          leading={admin ? 'lease' : 'security'}
          onOpen={() => go(admin ? 'A1307' : 'I806')}
        />
        {admin && (
          <ListRow
            title="Verificación en dos pasos"
            leading="shield"
            end="Activa"
            onOpen={() => go('A1317')}
          />
        )}
        <ListRow
          title={admin ? 'Dispositivos conectados' : 'Sesiones abiertas'}
          leading="monitorSmartphone"
          end={admin ? count : undefined}
          detail={admin ? undefined : count + (count === 1 ? ' dispositivo' : ' dispositivos')}
          onOpen={() => go(admin ? 'A1308' : 'I901')}
        />
      </div>
      <h3>Privacidad</h3>
      {admin ? (
        <>
          <div>
            <Switch
              label="Ocultar montos al iniciar"
              checked={data.hideAmounts}
              onChange={(hideAmounts) => {
                api.patch({ hideAmounts })
                refresh()
              }}
            />
            <Switch
              label="Bloqueo por inactividad"
              checked={data.idleLock}
              onChange={(idleLock) => {
                api.patch({ idleLock })
                refresh()
              }}
            />
          </div>
          <Notice icon="security">
            Las cuentas de los inquilinos se administran por separado.
          </Notice>
          {data.hideAmounts && (
            <Button variant="soft" onClick={() => go('A212')}>
              Ver resumen con montos ocultos
            </Button>
          )}
          <Actions
            primary="Ver accesos de inquilinos"
            accept={() => future('Accesos de inquilinos', 'P3')}
          />
        </>
      ) : (
        <>
          <p>
            El usuario pertenece al departamento. Solo tú y el administrador tienen acceso a los
            datos de tu estancia.
          </p>
          <Notice icon="lease">
            Si cambias de departamento, solicita un nuevo acceso al administrador.
          </Notice>
          <Actions
            primary="Ver sesiones"
            accept={() => go('I901')}
            secondary="Volver al perfil"
            cancel={() => go('I801')}
          />
        </>
      )}
    </>
  )
}
