import { useState } from 'react'
import { Button, Field, Select, Metric, Notice, Feedback, Overlay } from '../../../shared/ui'
import { Actions, useFlow } from '../../../entities/session/flow'
export function RecoverAccess() {
  const { api, admin, view, login, go, commit, message } = useFlow()
  const [user, setUser] = useState(api.identifier)
  const [why, reason] = useState('Perdí acceso a mi correo'),
    [show, open] = useState(false)
  const [key, setKey] = useState(''),
    [again, setAgain] = useState(''),
    [error, setError] = useState('')
  const exit = () => go(login, undefined, true)
  if (view === 'I108') {
    const draft =
      'Hola, necesito ayuda con mi acceso a BH-Lisenhold. Motivo: ' +
      why +
      '. Usuario: ' +
      user.trim() +
      '.'
    return (
      <form
        className="p-flow"
        onSubmit={(e) => {
          e.preventDefault()
          open(true)
        }}
      >
        <p>Pide un nuevo acceso a quien administra tu alquiler.</p>
        <Field
          label="Usuario del departamento"
          value={user}
          update={setUser}
          icon="home"
          required
        />
        <Select
          label="Motivo"
          items={[
            'Perdí acceso a mi correo',
            'No recibí el código',
            'Venció mi clave temporal',
            'Otro motivo',
          ]}
          icon="mail"
          value={why}
          update={reason}
        />
        <Notice tone="info" icon="shieldCheck">
          Diego verificará tu identidad antes de renovar el acceso. Nunca envíes tu contraseña.
        </Notice>
        <Actions
          primary="Pedir ayuda por WhatsApp"
          icon="contact"
          secondary="Volver al ingreso"
          cancel={exit}
        />
        <Overlay title="Mensaje para el administrador" open={show} onDismiss={() => open(false)}>
          <div className="p-flow">
            <p>{draft}</p>
            <Notice>Demostración. No se enviará ningún mensaje.</Notice>
            <Button
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(draft)
                  open(false)
                  message('Mensaje copiado.')
                } catch {
                  setError('Selecciona el texto para copiarlo.')
                }
              }}
            >
              Copiar mensaje
            </Button>
            {error}
          </div>
        </Overlay>
      </form>
    )
  }
  if (view === 'A105')
    return (
      <>
        <Feedback title="Solicitud enviada" icon="mailCheck" tone="info">
          Si hay una cuenta con este correo, recibirás un enlace para renovar la contraseña.
        </Feedback>
        <Button
          variant="soft"
          icon="mail"
          onClick={() =>
            commit(() => {
              if (api.verify(api.code) === 'ok') go('A106')
              else setError('Enlace vencido o inválido. Solicita uno nuevo.')
            })
          }
        >
          Abrir enlace de prueba
        </Button>
        {error && <Notice tone="danger">{error}</Notice>}
        <Actions
          primary="Volver al ingreso"
          accept={exit}
          secondary="Reenviar enlace"
          cancel={() =>
            commit(() => {
              api.resend()
              setError('')
              message('Solicitud de reenvío registrada en la demo.')
            })
          }
        />
      </>
    )
  if (view === 'I107')
    return (
      <>
        <Feedback icon="shieldCheck" title="Contraseña actualizada">
          Ya puedes ingresar con tu nueva contraseña y el usuario de tu departamento.
        </Feedback>
        <Actions primary="Volver al ingreso" accept={exit} />
      </>
    )
  if (view === 'I106' || view === 'A106')
    return (
      <form
        className="p-flow"
        onSubmit={(e) => {
          e.preventDefault()
          if (key !== again) {
            setError('Las contraseñas no coinciden.')
            return
          }
          commit(() => {
            if (api.reset(key) !== 'ok')
              go(admin ? 'A104' : 'I104', 'El enlace o código venció. Vuelve a solicitarlo.', true)
            else
              go(
                admin ? 'A101' : 'I107',
                admin ? 'Contraseña actualizada. Ingresa con tu nueva clave.' : undefined,
                true,
              )
          })
        }}
      >
        <p>
          {admin
            ? 'Crea una contraseña exclusiva para administrar tus inmuebles.'
            : 'Elige una contraseña que puedas recordar y que no uses en otra cuenta.'}
        </p>
        <Field
          label="Contraseña nueva"
          type="password"
          icon="security"
          value={key}
          update={setKey}
          autoComplete="new-password"
          minLength={8}
          placeholder="Mínimo 8 caracteres"
          required
        />
        <Field
          label={admin ? 'Repetir contraseña' : 'Repite la contraseña'}
          type="password"
          icon="security"
          value={again}
          update={setAgain}
          autoComplete="new-password"
          error={error}
          required
        />
        <Notice tone={admin ? 'plain' : 'info'} icon="shieldCheck">
          Al guardar, se cerrarán las sesiones anteriores.
        </Notice>
        <Actions primary={admin ? 'Guardar y volver al ingreso' : 'Guardar contraseña'} />
      </form>
    )
  return (
    <form
      className="p-flow"
      onSubmit={(e) => {
        e.preventDefault()
        commit(() => {
          api.request(user)
          go(admin ? 'A105' : 'I105')
        })
      }}
    >
      <p>
        {admin
          ? 'Te enviaremos un enlace al correo asociado a tu cuenta.'
          : 'Te enviaremos un código al correo asociado a tu estancia.'}
      </p>
      <Field
        label={admin ? 'Correo electrónico' : 'Usuario del departamento'}
        icon={admin ? 'mail' : 'home'}
        type={admin ? 'email' : 'text'}
        autoComplete="username"
        value={user}
        update={setUser}
        required
      />
      {admin ? (
        <Notice icon="lease">El enlace es de un solo uso.</Notice>
      ) : (
        <>
          <Metric icon="mail" title="Correo de recuperación" detail="l•••@ejemplo.com" />
          <Notice icon="circleHelp">
            Si perdiste el acceso al correo, pide ayuda al administrador.
          </Notice>
        </>
      )}
      <Actions
        primary={admin ? 'Enviar enlace' : 'Enviar código'}
        secondary={admin ? 'Volver al ingreso' : 'Contactar al administrador'}
        cancel={admin ? exit : () => go('I108')}
      />
    </form>
  )
}
