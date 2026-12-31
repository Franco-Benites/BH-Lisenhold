import { useEffect } from 'react'
import { Actions, usePrivate } from '../../../entities/session/flow'
import type { DemoProperty } from '../../../entities/property/demo'
import type { DemoUnit } from '../../../entities/unit/demo'
import { Button, Image, ListRow, Notice, Overlay } from '../../../shared/ui'
import { useObjectUrl } from '../../../shared/utils/use-object-url'

export function PropertyDetail({
  property,
  units,
  addUnit,
  openArchive,
  openUnit,
  openHistory,
  openExpenses,
}: {
  property?: DemoProperty
  units: DemoUnit[]
  addUnit: (id: string) => void
  openArchive: (id: string) => void
  openUnit: (id: string) => void
  openHistory: () => void
  openExpenses?: (name: string) => void
}) {
  const { go, back, view } = usePrivate()
  const cover = useObjectUrl(property?.photo)
  useEffect(() => {
    if (!property) go('A301', 'El inmueble ya no está disponible.', true)
  }, [property?.id])
  if (!property) return null
  const spaces = units.filter((unit) => unit.propertyId === property.id)
  return (
    <div className="p-flow p2-property-step">
      {cover ? (
        <div className="p2-unit-cover">
          <Image src={cover} alt={`Portada de ${property.name}`} />
          <div>
            <h3>{property.name}</h3>
            <p>{property.district} · Lima</p>
          </div>
        </div>
      ) : (
        <div>
          <h3>{property.name}</h3>
          <p>{property.district} · Lima</p>
        </div>
      )}
      <h3>Espacios</h3>
      {spaces.length ? (
        <div className="p2-unit-grid">
          {spaces.map((unit) => (
            <button
              key={unit.id}
              type="button"
              data-available={unit.available && !unit.blocked}
              onClick={() => openUnit(unit.id)}
            >
              <strong>{unit.number}</strong>
              <span>{unit.blocked ? 'Bloqueado' : unit.available ? 'Libre' : 'No libre'}</span>
            </button>
          ))}
        </div>
      ) : (
        <Notice>Este inmueble aún no tiene espacios registrados.</Notice>
      )}
      <div className="p2-quick-grid">
        <ListRow leading="lease" title="Alquileres" onOpen={() => go('A501')} />
        <ListRow leading="water" title="Servicios" onOpen={() => go('A801')} />
        <ListRow leading="history" title="Historial" onOpen={openHistory} />
        <ListRow leading="usersRound" title="Inquilinos" onOpen={() => go('A601')} />
      </div>
      <ListRow
        leading="receipt"
        title="Gastos del inmueble"
        onOpen={() => (openExpenses ? openExpenses(property.name) : go('A1203'))}
      />
      <ListRow leading="settings" title="Administrar inmueble" onOpen={() => go('A308')} />
      <Actions
        primary="Añadir espacio"
        icon="plus"
        secondary="Volver"
        accept={() => addUnit(property.id)}
        cancel={back}
      />
      <Overlay
        title="Administrar inmueble"
        open={view === 'A308'}
        onDismiss={() => go('A304', undefined, true)}
      >
        <div className="p-flow">
          {cover ? (
            <div className="p2-unit-cover">
              <Image src={cover} alt={`Portada de ${property.name}`} />
              <div>
                <h3>{property.name}</h3>
                <p>{property.district} · Lima</p>
              </div>
            </div>
          ) : (
            <Notice icon="property">
              <strong>{property.name}</strong>
              <br />
              {property.district} · Lima
            </Notice>
          )}
          <ListRow leading="pencil" title="Editar datos" onOpen={() => go('A309')} />
          <ListRow leading="images" title="Cambiar portada" onOpen={() => go('A310')} />
          <ListRow leading="doorOpen" title="Añadir espacio" onOpen={() => addUnit(property.id)} />
          <ListRow leading="history" title="Historial de ocupación" onOpen={openHistory} />
          <ListRow
            leading="archive"
            title="Archivar inmueble"
            onOpen={() => openArchive(property.id)}
          />
          <ListRow
            leading="archive"
            title="Ver ejemplo de archivo bloqueado"
            detail="Simulación sin consultar alquileres reales"
            onOpen={() => go('A311')}
          />
          <Button full variant="neutral" onClick={() => go('A304', undefined, true)}>
            Volver al inmueble
          </Button>
        </div>
      </Overlay>
    </div>
  )
}
