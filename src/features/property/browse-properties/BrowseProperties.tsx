import { useState } from 'react'
import { usePrivate } from '../../../entities/session/flow'
import type { DemoProperty } from '../../../entities/property/demo'
import type { DemoUnit } from '../../../entities/unit/demo'
import {
  Button,
  Badge,
  ChoiceRow,
  FormField,
  Input,
  Image,
  ListRow,
  Overlay,
  SegmentedControl,
  Switch,
} from '../../../shared/ui'
import { Icon } from '../../../shared/icons/Icon'
import { useObjectUrl } from '../../../shared/utils/use-object-url'

function PropertyCard({
  property,
  count,
  open,
}: {
  property: DemoProperty
  count: number
  open: () => void
}) {
  const photo = useObjectUrl(property.photo)
  return (
    <button type="button" className="p2-property-card" onClick={open}>
      {photo ? (
        <Image src={photo} alt="" ratio="2.3 / 1" />
      ) : (
        <span className="p2-property-placeholder" aria-hidden="true">
          <Icon name="property" size={32} />
        </span>
      )}
      <strong>{property.name}</strong>
      <span>{property.district}</span>
      <Badge tone={!property.archived && count ? 'success' : 'neutral'}>
        {property.archived
          ? 'Archivado'
          : count
            ? `${count} disponible${count === 1 ? '' : 's'}`
            : 'Sin vacantes'}
      </Badge>
    </button>
  )
}

function PropertyListRow({
  property,
  count,
  open,
}: {
  property: DemoProperty
  count: number
  open: () => void
}) {
  const photo = useObjectUrl(property.photo)
  return (
    <ListRow
      leading="property"
      leadingMedia={
        photo ? (
          <Image className="p2-property-thumbnail" src={photo} alt="" ratio="1.2 / 1" />
        ) : undefined
      }
      title={property.name}
      detail={property.district}
      end={
        <Badge tone={!property.archived && count ? 'success' : 'neutral'}>
          {property.archived ? 'Archivado' : `${count} disponible${count === 1 ? '' : 's'}`}
        </Badge>
      }
      onOpen={open}
    />
  )
}

export type PropertyFilters = {
  query: string
  district: string
  availability: 'all' | 'available' | 'full'
  showArchived?: boolean
}

