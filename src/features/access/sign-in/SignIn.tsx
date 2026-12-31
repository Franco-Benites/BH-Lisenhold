import { useState } from 'react'
import { Field, Switch, Notice, CodeInput } from '../../../shared/ui'
import { Actions, useFlow } from '../../../entities/session/flow'

import { masked } from '../../../entities/session/model'
import { ContactSummary } from '../../../entities/session/Summaries'
export function SignIn() {
  const { admin, api, go, view, commit } = useFlow()
  const [user, setUser] = useState(api.identifier)
  const [pass, setPass] = useState(api.preset)
  const [remember, setRemember] = useState(false)
  const error = view === 'A103' || view === 'I103'
  function submit() {
    switch (api.start(user, pass, remember)) {
      case 'active':
        go(admin ? 'A211' : 'I201', 'Acceso verificado.', true)
        break
      case 'activate':
        go('I102')
        break
      case 'challenge':
        go('A102')
        break
      case 'ended':
        go('I905')
        break
      case 'invalid':
        go(admin ? 'A103' : 'I103', undefined, true)
    }
  }
  return (
    <form
      className="p-flow"
      onSubmit={(e) => {
        e.preventDefault()
        commit(submit)
      }}
    >
      {(!error || !admin) && (
        <p>
          {admin
            ? 'Usa tu correo de administrador.'
            : 'Usa el acceso que te entregó el administrador.'}
        </p>
      )}
      <Field
        label={admin ? 'Correo electrónico' : 'Usuario del departamento'}
        icon={admin ? 'mail' : 'home'}
        autoComplete="username"
        type={admin ? 'email' : 'text'}
        value={user}
        update={setUser}
        required
      />
      <Field
        label="Contraseña"
        icon="security"
        autoComplete="current-password"
        type="password"
        value={pass}
        update={setPass}
        required
        aria-invalid={error}
        aria-describedby={error ? 'signin-error' : undefined}
      />
      {error ? (
        <div id="signin-error">
          <Notice tone="danger" icon="circleAlert">
            {admin
              ? 'El correo o la contraseña no coinciden. Inténtalo de nuevo.'
              : 'No pudimos iniciar sesión. Revisa el usuario y la contraseña.'}
          </Notice>
        </div>
      ) : admin ? (
        <Switch label="Recordarme en este equipo" checked={remember} onChange={setRemember} />
      ) : (
        <Notice icon="shieldCheck">
          Tu cuenta solo muestra la información de tu estancia actual.
        </Notice>
      )}
      {api.closed && (
        <button
          type="button"
          className="p-demo-code"
          onClick={() => {
            api.next()
            setPass(api.preset)
            go('I101', 'Nueva estancia de prueba. Usa la clave Nueva302!', true)
          }}
        >
          Iniciar otra estancia de prueba
        </button>
      )}
      <Actions
        primary={error ? (admin ? 'Reintentar' : 'Volver a intentar') : 'Ingresar'}
        secondary={admin ? 'Olvidé mi contraseña' : '¿Olvidaste tu contraseña?'}
        cancel={() => go(admin ? 'A104' : 'I104')}
      />
    </form>
  )
}
export function Challenge() {
  const { api, admin, go, message, commit } = useFlow()
  const [value, update] = useState(''),
    [error, setError] = useState('')
  function submit() {
    const test = api.purpose === 'test'
    const result = api.verify(value)
    if (result !== 'ok') {
      setError(
        result === 'expired'
          ? 'El código venció. Pide otro código.'
          : 'Código incorrecto. Revisa los seis dígitos.',
      )
      return
    }
    if (!admin) go('I106')
    else go(test ? 'A1317' : 'A211', test ? 'Verificación correcta.' : 'Acceso verificado.', true)
  }
  return (
    <form
      className="p-flow"
      onSubmit={(e) => {
        e.preventDefault()
        commit(submit)
      }}
    >
      <p>
        {admin
          ? 'Ingresa el código enviado a ' +
            masked(api.demoMailbox) +
            ' para acceder desde este dispositivo.'
          : 'Escribe el código de seis dígitos que enviamos a l•••@ejemplo.com.'}
      </p>
      <CodeInput value={value} update={update} error={error} />
      <Notice tone={admin ? 'info' : 'plain'} icon="shieldCheck">
        {admin
          ? 'No compartas el código con nadie.'
          : 'El código es de un solo uso. No lo compartas con nadie.'}
      </Notice>
      <button type="button" className="p-demo-code" onClick={() => update(api.code)}>
        Usar código de prueba · {api.code}
      </button>
      <Actions
        primary={admin ? 'Verificar e ingresar' : 'Verificar código'}
        secondary="Enviar otro código"
        cancel={() =>
          commit(() => {
            api.resend()
            update('')
            setError('')
            message('Nuevo código simulado disponible.')
          })
        }
      />
    </form>
  )
}
export function Activation() {
  const { api, go, commit } = useFlow()
  const [pass, setPass] = useState(''),
    [again, setAgain] = useState(''),
    [error, setError] = useState('')
  if (!api.holder) return null
  return (
    <form
      className="p-flow"
      onSubmit={(e) => {
        e.preventDefault()
        if (pass !== again) {
          setError('Las contraseñas no coinciden.')
          return
        }
        commit(() => {
          if (api.reset(pass) === 'ok') go('I201', 'Acceso activado.', true)
          else go('I101', 'La clave temporal venció. Solicita otro acceso.', true)
        })
      }}
    >
      <ContactSummary profile={api.holder} detail="Los Olivos · Dpto. 302" />
      <p>Tu clave temporal se usa una sola vez. Elige una contraseña para esta estancia.</p>
      <Field
        label="Nueva contraseña"
        type="password"
        autoComplete="new-password"
        icon="security"
        value={pass}
        update={setPass}
        placeholder="Mínimo 8 caracteres"
        minLength={8}
        required
      />
      <Field
        label="Repite la contraseña"
        type="password"
        autoComplete="new-password"
        icon="security"
        value={again}
        update={setAgain}
        error={error}
        required
      />
      <Notice tone="info" icon="lease">
        La próxima vez, ingresa con el usuario olivos302 y tu nueva contraseña.
      </Notice>
      <Actions primary="Activar y entrar" />
    </form>
  )
}
