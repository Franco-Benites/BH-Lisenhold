import { usePrivate } from '../../../entities/session/flow'
import { Avatar, Button, IconButton, ListRow, Overlay } from '../../../shared/ui'

export function ManagementMenu() {
  const { view, go, data } = usePrivate()
  return (
    <Overlay
      title="Mi gestión"
      open={view === 'A202'}
      onDismiss={() => go('A201', undefined, true)}
    >
      <div className="p-flow">
        <div className="p2-management-profile">
          <Avatar name={data.profile.name} src={data.profile.photo} />
          <p>
            <strong>{data.profile.name}</strong>
            <br />
            Administrador
          </p>
          <IconButton icon="pencil" label="Editar perfil" onClick={() => go('A1302')} />
        </div>
        <div className="p2-quick-grid">
          <ListRow leading="lease" title="Alquileres" onOpen={() => go('A501')} />
          <ListRow leading="usersRound" title="Inquilinos" onOpen={() => go('A601')} />
          <ListRow leading="water" title="Servicios" onOpen={() => go('A801')} />
          <ListRow leading="maintenance" title="Solicitudes" onOpen={() => go('A910')} />
          <ListRow leading="publications" title="Anuncios" onOpen={() => go('A1001')} />
          <ListRow leading="visit" title="Visitas de ejemplo" onOpen={() => go('A1101')} />
          <ListRow leading="reports" title="Reportes" onOpen={() => go('A1201')} />
          <ListRow leading="settings" title="Ajustes" onOpen={() => go('A1301')} />
        </div>
        <ListRow leading="shieldCheck" title="Seguridad" onOpen={() => go('A1306')} />
        <ListRow leading="circleHelp" title="Ayuda" onOpen={() => go('A1310')} />
        <Button variant="neutral" icon="logOut" onClick={() => go('A1313')}>
          Cerrar sesión
        </Button>
      </div>
    </Overlay>
  )
}
