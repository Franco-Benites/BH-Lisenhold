import { useState, useRef } from 'react'
import {
  Notice,
  Field,
  Switch,
  ListRow,
  Overlay,
  Icon,
  Button,
  type IconName,
} from '../../../shared/ui'
import { imageUpload } from '../../../shared/utils/upload'
import { ContactSummary, UnitIdentity } from '../../../entities/session/Summaries'
import { maskedPhone } from '../../../entities/session/model'
import { Actions, usePrivate } from '../../../entities/session/flow'
export function EditProfile() {
  const { api, go, admin, commit, data, session, main, view, root } = usePrivate()
  const [draft, set] = useState(data.profile),
    [image, update] = useState(draft.photo),
    [error, fail] = useState('')
  const input = useRef<HTMLInputElement>(null),
    [busy, loading] = useState(false)
  function choose(camera: boolean) {
    const el = input.current!
    if (camera) el.setAttribute('capture', 'user')
    else el.removeAttribute('capture')
    el.value = ''
    el.click()
  }
  if (main === 'I803')
    return (
      <>
        <UnitIdentity profile={data.profile} lease={session.lease!} edit={() => go('I802')} />
        <Notice tone="success" icon="check">
          Se guardaron tus datos de contacto.
        </Notice>
        <div>
          <ListRow leading="mail" title="Correo" detail={data.profile.email} />
          <ListRow leading="smartphone" title="Celular" detail={maskedPhone(data.profile.phone)} />
          <ListRow leading="home" title="Usuario del departamento" detail={api.identifier} />
        </div>
        <Actions primary="Volver al perfil" accept={() => go('I801')} />
      </>
    )
  const close = () => go(main, undefined, true)
  const items: [IconName, string, () => void][] = [
    ['camera', 'Cámara', () => choose(true)],
    ['images', 'Fotos', () => choose(false)],
    admin
      ? ['folderOpen', 'Archivos', () => choose(false)]
      : [
          'trash2',
          'Quitar',
          () => {
            update('')
            fail('')
          },
        ],
  ]
  return (
    <form
      className="p-flow"
      onSubmit={(e) => {
        e.preventDefault()
        if (!draft.name.trim()) {
          fail('Escribe tu nombre.')
          return
        }
        commit(() => {
          api.patch({
            profile: { ...draft, name: draft.name.trim(), email: draft.email.trim().toLowerCase() },
          })
          go(admin ? 'A1301' : 'I803', admin ? 'Perfil actualizado.' : undefined)
        })
      }}
    >
      <ContactSummary
        profile={draft}
        detail={admin ? 'Cambiar foto' : 'Inquilina'}
        icon="camera"
        label="Cambiar foto"
        action={() => {
          update(draft.photo)
          fail('')
          go(admin ? 'A1321' : 'I809')
        }}
      />
      <Field
        label="Nombre"
        icon="user"
        value={draft.name}
        update={(name) => set({ ...draft, name })}
        required
        maxLength={70}
        autoComplete="name"
      />
      <Field
        label={admin ? 'Correo de acceso' : 'Correo de contacto'}
        icon="mail"
        type="email"
        value={draft.email}
        update={(email) => set({ ...draft, email })}
        required
        autoComplete="email"
      />
      <Field
        label={admin ? 'Teléfono de contacto' : 'Celular'}
        icon={admin ? 'phone' : 'smartphone'}
        type="tel"
        title="Usa un número de celular peruano de 9 dígitos"
        pattern="(\+51 *)?9( *[0-9]){8}"
        value={draft.phone}
        update={(phone) => set({ ...draft, phone })}
        required
        autoComplete="tel"
      />
      {admin && (
        <Switch
          label="Mostrar mi celular al inquilino"
          checked={draft.visible}
          onChange={(visible) => set({ ...draft, visible })}
        />
      )}
      <Notice icon={admin ? 'info' : 'shieldCheck'}>
        {admin
          ? 'Las visitas del catálogo solo ven los medios de contacto que habilites.'
          : 'Tu usuario es olivos302. Solo el administrador puede cambiar el acceso del departamento.'}
      </Notice>
      {error && view === main && <Notice tone="danger">{error}</Notice>}
      <Actions
        primary="Guardar cambios"
        icon={admin ? 'check' : undefined}
        secondary="Cancelar"
        cancel={() => go(root)}
      />
      <Overlay
        title={admin ? 'Cambiar foto' : 'Foto de perfil'}
        open={view === 'A1321' || view === 'I809'}
        onDismiss={() => {
          fail('')
          close()
        }}
        busy={busy}
      >
        <div className="p-flow">
          <ContactSummary
            profile={{ ...draft, photo: image }}
            detail={admin ? 'Administrador' : 'Foto actual'}
          />
          <div className="p-photo-actions">
            {items.map(([icon, text, act]) => (
              <button type="button" key={text} onClick={act} disabled={busy}>
                <Icon name={icon} />
                {text}
              </button>
            ))}
          </div>
          <input
            type="file"
            accept="image/png,image/jpeg"
            hidden
            ref={input}
            onChange={async (e) => {
              const file = e.target.files?.[0]
              if (!file) return
              loading(true)
              try {
                update((await imageUpload(file)).src)
                fail('')
              } catch (e) {
                fail((e as Error).message)
              } finally {
                loading(false)
              }
            }}
          />
          <Notice icon={admin ? 'image' : 'profile'}>
            {admin
              ? 'Elige una imagen cuadrada en formato JPG o PNG.'
              : 'Esta foto identifica tu perfil durante la estancia actual.'}
          </Notice>
          {error && <Notice tone="danger">{error}</Notice>}
          <Actions
            primary="Guardar foto"
            icon={admin ? 'check' : undefined}
            disabled={busy}
            accept={() => {
              set({ ...draft, photo: image })
              fail('')
              close()
            }}
            secondary="Cancelar"
            cancel={() => {
              fail('')
              close()
            }}
          />
        </div>
      </Overlay>
    </form>
  )
}
