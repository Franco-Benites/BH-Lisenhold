import { useEffect } from 'react'
import type { DemoProperty } from '../../../entities/property/demo'
import type { DemoUnit } from '../../../entities/unit/demo'
import type { DemoResident } from '../../../entities/resident/demo'
import type { DemoLease } from '../../../entities/lease/demo'
import { usePrivate } from '../../../entities/session/flow'
import { Button, Feedback, FormField, Input, ListRow, SegmentedControl } from '../../../shared/ui'

export function SearchPortfolio({
  properties,
  units,
  residents,
  leases,
  search,
  setSearch,
  openProperty,
  openUnit,
  openResident,
  openContract,
}: {
  properties: DemoProperty[]
  units: DemoUnit[]
  residents: DemoResident[]
  leases: DemoLease[]
  search: { query: string; category: number }
  setSearch: (value: { query: string; category: number }) => void
  openProperty: (id: string) => void
  openUnit: (unit: DemoUnit) => void
  openResident: (resident: DemoResident) => void
  openContract: (lease: DemoLease) => void
}) {
  const { go, view } = usePrivate()
  const { query, category } = search
  const setQuery = (query: string) => setSearch({ ...search, query })
  const setCategory = (category: number) => setSearch({ ...search, category })
  const term = query.trim().toLocaleLowerCase('es-PE')
  const match = (text: string) => text.toLocaleLowerCase('es-PE').includes(term)
  const matchedProperties =
    term && category === 0
      ? properties.filter((property) => match(`${property.name} ${property.district}`))
      : []
  const matchedUnits =
    term && category !== 2
      ? units.filter(
          (unit) =>
            properties.some((property) => property.id === unit.propertyId) &&
            match(`${unit.number} ${unit.type}`),
        )
      : []
  const matchedResidents =
    term && category !== 1
      ? residents.filter((resident) =>
          match(`${resident.name} ${resident.document} ${resident.detail}`),
        )
      : []
  const matchedContracts =
    term && category === 0
      ? leases.filter((lease) => lease.status !== 2 && match(lease.detail))
      : []
  const empty =
    !!term &&
    !matchedProperties.length &&
    !matchedUnits.length &&
    !matchedResidents.length &&
    !matchedContracts.length
  useEffect(() => {
    const target = empty ? 'A205' : 'A204'
    if (view !== target) go(target, undefined, true)
  }, [empty, view])
  return (
    <div className="p-flow p3-lease-list">
      <FormField label="Busca un inmueble, persona o espacio">
        {(props) => (
          <Input
            {...props}
            type="search"
            icon="search"
            name="portfolio-search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
        )}
      </FormField>
      {!empty && (
        <SegmentedControl
          label="Tipo de resultado"
          variant="chips"
          items={['Todo', 'Espacios', 'Personas']}
          value={category}
          onChange={setCategory}
        />
      )}
      {term && !empty && (
        <>
          <h3>Resultados</h3>
          {matchedProperties.map((property) => (
            <ListRow
              key={property.id}
              leading="property"
              title={property.name}
              detail={property.district}
              onOpen={() => openProperty(property.id)}
            />
          ))}
          {matchedUnits.map((unit) => {
            const property = properties.find((item) => item.id === unit.propertyId)!
            return (
              <ListRow
                key={unit.id}
                leading="doorOpen"
                title={`${unit.type} ${unit.number}`}
                detail={`${property.name} · ${property.district}`}
                onOpen={() => openUnit(unit)}
              />
            )
          })}
          {matchedResidents.map((resident) => (
            <ListRow
              key={resident.id}
              leading="user"
              title={resident.name}
              detail={resident.detail}
              onOpen={() => openResident(resident)}
            />
          ))}
          {matchedContracts.map((lease) => (
            <ListRow
              key={lease.id}
              leading="file"
              title="Contrato de ejemplo"
              detail={lease.detail}
              onOpen={() => openContract(lease)}
            />
          ))}
        </>
      )}
      {empty ? (
        <Feedback icon="searchX" title="Sin resultados" tone="plain">
          No encontramos resultados. Prueba con otro nombre o número de espacio.
        </Feedback>
      ) : (
        <Button variant="neutral" icon="x" onClick={() => setQuery('')}>
          Limpiar búsqueda
        </Button>
      )}
      <div className="p-actions">
        {empty ? (
          <Button full onClick={() => setQuery('')}>
            Limpiar búsqueda
          </Button>
        ) : (
          <>
            {matchedUnits.length === 1 && (
              <Button full icon="doorOpen" onClick={() => openUnit(matchedUnits[0])}>
                Abrir espacio
              </Button>
            )}
            <Button full variant="link" onClick={() => go('A201')}>
              Volver al resumen
            </Button>
          </>
        )}
      </div>
    </div>
  )
}
