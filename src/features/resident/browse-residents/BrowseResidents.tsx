import { usePrivate } from '../../../entities/session/flow'
import {
  Badge,
  Button,
  ListRow,
  Notice,
  SearchField,
  SegmentedControl,
  Surface,
} from '../../../shared/ui'
import type { DemoResident } from '../../../entities/resident/demo'

export function BrowseResidents({
  residents,
  openResident,
  query,
  setQuery,
}: {
  residents: DemoResident[]
  openResident: (id: string) => void
  query: string
  setQuery: (query: string) => void
}) {
  const { main, go } = usePrivate()
  const active = main === 'A601' ? 0 : main === 'A604' ? 1 : 2
  const choices =
    active === 1
      ? ['Sin asignar', 'Activos', 'Anteriores']
      : active === 2
        ? ['Anteriores', 'Activos', 'Sin asignar']
        : ['Activos', 'Sin asignar', 'Anteriores']
  const statuses = ['active', 'unassigned', 'previous']
  const entries = residents.filter(
    (item) =>
      item.status === statuses[active] &&
      (active !== 0 ||
        `${item.name} ${item.document} ${item.detail}`
          .toLocaleLowerCase('es-PE')
          .includes(query.toLocaleLowerCase('es-PE'))),
  )
  return (
    <div className="p-flow p3-lease-list">
      <Notice icon="info">Datos de demostración.</Notice>
      {active === 0 && (
        <SearchField
          label="Buscar"
          placeholder="Nombre o documento"
          value={query}
          update={setQuery}
        />
      )}
      <SegmentedControl
        label="Estado de inquilinos"
        variant="chips"
        items={choices}
        value={0}
        onChange={(index) =>
          go(
            choices[index] === 'Activos'
              ? 'A601'
              : choices[index] === 'Sin asignar'
                ? 'A604'
                : 'A617',
          )
        }
      />
      {entries.map((item) =>
        active === 1 ? (
          <Surface key={item.id} tone="panel" padding={12}>
            <ListRow
              title={item.name}
              detail={item.email || 'Sin correo'}
              end={<Badge>Sin acceso</Badge>}
              onOpen={() => openResident(item.id)}
            />
          </Surface>
        ) : (
          <ListRow
            key={item.id}
            leading="user"
            title={item.name}
            detail={item.detail}
            onOpen={() => openResident(item.id)}
          />
        ),
      )}
      {!entries.length && <p>No se encontraron personas.</p>}
      {active === 1 && (
        <Notice tone="info" icon="lease">
          Elige un espacio y una persona para preparar un alquiler de ejemplo.
        </Notice>
      )}
      {active === 2 && (
        <Notice icon="shieldCheck">
          Las estancias anteriores de ejemplo no incluyen acceso actual.
        </Notice>
      )}
      <div className="p-actions">
        {active === 1 ? (
          <>
            <Button full onClick={() => go('A503')}>
              Asignar alquiler
            </Button>
            <Button full variant="link" onClick={() => go('A601')}>
              Volver al directorio
            </Button>
          </>
        ) : active === 2 ? (
          <Button full disabled={!entries.length} onClick={() => openResident(entries[0].id)}>
            Consultar historial
          </Button>
        ) : (
          <>
            <Button full variant="soft" icon="security" onClick={() => go('A606')}>
              Ver accesos por espacio
            </Button>
            <Button full icon="userPlus" onClick={() => go('A603')}>
              Registrar inquilino
            </Button>
          </>
        )}
      </div>
    </div>
  )
}
