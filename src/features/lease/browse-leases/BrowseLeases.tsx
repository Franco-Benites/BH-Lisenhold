import { useState } from 'react'
import { usePrivate } from '../../../entities/session/flow'
import {
  Avatar,
  Badge,
  Button,
  ListRow,
  Notice,
  SearchField,
  SegmentedControl,
} from '../../../shared/ui'
import { money } from '../../../shared/utils/money'
import type { DemoLease } from '../../../entities/lease/demo'

export function BrowseLeases({
  leases,
  openLease,
  prepareRenewal,
  openMessage,
}: {
  leases: DemoLease[]
  openLease: (id: string) => void
  prepareRenewal: (id: string) => void
  openMessage: (lease: DemoLease) => void
}) {
  const { main, go, amountsHidden } = usePrivate()
  const [query, setQuery] = useState('')
  const active = main === 'A501' ? 0 : main === 'A512' ? 1 : 2
  const expiring = leases.find((lease) => lease.status === 1)
  const items = leases.filter(
    (item) =>
      item.status === active &&
      (active !== 0 ||
        `${item.name} ${item.detail}`
          .toLocaleLowerCase('es-PE')
          .includes(query.toLocaleLowerCase('es-PE'))),
  )
  if (active === 1)
    return (
      <div className="p-flow p3-lease-list">
        <Notice icon="info">Datos de demostración.</Notice>
        <SegmentedControl
          label="Estado del alquiler"
          items={['Vigentes', 'Por vencer', 'Cerrados']}
          value={active}
          onChange={(index) => go(index === 0 ? 'A501' : index === 1 ? 'A512' : 'A520')}
        />
        {expiring ? (
          <>
            <ListRow
              title={expiring.name}
              detail={expiring.detail}
              end={<Badge tone="warning">Fecha de ejemplo</Badge>}
              onOpen={() => openLease(expiring.id)}
            />
            <div className="p2-availability-summary">
              <div>
                <span>Renta actual</span>
                <strong>{amountsHidden ? 'Monto oculto' : money(expiring.rent)}</strong>
              </div>
              <div>
                <span>Plazo restante</span>
                <strong>Ejemplo</strong>
              </div>
            </div>
            <div className="p2-management-profile">
              <Avatar name={expiring.name} />
              <p>
                <strong>{expiring.name}</strong>
                <br />
                {expiring.detail}
              </p>
            </div>
            <Notice icon="calendar">
              Consulta si desea renovar antes de definir el siguiente periodo.
            </Notice>
            <div className="p-actions">
              <Button full icon="calendar" onClick={() => prepareRenewal(expiring.id)}>
                Preparar renovación
              </Button>
              <Button full variant="link" onClick={() => openMessage(expiring)}>
                Escribir al inquilino
              </Button>
            </div>
          </>
        ) : (
          <p>No hay alquileres por vencer.</p>
        )}
      </div>
    )
  return (
    <div className="p-flow p3-lease-list">
      <Notice icon="info">Datos de demostración.</Notice>
      {active !== 2 && (
        <div className="p2-availability-summary">
          <div>
            <span>Vigentes</span>
            <strong>{leases.filter((lease) => lease.status === 0).length}</strong>
          </div>
          <div>
            <span>Por vencer</span>
            <strong>{leases.filter((lease) => lease.status === 1).length}</strong>
          </div>
        </div>
      )}
      <SegmentedControl
        label="Estado del alquiler"
        items={['Vigentes', 'Por vencer', 'Cerrados']}
        value={active}
        onChange={(index) => go(index === 0 ? 'A501' : index === 1 ? 'A512' : 'A520')}
      />
      {active !== 2 && (
        <SearchField
          label="Buscar alquiler"
          placeholder="Nombre o departamento"
          value={query}
          update={setQuery}
        />
      )}
      <div>
        {items.map((item) => (
          <ListRow
            key={item.id}
            leading={active === 2 ? 'history' : 'user'}
            title={item.name}
            detail={item.detail}
            end={active === 2 ? undefined : amountsHidden ? 'Monto oculto' : money(item.rent)}
            onOpen={() => openLease(item.id)}
          />
        ))}
      </div>
      {!items.length && <p>No se encontraron alquileres.</p>}
      {active === 2 ? (
        <>
          <Notice icon="security">
            El historial mostrado contiene únicamente datos de ejemplo.
          </Notice>
          {items[0] && (
            <div className="p-actions">
              <Button full onClick={() => openLease(items[0].id)}>
                Ver historial de ejemplo
              </Button>
            </div>
          )}
        </>
      ) : (
        <>
          <Button full variant="soft" icon="usersRound" onClick={() => go('A601')}>
            Ver directorio
          </Button>
          <div className="p-actions">
            <Button full icon="plus" onClick={() => go('A503')}>
              Nuevo alquiler
            </Button>
          </div>
        </>
      )}
    </div>
  )
}