export function BrowseProperties({
  properties,
  archivedProperties = [],
  units,
  filters,
  setFilters,
  openProperty,
  openUnit,
}: {
  properties: DemoProperty[]
  archivedProperties?: DemoProperty[]
  units: DemoUnit[]
  filters: PropertyFilters
  setFilters: (filters: PropertyFilters) => void
  openProperty: (id: string) => void
  openUnit?: (unit: DemoUnit) => void
}) {
  const { view, go } = usePrivate()
  const [draft, setDraft] = useState(filters)
  const available = (id: string) =>
    archivedProperties.some((property) => property.id === id)
      ? 0
      : units.filter((unit) => unit.propertyId === id && unit.available && !unit.blocked).length
  const belongs = (id: string) => units.filter((unit) => unit.propertyId === id)
  const allProperties = [...properties, ...archivedProperties]
  const districts = Array.from(new Set(allProperties.map((property) => property.district))).sort(
    (a, b) => a.localeCompare(b, 'es-PE'),
  )
  const visible = allProperties.filter((property) => {
    const count = available(property.id)
    return (
      (!property.archived || filters.showArchived) &&
      property.name
        .toLocaleLowerCase('es-PE')
        .includes(filters.query.trim().toLocaleLowerCase('es-PE')) &&
      (!filters.district || property.district === filters.district) &&
      (filters.availability === 'all' ||
        (filters.availability === 'available'
          ? count > 0
          : belongs(property.id).length > 0 && count === 0))
    )
  })
  function openFilters() {
    setDraft(filters)
    go('A303')
  }
  function closeFilters() {
    go(filters.availability === 'available' ? 'A302' : 'A301', undefined, true)
  }
  return (
    <div className="p-flow p2-property-step">
      <search>
        <FormField label="Buscar inmuebles">
          {(props) => (
            <Input
              {...props}
              name="query"
              type="search"
              icon="search"
              value={filters.query}
              onChange={(event) => setFilters({ ...filters, query: event.target.value })}
            />
          )}
        </FormField>
      </search>
      <SegmentedControl
        label="Disponibilidad"
        items={['Todos', 'Con vacantes']}
        value={filters.availability === 'available' ? 1 : filters.availability === 'all' ? 0 : -1}
        onChange={(index) => {
          setFilters({ ...filters, availability: index ? 'available' : 'all' })
          go(index ? 'A302' : 'A301')
        }}
      />
      {filters.availability === 'available' && (
        <div className="p2-availability-summary p-mobile">
          <div>
            Inmuebles
            <strong>{visible.length}</strong>
          </div>
          <div>
            Espacios libres
            <strong>
              {visible.reduce((total, property) => total + available(property.id), 0)}
            </strong>
          </div>
        </div>
      )}
      {filters.availability === 'full' && (
        <p className="p2-filter-note">Filtro activo: completos</p>
      )}
      <Button variant="soft" icon="settings2" aria-label="Filtrar inmuebles" onClick={openFilters}>
        Filtrar
      </Button>
      <div className="p-mobile p-flow p2-property-mobile-list">
        {visible.length === 0 ? (
          <p>No hay inmuebles que coincidan con tu búsqueda.</p>
        ) : (
          visible.map((property) => (
            <PropertyListRow
              key={property.id}
              property={property}
              count={available(property.id)}
              open={() => (property.archived ? go('A313') : openProperty(property.id))}
            />
          ))
        )}
        <Button variant="link" onClick={() => go('A313')}>
          Ver archivados
        </Button>
        <div className="p-actions">
          <Button full variant="soft" icon="layoutGrid" onClick={() => go('A401')}>
            Ver disponibilidad
          </Button>
          <Button full icon="plus" onClick={() => go('A305')}>
            Nuevo inmueble
          </Button>
        </div>
      </div>
      <div className="p-wide p2-property-desktop">
        {visible.length === 0 ? (
          <p>No hay inmuebles que coincidan con tu búsqueda.</p>
        ) : (
          <div className="p2-property-cards">
            {visible.map((property) => (
              <PropertyCard
                key={property.id}
                property={property}
                count={available(property.id)}
                open={() => (property.archived ? go('A313') : openProperty(property.id))}
              />
            ))}
          </div>
        )}
        <section className="p2-directory-availability" aria-label="Disponibilidad">
          <div className="p2-directory-heading">
            <h3>Disponibilidad</h3>
            <Button variant="soft" icon="layoutGrid" onClick={() => go('A401')}>
              Ver disponibilidad
            </Button>
          </div>
          <div className="p2-directory-groups">
            {visible
              .filter((property) => !property.archived)
              .map((property) => (
                <section className="p2-unit-group" key={property.id}>
                  <h3>{property.name}</h3>
                  <p>{property.district}</p>
                  {belongs(property.id).length === 0 ? (
                    <p>Aún no hay espacios registrados.</p>
                  ) : (
                    <div className="p2-unit-grid">
                      {belongs(property.id).map((unit) => (
                        <button
                          key={unit.id}
                          type="button"
                          data-available={unit.available && !unit.blocked}
                          onClick={() => openUnit?.(unit)}
                          disabled={!openUnit}
                        >
                          <strong>{unit.number}</strong>
                          <span>
                            {unit.blocked ? 'Bloqueado' : unit.available ? 'Libre' : 'No libre'}
                          </span>
                        </button>
                      ))}
                    </div>
                  )}
                </section>
              ))}
          </div>
        </section>
        <Button variant="link" onClick={() => go('A313')}>
          Ver archivados
        </Button>
        <Button icon="plus" onClick={() => go('A305')}>
          Nuevo inmueble
        </Button>
      </div>
      <Overlay title="Filtrar inmuebles" open={view === 'A303'} onDismiss={closeFilters}>
        <div className="p-flow">
          <FormField label="Distrito">
            {(props) => (
              <div className="bh-input pc-select">
                <Icon name="location" />
                <select
                  {...props}
                  name="district"
                  value={draft.district}
                  onChange={(event) => setDraft({ ...draft, district: event.target.value })}
                >
                  <option value="">Todos los distritos</option>
                  {districts.map((district) => (
                    <option key={district}>{district}</option>
                  ))}
                </select>
                <Icon name="chevronDown" />
              </div>
            )}
          </FormField>
          <fieldset>
            <legend>Disponibilidad</legend>
            {(
              [
                ['all', 'Todos', 'property'],
                ['available', 'Con vacantes', 'doorOpen'],
                ['full', 'Completos', 'home'],
              ] as const
            ).map(([value, label, icon]) => (
              <ChoiceRow
                key={value}
                name="availability"
                label={label}
                icon={icon}
                checked={draft.availability === value}
                onChange={() => setDraft({ ...draft, availability: value })}
              />
            ))}
          </fieldset>
          <Switch
            label="Mostrar archivados"
            checked={draft.showArchived ?? false}
            onChange={(showArchived) => setDraft({ ...draft, showArchived })}
          />
          <Button
            full
            onClick={() => {
              setFilters(draft)
              go(draft.availability === 'available' ? 'A302' : 'A301', undefined, true)
            }}
          >
            Ver resultados
          </Button>
          <Button
            full
            variant="link"
            onClick={() =>
              setDraft({ ...draft, district: '', availability: 'all', showArchived: false })
            }
          >
            Limpiar filtros
          </Button>
        </div>
      </Overlay>
    </div>
  )
}
