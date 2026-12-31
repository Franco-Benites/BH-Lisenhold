import {
  Avatar,
  ActionMenu,
  Button,
  IconButton,
  Icon,
  ListRow,
  type IconName,
} from '../../../shared/ui'
import { Actions, usePrivate, type View } from '../../../entities/session/flow'
import { PropertySummary, ContactSummary } from '../../../entities/session/Summaries'
import { Brand } from '../../Brand'
const menu: [string, IconName, string][] = [
  ['Inicio', 'home', 'P2'],
  ['Inmuebles', 'property', 'P2'],
  ['Alquileres', 'calendar', 'P3'],
  ['Cobros', 'payments', 'P4'],
  ['Servicios', 'maintenance', 'P5'],
  ['Mensajes', 'conversations', 'P6'],
  ['Publicaciones', 'publications', 'P7'],
  ['Inquilinos', 'residents', 'P3'],
  ['Visitas', 'visit', 'P8'],
  ['Reportes', 'reports', 'P9'],
  ['Ajustes', 'settings', 'P1'],
]
export function AdminSidebar() {
  const {
    data: { profile },
    go,
    demo,
    main,
  } = usePrivate()
  return (
    <aside className="p-side">
      <Brand />
      <nav aria-label="Administración">
        {menu.map(([name, icon, phase]) => (
          <button
            key={name}
            aria-current={
              (name === 'Inicio' && /^A2/.test(main)) ||
              (name === 'Inmuebles' && /^A[34]/.test(main)) ||
              (name === 'Alquileres' && /^A5/.test(main)) ||
              (name === 'Inquilinos' && /^A6/.test(main)) ||
              (name === 'Cobros' && /^A7/.test(main)) ||
              (name === 'Servicios' && /^A8/.test(main)) ||
              (name === 'Mensajes' && /^A9/.test(main)) ||
              (name === 'Publicaciones' && /^A10\d\d$/.test(main)) ||
              (name === 'Visitas' && /^A11\d\d$/.test(main)) ||
              (name === 'Reportes' && /^A12\d\d$/.test(main)) ||
              (phase === 'P1' && /^A13/.test(main))
                ? 'page'
                : undefined
            }
            onClick={() =>
              name === 'Inicio'
                ? go('A211')
                : name === 'Inmuebles'
                  ? go('A301')
                  : name === 'Alquileres'
                    ? go('A501')
                    : name === 'Inquilinos'
                      ? go('A601')
                      : name === 'Cobros'
                        ? go('A701')
                        : name === 'Servicios'
                          ? go('A801')
                          : name === 'Mensajes'
                            ? go('A901')
                            : name === 'Publicaciones'
                              ? go('A1001')
                              : name === 'Visitas'
                                ? go('A1101')
                                : name === 'Reportes'
                                  ? go('A1201')
                                  : phase === 'P1'
                                    ? go('A1301')
                                    : undefined
            }
          >
            <Icon name={icon} />
            {name}
          </button>
        ))}
      </nav>
      <div className="p-who">
        <button
          type="button"
          className="p-avatar-action"
          aria-label="Gestionar cuenta desde foto"
          onClick={() => go('A202')}
        >
          <Avatar name={profile.name} src={profile.photo} size={50} />
        </button>
        <span>
          <strong>{profile.name}</strong>
          <small>Administrador</small>
        </span>
        <ActionMenu
          label="Opciones de cuenta"
          items={[
            { title: 'Mi perfil', icon: 'user', run: () => go('A1302') },
            { title: 'Opciones de prueba', icon: 'settings2', run: demo },
            { title: 'Cerrar sesión', icon: 'logOut', run: () => go('A1313') },
          ]}
        />
      </div>
    </aside>
  )
}
export function AdminTopbar({ period, openPeriod }: { period: string; openPeriod: () => void }) {
  const { go, main } = usePrivate()
  return (
    <header className="p-top">
      <h1>
        {/^A2/.test(main)
          ? 'Resumen'
          : /^A3/.test(main)
            ? 'Inmuebles'
            : /^A4/.test(main)
              ? 'Espacios'
              : /^A5/.test(main)
                ? 'Alquileres'
                : /^A6/.test(main)
                  ? 'Inquilinos'
                  : /^A7/.test(main)
                    ? 'Cobros'
                    : /^A8/.test(main)
                      ? 'Servicios'
                      : /^A9/.test(main)
                        ? 'Mensajes'
                        : /^A10\d\d$/.test(main)
                          ? 'Publicaciones'
                          : /^A11\d\d$/.test(main)
                            ? 'Visitas de ejemplo'
                            : /^A12\d\d$/.test(main)
                              ? 'Reportes'
                              : 'Ajustes'}
      </h1>
      <IconButton
        variant="disc"
        icon="search"
        label="Buscar"
        onClick={() => go(/^A2/.test(main) ? 'A204' : 'A1310')}
      />
      <IconButton
        variant="disc"
        icon="notifications"
        label="Notificaciones"
        onClick={() => go(/^A2/.test(main) ? 'A206' : 'A1305')}
      />
      {/^A8/.test(main) || /^A1[12]\d\d$/.test(main) ? (
        <span className="p-month">Datos de ejemplo</span>
      ) : (
        <button className="p-month" onClick={openPeriod}>
          {period} <Icon name="chevronDown" />
        </button>
      )}
      <Button size="md" icon="plus" onClick={() => go('A203')}>
        Registrar
      </Button>
    </header>
  )
}
export function AdminBottomNavigation() {
  const { go, main, future } = usePrivate()
  return (
    <nav className="p2-bottom" aria-label="Navegación principal">
      <button
        type="button"
        aria-current={/^A2/.test(main) ? 'page' : undefined}
        onClick={() => go('A211')}
      >
        <Icon name="home" />
        Inicio
      </button>
      <button
        type="button"
        aria-current={/^A[34]/.test(main) ? 'page' : undefined}
        onClick={() => go('A301')}
      >
        <Icon name="property" />
        Inmuebles
      </button>
      <button
        type="button"
        aria-current={/^A7/.test(main) ? 'page' : undefined}
        onClick={() => go('A701')}
      >
        <Icon name="payments" />
        Cobros
      </button>
      <button
        type="button"
        aria-current={/^A9/.test(main) ? 'page' : undefined}
        onClick={() => go('A901')}
      >
        <Icon name="conversations" />
        Mensajes
      </button>
      <button type="button" onClick={() => go('A203')}>
        <Icon name="plus" />
        Registrar
      </button>
    </nav>
  )
}
const tabs: [View, string, IconName][] = [
  ['A1302', 'Mi perfil', 'user'],
  ['A1303', 'Medios de pago', 'landmark'],
  ['A1305', 'Notificaciones', 'notifications'],
  ['A1306', 'Seguridad', 'shieldCheck'],
  ['A1309', 'Accesibilidad', 'accessibility'],
]
export function AdminContextPanel() {
  const { data, main, go } = usePrivate()
  const selected: View = ['A1304', 'A1314'].includes(main)
    ? 'A1303'
    : ['A1307', 'A1308', 'A1317'].includes(main)
      ? 'A1306'
      : main === 'A1301'
        ? 'A1302'
        : main
  return (
    <aside className="p-context p-card p-flow">
      <PropertySummary title={data.profile.name} detail="Administrador" image="verde" />
      <nav aria-label="Ajustes">
        {tabs.map(([id, name, icon]) => (
          <ListRow
            key={id}
            leading={icon}
            title={name}
            onOpen={() => go(id)}
            selected={selected === id}
          />
        ))}
      </nav>
      <Actions primary="Ayuda" icon="circleHelp" variant="soft" accept={() => go('A1310')} />
    </aside>
  )
}
export function AdminSettings() {
  const { data, go } = usePrivate()
  return (
    <>
      <ContactSummary profile={data.profile} detail="Administrador" action={() => go('A1302')} />
      <div>
        {tabs.slice(1).map(([id, name, icon]) => (
          <ListRow key={id} leading={icon} title={name} onOpen={() => go(id)} />
        ))}
        <ListRow leading="circleHelp" title="Centro de ayuda" onOpen={() => go('A1310')} />
        <ListRow leading="smartphone" title="Instalar en este equipo" onOpen={() => go('A1318')} />
      </div>
      <Actions primary="Cerrar sesión" icon="logOut" variant="neutral" accept={() => go('A1313')} />
    </>
  )
}
