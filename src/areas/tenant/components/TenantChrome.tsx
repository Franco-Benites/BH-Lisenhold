import {
  Avatar,
  Button,
  IconButton,
  ListRow,
  NavigationBar,
  Icon,
  type IconName,
  Divider,
} from '../../../shared/ui'
import { Actions, usePrivate, type View } from '../../../entities/session/flow'
import { UnitIdentity } from '../../../entities/session/Summaries'
import { maskedPhone, assets } from '../../../entities/session/model'
import { Brand } from '../../Brand'
const menu: [string, IconName, string][] = [
  ['Inicio', 'home', 'P4'],
  ['Mi alquiler', 'lease', 'P3'],
  ['Pagos', 'payments', 'P4'],
  ['Servicios', 'maintenance', 'P5'],
  ['Mensajes', 'conversations', 'P6'],
  ['Ayuda', 'circleHelp', 'P6'],
]
export function TenantSidebar() {
  const {
    data: { profile },
    main,
    go,
    future,
  } = usePrivate()
  return (
    <aside className="p-side">
      <Brand />
      <nav aria-label="Inquilino">
        {menu.map(([name, icon, phase]) => (
          <button
            key={name}
            aria-current={
              (name === 'Mi alquiler' && (main === 'I907' || main.startsWith('I3'))) ||
              (name === 'Inicio' && main.startsWith('I2')) ||
              (name === 'Pagos' && main.startsWith('I4')) ||
              (name === 'Mensajes' && main.startsWith('I6')) ||
              (name === 'Ayuda' && main.startsWith('I7')) ||
              (name === 'Servicios' && main.startsWith('I5'))
                ? 'page'
                : undefined
            }
            onClick={() =>
              name === 'Inicio'
                ? go('I201')
                : name === 'Mi alquiler'
                  ? go('I907')
                  : name === 'Pagos'
                    ? go('I401')
                    : name === 'Servicios'
                      ? go('I501')
                      : name === 'Mensajes'
                        ? go('I601')
                        : name === 'Ayuda'
                          ? go('I701')
                          : future(name, phase)
            }
          >
            <Icon name={icon} />
            {name}
          </button>
        ))}
      </nav>
      <button
        className="p-who"
        aria-current={main.startsWith('I8') || main.startsWith('I9') ? 'page' : undefined}
        onClick={() => go('I801')}
      >
        <Avatar name={profile.name} src={profile.photo} size={50} />
        <span>
          <strong>{profile.name}</strong>
          <small>Inquilina</small>
        </span>
        <Icon name="ellipsis" />
      </button>
    </aside>
  )
}
export function TenantBottomNavigation() {
  const { go, future, main } = usePrivate()
  return (
    <NavigationBar
      items={[
        { label: 'Inicio', id: 'Inicio', icon: 'home' },
        { label: 'Pagos', id: 'Pagos', icon: 'payments' },
        { label: 'Mensajes', id: 'Mensajes', icon: 'conversations' },
        { label: 'Perfil', id: 'Perfil', icon: 'profile' },
      ]}
      current={
        main.startsWith('I4')
          ? 'Pagos'
          : main.startsWith('I2')
            ? 'Inicio'
            : main.startsWith('I6')
              ? 'Mensajes'
              : 'Perfil'
      }
      onOpen={(id) =>
        id === 'Perfil'
          ? go('I801')
          : id === 'Inicio'
            ? go('I201')
            : id === 'Pagos'
              ? go('I401')
              : go('I601')
      }
    />
  )
}
export function TenantTopbar() {
  const { main, go, future, data } = usePrivate()
  return (
    <header className="p-top">
      <h1 tabIndex={main === 'I907' ? -1 : undefined}>
        {main === 'I201'
          ? `Hola, ${data.profile.name.split(' ')[0]}`
          : main.startsWith('I2')
            ? 'Inicio'
            : main.startsWith('I4')
              ? 'Pagos'
              : main.startsWith('I5')
                ? 'Servicios'
                : main.startsWith('I6')
                  ? 'Mensajes'
                  : main.startsWith('I7')
                    ? 'Ayuda'
                    : main === 'I907'
                      ? 'Fin de mi alquiler'
                      : main.startsWith('I3')
                        ? 'Mi alquiler'
                        : main.startsWith('I9')
                          ? 'Seguridad'
                          : 'Perfil'}
      </h1>
      <IconButton
        variant="disc"
        icon="notifications"
        label="Notificaciones"
        onClick={() => go(main.startsWith('I2') || main.startsWith('I4') ? 'I202' : 'I804')}
      />
      {main !== 'I801' && (
        <Button variant="soft" size="sm" icon="contact" onClick={() => go('I601')}>
          Escribir a Diego
        </Button>
      )}
    </header>
  )
}
const tabs: [View, string, IconName][] = [
  ['I802', 'Mis datos', 'user'],
  ['I804', 'Notificaciones', 'notifications'],
  ['I805', 'Seguridad', 'security'],
  ['I807', 'Accesibilidad', 'accessibility'],
]
export function TenantContextPanel() {
  const {
    data: { profile },
    main,
    go,
    api,
  } = usePrivate()
  const selected = main === 'I806' || main === 'I810' ? 'I805' : main === 'I803' ? 'I802' : main
  const home = main === 'I801'
  return (
    <aside className={'p-context p-card p-flow tenant' + (home ? ' is-home' : '')}>
      <div className="p-cover" style={{ backgroundImage: 'url(' + assets('verde') + ')' }}>
        <Avatar src={profile.photo} name={profile.name} size={home ? 116 : 86} />
      </div>
      <div className="p-id">
        <span>
          <strong>{profile.name}</strong>
          <small>Los Olivos · Dpto. 302</small>
        </span>
        <IconButton label="Editar datos" icon="pencil" variant="disc" onClick={() => go('I802')} />
      </div>
      {home ? (
        <>
          <Divider />
          <div>
            <ListRow title="Usuario del departamento" leading="home" detail={api.identifier} />
            <ListRow title="Correo" leading="mail" detail={profile.email} />
            <ListRow title="Celular" leading="phone" detail={maskedPhone(profile.phone)} />
          </div>
          <Actions primary="Editar perfil" icon="pencil" variant="soft" accept={() => go('I802')} />
        </>
      ) : (
        <>
          <nav aria-label="Preferencias">
            {tabs.map(([id, title, icon]) => (
              <ListRow
                key={id}
                leading={icon}
                title={title}
                selected={selected === id}
                onOpen={() => go(id)}
              />
            ))}
          </nav>
          <div className="p-spacer" />
          <Divider />
          <ListRow
            leading="monitorSmartphone"
            title="Sesiones abiertas"
            onOpen={() => go('I901')}
            selected={main === 'I901' || main === 'I903'}
          />
          <Button variant="neutral" icon="logOut" onClick={() => go('I904')}>
            Cerrar sesión
          </Button>
        </>
      )}
    </aside>
  )
}
export function TenantProfile() {
  const { data, session, go, future } = usePrivate()
  return (
    <>
      <div className="p-mobile">
        <UnitIdentity profile={data.profile} lease={session.lease!} edit={() => go('I802')} />
      </div>
      <div className="p-profile-options">
        <h3>Mi estancia</h3>
        <ListRow leading="lease" title="Mi alquiler" onOpen={() => go('I907')} />
        <ListRow leading="water" title="Servicios" onOpen={() => go('I501')} />
        <ListRow leading="circleHelp" title="Ayuda" onOpen={() => go('I701')} />
        <h3>Preferencias</h3>
        {tabs.slice(1).map(([id, title, icon]) => (
          <ListRow key={id} leading={icon} title={title} onOpen={() => go(id)} />
        ))}
      </div>
      <Actions primary="Cerrar sesión" icon="logOut" variant="neutral" accept={() => go('I904')} />
      <div className="p-mobile">
        <TenantBottomNavigation />
      </div>
    </>
  )
}
