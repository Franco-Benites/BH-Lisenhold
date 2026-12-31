import { usePrivate } from '../../../entities/session/flow'
import { PropertySummary } from '../../../entities/session/Summaries'
import { Button, ListRow } from '../../../shared/ui'

export function PeopleContext() {
  const { main, go } = usePrivate()
  const leases = main.startsWith('A5')
  return (
    <aside className="p-context p-card p-flow">
      <PropertySummary
        title={leases ? 'Alquileres' : 'Inquilinos'}
        detail="Datos de demostración"
        image="verde"
      />
      {leases ? (
        <nav aria-label="Alquileres">
          <ListRow
            leading="lease"
            title="Vigentes"
            selected={main === 'A501'}
            onOpen={() => go('A501')}
          />
          <ListRow
            leading="calendarClock"
            title="Por vencer"
            selected={main === 'A512'}
            onOpen={() => go('A512')}
          />
          <ListRow
            leading="history"
            title="Cerrados"
            selected={main === 'A520'}
            onOpen={() => go('A520')}
          />
          <ListRow leading="usersRound" title="Inquilinos" onOpen={() => go('A601')} />
          <ListRow leading="security" title="Credenciales" onOpen={() => go('A606')} />
        </nav>
      ) : (
        <nav aria-label="Inquilinos">
          <ListRow
            leading="usersRound"
            title="Directorio"
            selected={main === 'A601'}
            onOpen={() => go('A601')}
          />
          <ListRow
            leading="userPlus"
            title="Sin asignar"
            selected={main === 'A604'}
            onOpen={() => go('A604')}
          />
          <ListRow
            leading="history"
            title="Anteriores"
            selected={main === 'A617'}
            onOpen={() => go('A617')}
          />
          <ListRow
            leading="security"
            title="Accesos por espacio"
            selected={['A606', 'A607', 'A612', 'A614', 'A615', 'A616', 'A618'].includes(main)}
            onOpen={() => go('A606')}
          />
          <ListRow
            leading="mail"
            title="Invitaciones"
            selected={['A609', 'A613'].includes(main)}
            onOpen={() => go('A613')}
          />
        </nav>
      )}
      <Button full variant="soft" icon="plus" onClick={() => go(leases ? 'A503' : 'A603')}>
        {leases ? 'Nuevo alquiler' : 'Registrar inquilino'}
      </Button>
    </aside>
  )
}
