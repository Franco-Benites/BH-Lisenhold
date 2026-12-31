'use client'

import { useEffect, useRef, useState } from 'react'
import { demoListings } from '../../../entities/listing/demo'
import { takeCatalogSearch } from '../../../entities/listing/search-handoff'
import { useSavedListings } from '../../../entities/listing/useSavedListings'
import { Button, Icon, IconButton, Image, ListRow, Overlay, RangeField } from '../../../shared/ui'
import { VisitorThemeScope } from '../../../entities/visitor/preferences'
import { money, parseCents } from '../../../shared/utils/money'
import '../listing-detail/listing-detail.css'

type Filters = {
  district: string
  min: string
  max: string
  bedrooms: string
  bathroom: string
  amenities: string[]
}
const emptyFilters: Filters = {
  district: 'Todos',
  min: '',
  max: '',
  bedrooms: '0',
  bathroom: 'Todos',
  amenities: [],
}
const amenities = [
  'Amoblado',
  'Internet incluido',
  'Cocina propia',
  'Balcón',
  'Ascensor',
  'Ingreso sin escalones',
]
const orderOptions = [
  { value: 'relevancia', label: 'Recomendados', icon: 'sparkle', disabled: false },
  { value: 'precio', label: 'Menor precio', icon: 'arrowDown', disabled: false },
  { value: 'precio-desc', label: 'Mayor precio', icon: 'arrowUp', disabled: false },
  { value: 'recientes', label: 'Más recientes', icon: 'clock', disabled: true },
  { value: 'area', label: 'Mayor área', icon: 'maximize', disabled: false },
] as const
type Order = (typeof orderOptions)[number]['value']

export function BrowseCatalog({
  startSearching = false,
  initialDistrict = '',
  initialSearchCleared = false,
  initialDistrictPicker = false,
}: {
  startSearching?: boolean
  initialDistrict?: string
  initialSearchCleared?: boolean
  initialDistrictPicker?: boolean
}) {
  const [query, setQuery] = useState(initialDistrict)
  const catalogInput = useRef<HTMLInputElement>(null)
  const [searchDraft, setSearchDraft] = useState('')
  const searchInput = useRef<HTMLInputElement>(null)
  const [searchCleared, setSearchCleared] = useState(initialSearchCleared)
  const [searchOpen, setSearchOpen] = useState(startSearching && !initialDistrictPicker)
  const [kind, setKind] = useState('Todos')
  const [kindDraft, setKindDraft] = useState('Todos')
  const [order, setOrder] = useState<Order>('relevancia')
  const [orderOpen, setOrderOpen] = useState(false)
  const [orderDraft, setOrderDraft] = useState<Order>('relevancia')
  const [filters, setFilters] = useState(emptyFilters)
  const [filterDraft, setFilterDraft] = useState(emptyFilters)
  const [filterOpen, setFilterOpen] = useState(false)
  const [districtOpen, setDistrictOpen] = useState(initialDistrictPicker)
  const [districtDraft, setDistrictDraft] = useState('Todos')
  const [districtQuery, setDistrictQuery] = useState('')
  const [districtOrigin, setDistrictOrigin] = useState<'filters' | 'search'>(
    initialDistrictPicker ? 'search' : 'filters',
  )
  const [roomsOpen, setRoomsOpen] = useState(false)
  const [roomsDraft, setRoomsDraft] = useState({ bedrooms: '0', bathroom: 'Todos' })
  const [amenitiesOpen, setAmenitiesOpen] = useState(false)
  const [amenitiesDraft, setAmenitiesDraft] = useState<string[]>([])
  const [menu, setMenu] = useState<'options' | 'recent' | 'loading' | null>(null)
  const [showRecentExamples, setShowRecentExamples] = useState(true)
  const [filterError, setFilterError] = useState('')
  const [filterErrorOpen, setFilterErrorOpen] = useState(false)
  const filterMinInput = useRef<HTMLInputElement>(null)
  const saved = useSavedListings()
  useEffect(() => {
    const pendingSearch = takeCatalogSearch()
    if (pendingSearch !== null) setQuery(pendingSearch)
  }, [])
  const minCents = filters.min ? parseCents(filters.min) : 0
  const maxCents = filters.max ? parseCents(filters.max) : Number.MAX_SAFE_INTEGER
  const filtered = demoListings.filter(
    (item) =>
      (kind === 'Todos' || kind === item.kind) &&
      (filters.district === 'Todos' || item.district === filters.district) &&
      item.rentCents >= minCents &&
      item.rentCents <= maxCents &&
      item.bedrooms >= Number(filters.bedrooms) &&
      (filters.bathroom === 'Todos' || item.bathroom === filters.bathroom) &&
      filters.amenities.every((amenity) => item.amenities.includes(amenity)) &&
      `${item.name} ${item.kind} ${item.district}`
        .toLocaleLowerCase('es-PE')
        .includes(query.trim().toLocaleLowerCase('es-PE')),
  )
  const items = [...filtered]
  if (order === 'precio') items.sort((a, b) => a.rentCents - b.rentCents)
  if (order === 'precio-desc') items.sort((a, b) => b.rentCents - a.rentCents)
  if (order === 'area') items.sort((a, b) => b.area - a.area)
  const hasActiveFilters = Boolean(
    query.trim() ||
    kind !== 'Todos' ||
    filters.district !== 'Todos' ||
    filters.min ||
    filters.max ||
    filters.bedrooms !== '0' ||
    filters.bathroom !== 'Todos' ||
    filters.amenities.length,
  )
  const activeFilterLabels = [
    query.trim() && `Búsqueda: ${query.trim()}`,
    kind !== 'Todos' && `Tipo: ${kind}`,
    filters.district !== 'Todos' && `Distrito: ${filters.district}`,
    filters.min && `Desde ${money(minCents)}`,
    filters.max && `Hasta ${money(maxCents)}`,
    filters.bedrooms !== '0' && `Dormitorios: ${filters.bedrooms} o más`,
    filters.bathroom !== 'Todos' && `Baño: ${filters.bathroom}`,
    ...filters.amenities,
  ].filter(Boolean)
  const suggestions = query.trim()
    ? ['Barranco', 'San Miguel'].filter((district) =>
        district.toLocaleLowerCase('es-PE').includes(query.trim().toLocaleLowerCase('es-PE')),
      )
    : []
  const searchMatches = searchDraft.trim()
    ? demoListings.filter((item) =>
        `${item.name} ${item.kind} ${item.district}`
          .toLocaleLowerCase('es-PE')
          .includes(searchDraft.trim().toLocaleLowerCase('es-PE')),
      )
    : []
  const districtOptions = [
    ['Todos', 'Todo Lima · 3 espacios'],
    ['Barranco', 'Barranco · 1 espacio'],
    ['San Miguel', 'San Miguel · 2 espacios'],
  ]
  const districtMatches = districtOptions.filter(
    ([value, label]) =>
      value !== 'Todos' &&
      label.toLocaleLowerCase('es-PE').includes(districtQuery.trim().toLocaleLowerCase('es-PE')),
  )
  const districtChoices = districtOptions.filter(
    ([value, label]) =>
      value === 'Todos' ||
      value === districtDraft ||
      label.toLocaleLowerCase('es-PE').includes(districtQuery.trim().toLocaleLowerCase('es-PE')),
  )
  function applyFilters() {
    try {
      const min = filterDraft.min.trim() ? parseCents(filterDraft.min.trim()) : 0
      const max = filterDraft.max.trim()
        ? parseCents(filterDraft.max.trim())
        : Number.MAX_SAFE_INTEGER
      if (min > max) throw new Error()
      setFilters({ ...filterDraft, min: filterDraft.min.trim(), max: filterDraft.max.trim() })
      setKind(kindDraft)
      setFilterError('')
      setFilterOpen(false)
    } catch {
      setFilterError(
        'Revisa los importes: el mínimo debe ser menor o igual al máximo y tener hasta dos decimales.',
      )
      setFilterErrorOpen(true)
    }
  }
  function clearFilters() {
    setFilters(emptyFilters)
    setFilterDraft(emptyFilters)
    setFilterError('')
    setQuery('')
    setKind('Todos')
    setKindDraft('Todos')
  }
  function cancelDistrict() {
    setDistrictOpen(false)
    if (districtOrigin === 'search' && !searchOpen) setSearchOpen(true)
  }

  return (
    <VisitorThemeScope className="listing-page catalog-page">
      <header className="listing-header catalog-header">
        <a className="listing-brand" href="/catalogo">
          BH-Lisenhold
        </a>
        <div className="catalog-search-controls">
          <label htmlFor="catalog-search">Buscar por espacio o distrito</label>
          <input
            id="catalog-search"
            ref={catalogInput}
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Lima, Perú"
          />
          <IconButton
            label="Buscar en Lima"
            icon="search"
            size="md"
            variant="disc"
            onClick={() => {
              setSearchDraft(query)
              setSearchCleared(false)
              setSearchOpen(true)
            }}
          />
          <IconButton
            label="Filtros"
            icon="slidersHorizontal"
            size="md"
            variant="disc"
            onClick={() => {
              setFilterDraft(filters)
              setKindDraft(kind)
              setFilterError('')
              setFilterOpen(true)
            }}
          />
        </div>
        <a className="catalog-header-saved" href="/guardados">
          <Icon name="favorite" />
          <span className="catalog-header-label">Guardados ({saved.ids.length})</span>
          {saved.ids.length > 0 && (
            <span className="catalog-saved-count" aria-hidden="true">
              {saved.ids.length}
            </span>
          )}
        </a>
        <button className="catalog-header-explore" type="button" onClick={() => setMenu('options')}>
          <Icon name="menu" />
          <span className="catalog-header-label">Explorar</span>
        </button>
      </header>
      <main className="listing-main catalog-main">
        <h1>Alquileres en Lima</h1>
        {suggestions.length > 0 && !suggestions.includes(query.trim()) && (
          <div className="catalog-suggestions">
            <h2>Sugerencias de distrito</h2>
            {suggestions.map((district) => (
              <button key={district} type="button" onClick={() => setQuery(district)}>
                {district}
              </button>
            ))}
          </div>
        )}
        <div className="catalog-toolbar">
          <div className="catalog-filters" role="group" aria-label="Tipo de espacio">
            {['Todos', 'Departamento', 'Minidepa', 'Habitación'].map((item) => (
              <button
                key={item}
                type="button"
                aria-pressed={kind === item}
                onClick={() => setKind(item)}
              >
                {item}
              </button>
            ))}
          </div>
        </div>
        <div className="catalog-summary">
          <h2>
            {items.length
              ? `${items.length} ${items.length === 1 ? 'espacio' : 'espacios'} de ejemplo`
              : 'Sin resultados'}
          </h2>
          <Button
            className="catalog-order-button"
            variant="link"
            icon="arrowUpDown"
            aria-label={`Ordenar: ${orderOptions.find((option) => option.value === order)?.label}`}
            onClick={() => {
              setOrderDraft(order)
              setOrderOpen(true)
            }}
          >
            {order === 'relevancia'
              ? 'Ordenar'
              : orderOptions.find((option) => option.value === order)?.label}
          </Button>
        </div>
        {items.some((item) => item.district === 'San Miguel') && (
          <p>
            <a href="/contacto/otros">Consultar por espacios de San Miguel · ejemplo</a>
          </p>
        )}
        {saved.error && <p role="alert">{saved.error}</p>}
        <div
          className="catalog-results-layout"
          data-filtered={items.length > 0 && hasActiveFilters}
        >
          {items.length ? (
            <div className="catalog-grid">
              {items.map((item) => (
                <article className="catalog-card" key={item.id}>
                  {item.photo ? (
                    <Image src={item.photo} alt={`Sala de ${item.name}`} ratio="4 / 3" />
                  ) : (
                    <div className="catalog-no-photo">Sin foto de ejemplo</div>
                  )}
                  <div className="catalog-card-heading">
                    <h3>{item.name}</h3>
                    <IconButton
                      label={
                        saved.ids.includes(item.id)
                          ? `Quitar ${item.name} de guardados`
                          : `Guardar ${item.name}`
                      }
                      icon="favorite"
                      pressed={saved.ids.includes(item.id)}
                      onClick={() => saved.toggle(item.id)}
                    />
                  </div>
                  <p>
                    <Icon name="location" /> {item.district} · {item.bedrooms}{' '}
                    {item.bedrooms === 1 ? 'dormitorio' : 'dormitorios'} · {item.area} m²
                  </p>
                  <p>
                    <strong>{money(item.rentCents)}</strong> al mes
                  </p>
                  <a href={`/espacios/${item.id}`}>
                    Ver {item.name}
                    {item.id === 'casa-grau' && ' · Departamento'}
                  </a>
                </article>
              ))}
            </div>
          ) : (
            <div className="catalog-empty">
              <Icon name="search" size={32} />
              <h3>No hay coincidencias</h3>
              <p>Prueba otra búsqueda o ajusta los filtros de los espacios de ejemplo.</p>
              <div className="catalog-empty-actions">
                <Button
                  variant="soft"
                  onClick={() => {
                    setFilterDraft(filters)
                    setKindDraft(kind)
                    setFilterError('')
                    setFilterOpen(true)
                  }}
                >
                  Editar filtros
                </Button>
                <Button
                  variant="link"
                  onClick={() => {
                    clearFilters()
                    catalogInput.current?.focus()
                  }}
                >
                  limpia los filtros
                </Button>
                <a href="/alertas">Crear alerta de ejemplo</a>
              </div>
              <aside className="catalog-empty-suggestion" aria-label="Otra opción de ejemplo">
                <h3>Otra opción de ejemplo</h3>
                <p>Se muestra sin aplicar los filtros actuales.</p>
                <article className="catalog-search-result">
                  <a href={`/espacios/${demoListings[2].id}`}>
                    <span className="catalog-search-no-photo">Sin foto</span>
                    <span>
                      <strong>{demoListings[2].name}</strong>
                      <br />
                      {demoListings[2].district} · {money(demoListings[2].rentCents)} al mes
                    </span>
                  </a>
                  <IconButton
                    label={
                      saved.ids.includes(demoListings[2].id)
                        ? `Quitar ${demoListings[2].name} de guardados`
                        : `Guardar ${demoListings[2].name}`
                    }
                    icon="favorite"
                    pressed={saved.ids.includes(demoListings[2].id)}
                    onClick={() => saved.toggle(demoListings[2].id)}
                  />
                </article>
                <a className="catalog-notice-link" href="/alertas">
                  Explorar avisos de ejemplo
                </a>
              </aside>
            </div>
          )}
          {items.length > 0 && hasActiveFilters && (
            <aside className="catalog-results-side" aria-label="Resumen y recuperación de filtros">
              <section className="catalog-active-summary" aria-label="Filtros activos">
                <Icon name="slidersHorizontal" />
                <span>{activeFilterLabels.join(' · ')}</span>
              </section>
              <div className="catalog-filter-recovery">
                <Button
                  variant="soft"
                  onClick={() => {
                    clearFilters()
                    catalogInput.current?.focus()
                  }}
                >
                  Ver todos los espacios
                </Button>
                <a className="catalog-notice-link" href="/alertas">
                  Explorar avisos de ejemplo
                </a>
              </div>
            </aside>
          )}
        </div>
        <div className="catalog-map-action">
          <a href="/mapa">
            <Icon name="map" /> Ver mapa de ejemplo
          </a>
        </div>
      </main>
      <footer className="catalog-footer">
        <span>Datos de ejemplo</span>
        <nav className="catalog-secondary-nav" aria-label="Accesos del catálogo">
          <a href="/preferencias">Preferencias</a>
          <a href="/ayuda">Ayuda</a>
        </nav>
      </footer>
      <Overlay title="Buscar en Lima" open={searchOpen} onDismiss={() => setSearchOpen(false)}>
        <div className="catalog-search-panel">
          <label htmlFor="catalog-search-draft">Buscar por espacio o distrito</label>
          <input
            id="catalog-search-draft"
            ref={searchInput}
            value={searchDraft}
            onChange={(event) => {
              setSearchDraft(event.target.value)
              setSearchCleared(false)
            }}
            placeholder="Por ejemplo, Barranco"
          />
          <Button
            full
            variant="soft"
            onClick={() => {
              setDistrictOrigin('search')
              setDistrictQuery('')
              setDistrictDraft(
                ['Barranco', 'San Miguel'].includes(searchDraft) ? searchDraft : 'Todos',
              )
              setDistrictOpen(true)
            }}
          >
            Elegir distrito
          </Button>
          <h3>Distritos de ejemplo</h3>
          {['Barranco', 'San Miguel']
            .filter((district) =>
              district
                .toLocaleLowerCase('es-PE')
                .includes(searchDraft.trim().toLocaleLowerCase('es-PE')),
            )
            .map((district) => (
              <button
                key={district}
                className="catalog-search-district"
                type="button"
                onClick={() => {
                  setQuery(district)
                  setSearchOpen(false)
                }}
              >
                <Icon name="location" /> <span>{district}</span>
                <strong>{district === 'Barranco' ? '1 espacio' : '2 espacios'}</strong>
                <Icon name="chevronRight" />
              </button>
            ))}
          {searchDraft.trim() && (
            <>
              <h3>Espacios de ejemplo</h3>
              {searchMatches.map((item) => (
                <article className="catalog-search-result" key={item.id}>
                  <a href={`/espacios/${item.id}`}>
                    {item.photo ? (
                      <Image src={item.photo} alt="" ratio="1 / 1" />
                    ) : (
                      <span className="catalog-search-no-photo">Sin foto</span>
                    )}
                    <span>
                      <strong>{item.name}</strong>
                      <br />
                      {item.district} · {money(item.rentCents)} al mes
                    </span>
                  </a>
                  <IconButton
                    label={
                      saved.ids.includes(item.id)
                        ? `Quitar ${item.name} de guardados`
                        : `Guardar ${item.name}`
                    }
                    icon="favorite"
                    pressed={saved.ids.includes(item.id)}
                    onClick={() => saved.toggle(item.id)}
                  />
                </article>
              ))}
              {saved.error && <p role="alert">{saved.error}</p>}
            </>
          )}
          {!searchDraft.trim() && !searchCleared && (
            <>
              <h3>Búsquedas de ejemplo</h3>
              {demoListings.slice(0, 2).map((item) => (
                <button
                  key={item.id}
                  className="catalog-search-example"
                  type="button"
                  onClick={() => {
                    setQuery(item.name)
                    setSearchDraft(item.name)
                    setSearchOpen(false)
                  }}
                >
                  <Icon name="history" />
                  <span>
                    <strong>{item.name}</strong>
                    <small>
                      {item.kind} · {item.district}
                    </small>
                  </span>
                  <Icon name="chevronRight" />
                </button>
              ))}
            </>
          )}
          <a
            className="catalog-search-map"
            href={searchMatches.length === 1 ? `/mapa?espacio=${searchMatches[0].id}` : '/mapa'}
          >
            <Icon name="map" />
            Explorar el mapa de ejemplo
          </a>
          {searchCleared ? (
            <p role="status" className="catalog-search-cleared">
              <Icon name="check" />
              <span>No hay historial de búsquedas en esta demostración.</span>
            </p>
          ) : (
            <p>No se guarda un historial de búsquedas.</p>
          )}
          <Button
            full
            onClick={() => {
              setQuery(searchDraft)
              setSearchOpen(false)
            }}
          >
            {searchCleared ? 'Ver todos los espacios' : 'Ver resultados'}
          </Button>
          {!searchCleared && (
            <Button
              full
              variant="link"
              onClick={() => {
                setSearchDraft('')
                setSearchCleared(true)
                searchInput.current?.focus()
              }}
            >
              Limpiar búsqueda
            </Button>
          )}
        </div>
      </Overlay>
      <Overlay title="Filtros" open={filterOpen} onDismiss={() => setFilterOpen(false)}>
        <div className="catalog-filter-fields">
          <ListRow
            leading="location"
            title={`Distrito: ${filterDraft.district === 'Todos' ? 'Todo Lima' : filterDraft.district}`}
            onOpen={() => {
              setDistrictOrigin('filters')
              setDistrictQuery('')
              setDistrictDraft(filterDraft.district)
              setDistrictOpen(true)
            }}
          />
          <RangeField
            id="filter"
            legend="Alquiler mensual"
            lowLabel="Alquiler mínimo en soles"
            highLabel="Alquiler máximo en soles"
            low={filterDraft.min}
            high={filterDraft.max}
            onLowChange={(min) => setFilterDraft({ ...filterDraft, min })}
            onHighChange={(max) => setFilterDraft({ ...filterDraft, max })}
            exampleMaxCents={Math.max(...demoListings.map((item) => item.rentCents))}
            invalid={!!filterError}
            errorId="catalog-filter-error"
            lowInputRef={filterMinInput}
          />
          <fieldset className="catalog-kind-fields">
            <legend>Tipo de espacio</legend>
            <div className="catalog-filters">
              {['Todos', 'Departamento', 'Minidepa', 'Habitación'].map((item) => (
                <button
                  key={item}
                  type="button"
                  aria-pressed={kindDraft === item}
                  onClick={() => setKindDraft(item)}
                >
                  {item}
                </button>
              ))}
            </div>
          </fieldset>
          <ListRow
            leading="bed"
            title="Dormitorios y baños"
            onOpen={() => {
              setRoomsDraft({ bedrooms: filterDraft.bedrooms, bathroom: filterDraft.bathroom })
              setRoomsOpen(true)
            }}
          />
          <ListRow
            leading="accessibility"
            title={`Servicios y acceso (${filterDraft.amenities.length})`}
            onOpen={() => {
              setAmenitiesDraft(filterDraft.amenities)
              setAmenitiesOpen(true)
            }}
          />
          <label className="catalog-unavailable-filter">
            <span>
              Con recorrido 360°
              <small>No hay panoramas autorizados en los ejemplos.</small>
            </span>
            <input type="checkbox" role="switch" disabled />
          </label>
          {filterError && (
            <p id="catalog-filter-error" role="alert">
              {filterError}
            </p>
          )}
          <Button full onClick={applyFilters}>
            Ver resultados
          </Button>
          <Button full variant="link" onClick={clearFilters}>
            Limpiar filtros
          </Button>
        </div>
      </Overlay>
      <Overlay
        title="Revisa el presupuesto"
        open={filterErrorOpen}
        onDismiss={() => setFilterErrorOpen(false)}
        returnFocus={filterMinInput}
      >
        <div className="catalog-budget-error">
          <dl>
            <div>
              <dt>Alquiler mínimo</dt>
              <dd>{filterDraft.min || 'Sin mínimo'}</dd>
            </div>
            <div>
              <dt>Alquiler máximo</dt>
              <dd>{filterDraft.max || 'Sin máximo'}</dd>
            </div>
          </dl>
          <p role="alert">{filterError}</p>
          <Button full onClick={() => setFilterErrorOpen(false)}>
            Corregir importes
          </Button>
          <Button
            full
            variant="link"
            onClick={() => {
              setFilterDraft({ ...filterDraft, min: '', max: '' })
              setFilterError('')
              setFilterErrorOpen(false)
            }}
          >
            Limpiar precio
          </Button>
        </div>
      </Overlay>
      <Overlay title="Elegir distrito" open={districtOpen} onDismiss={cancelDistrict}>
        <div className="catalog-district-search">
          <label htmlFor="district-search">Buscar distrito</label>
          <input
            id="district-search"
            type="search"
            value={districtQuery}
            onChange={(event) => setDistrictQuery(event.target.value)}
            placeholder="Por ejemplo, San Miguel"
          />
          {districtQuery.trim() && districtMatches.length === 0 && (
            <p role="status">
              No hay distritos de ejemplo que coincidan. Se conserva tu selección actual.
            </p>
          )}
        </div>
        <fieldset className="catalog-amenities">
          <legend>Distrito de ejemplo</legend>
          {districtChoices.map(([value, label]) => (
            <label
              key={value}
              className="catalog-district-choice"
              data-selected={districtDraft === value}
            >
              <Icon name="location" />
              <span>{label}</span>
              <input
                type="radio"
                name="district-example"
                checked={districtDraft === value}
                onChange={() => setDistrictDraft(value)}
              />
            </label>
          ))}
        </fieldset>
        <Button
          full
          onClick={() => {
            if (districtOrigin === 'search') {
              setQuery(districtDraft === 'Todos' ? '' : districtDraft)
              setSearchDraft(districtDraft === 'Todos' ? '' : districtDraft)
              setSearchOpen(false)
            } else {
              setFilterDraft({ ...filterDraft, district: districtDraft })
            }
            setDistrictOpen(false)
          }}
        >
          Aplicar distrito
        </Button>
        <Button full variant="link" onClick={cancelDistrict}>
          Cancelar
        </Button>
      </Overlay>
      <Overlay title="Dormitorios y baños" open={roomsOpen} onDismiss={() => setRoomsOpen(false)}>
        <div className="catalog-filter-fields">
          <fieldset className="catalog-room-field">
            <legend>Dormitorios mínimos</legend>
            <div className="catalog-room-options">
              {[
                ['0', 'Cualquiera'],
                ['1', '1 o más'],
                ['2', '2 o más'],
                ['3', '3 o más'],
              ].map(([value, label]) => (
                <label key={value} data-selected={roomsDraft.bedrooms === value}>
                  <input
                    type="radio"
                    name="bedrooms-example"
                    checked={roomsDraft.bedrooms === value}
                    onChange={() => setRoomsDraft({ ...roomsDraft, bedrooms: value })}
                  />
                  {label}
                </label>
              ))}
            </div>
          </fieldset>
          <fieldset className="catalog-amenities">
            <legend>Tipo de baño</legend>
            {[
              ['Todos', 'Cualquiera', 'bath'],
              ['Privado', 'Privado', 'lockKeyhole'],
              ['Compartido', 'Compartido', 'usersRound'],
            ].map(([value, label, icon]) => (
              <label
                key={value}
                className="catalog-district-choice"
                data-selected={roomsDraft.bathroom === value}
              >
                <Icon name={icon as 'bath' | 'lockKeyhole' | 'usersRound'} />
                <span>{label}</span>
                <input
                  type="radio"
                  name="bathroom-example"
                  checked={roomsDraft.bathroom === value}
                  onChange={() => setRoomsDraft({ ...roomsDraft, bathroom: value })}
                />
              </label>
            ))}
          </fieldset>
          <Button
            full
            onClick={() => {
              setFilterDraft({ ...filterDraft, ...roomsDraft })
              setRoomsOpen(false)
            }}
          >
            Aplicar ambientes
          </Button>
          <Button
            full
            variant="link"
            onClick={() => setRoomsDraft({ bedrooms: '0', bathroom: 'Todos' })}
          >
            Restablecer ambientes
          </Button>
          <Button full variant="link" onClick={() => setRoomsOpen(false)}>
            Cancelar
          </Button>
        </div>
      </Overlay>
      <Overlay title="Ordenar resultados" open={orderOpen} onDismiss={() => setOrderOpen(false)}>
        <fieldset className="catalog-amenities">
          <legend>Orden de los espacios de ejemplo</legend>
          {orderOptions.map(({ value, label, icon, disabled }) => (
            <label
              key={value}
              className="catalog-district-choice"
              data-selected={orderDraft === value}
              data-unavailable={disabled}
            >
              <Icon name={icon} />
              <span>{label}</span>
              <input
                type="radio"
                name="order-example"
                checked={orderDraft === value}
                disabled={disabled}
                onChange={() => setOrderDraft(value)}
              />
            </label>
          ))}
        </fieldset>
        <p>Los ejemplos no tienen fecha de publicación para ordenarlos por antigüedad.</p>
        <Button
          full
          onClick={() => {
            setOrder(orderDraft)
            setOrderOpen(false)
          }}
        >
          Aplicar orden
        </Button>
        <Button full variant="link" onClick={() => setOrderOpen(false)}>
          Cancelar
        </Button>
      </Overlay>
      <Overlay
        title={
          menu === 'recent'
            ? 'Vistos recientemente'
            : menu === 'loading'
              ? 'Buscando espacios'
              : 'Explorar'
        }
        open={menu !== null}
        onDismiss={() => setMenu(null)}
        className={
          menu === 'recent'
            ? 'listing-detail-panel catalog-recent-panel'
            : menu === 'loading'
              ? 'catalog-loading-panel'
              : ''
        }
        veilClassName={menu === 'recent' ? 'listing-detail-panel-veil' : ''}
        focusTitleOnChange
      >
        {menu === 'options' ? (
          <>
            <nav aria-label="Opciones de exploración" className="catalog-explore-menu">
              <a href="/q/catalogo-ejemplo">
                <Icon name="qr" /> <span>Abrir QR de catálogo de ejemplo</span>
                <Icon name="chevronRight" />
              </a>
              <button type="button" onClick={() => setMenu('loading')}>
                <Icon name="images" /> <span>Simular carga de catálogo</span>
                <Icon name="chevronRight" />
              </button>
              <button type="button" onClick={() => setMenu('recent')}>
                <Icon name="history" /> <span>Vistos recientemente de ejemplo</span>
                <Icon name="chevronRight" />
              </button>
              <a href="/guardados">
                <Icon name="favorite" /> <span>Guardados</span> <Icon name="chevronRight" />
              </a>
              <a href="/mis-visitas">
                <Icon name="calendar" />
                <span>Mis visitas de ejemplo</span>
                <Icon name="chevronRight" />
              </a>
              <a href="/alertas">
                <Icon name="notifications" />
                <span>Mis alertas de ejemplo</span>
                <Icon name="chevronRight" />
              </a>
              <a href="/contacto">
                <Icon name="contact" />
                <span>Contactar al administrador · ejemplo</span>
                <Icon name="chevronRight" />
              </a>
              <a href="/mapa">
                <Icon name="location" /> <span>Mapa de ejemplo</span> <Icon name="chevronRight" />
              </a>
              <a href="/ayuda">
                <Icon name="circleHelp" /> <span>Centro de ayuda</span> <Icon name="chevronRight" />
              </a>
              <a href="/preferencias">
                <Icon name="settings" /> <span>Accesibilidad y privacidad</span>
                <Icon name="chevronRight" />
              </a>
            </nav>
            <Button full variant="soft" onClick={() => setMenu(null)}>
              Volver al catálogo
            </Button>
          </>
        ) : menu === 'loading' ? (
          <>
            <p className="catalog-loading-query">
              <Icon name="search" /> {query.trim() || 'Lima, Perú'}
            </p>
            <p role="status">
              Estado de carga ilustrativo: no se está consultando ningún servicio.
            </p>
            <div className="catalog-skeleton" aria-hidden="true">
              <span />
              <span />
              <span />
            </div>
            <Button full onClick={() => setMenu(null)}>
              Mostrar catálogo de ejemplo
            </Button>
            <Button full variant="link" onClick={() => setMenu('options')}>
              Cancelar
            </Button>
          </>
        ) : menu === 'recent' ? (
          <>
            {showRecentExamples ? (
              <ul className="catalog-recent-list">
                {demoListings.map((item) => (
                  <li className="catalog-recent-card" key={item.id}>
                    <a className="catalog-recent-link" href={`/espacios/${item.id}`}>
                      {item.photo ? (
                        <Image src={item.photo} alt="" ratio="1 / 1" />
                      ) : (
                        <span className="catalog-recent-no-photo">Sin foto de ejemplo</span>
                      )}
                      <span className="catalog-recent-copy">
                        <strong>{item.kind}</strong>
                        <span>
                          {item.name} · {item.district}
                        </span>
                        <strong>
                          {money(item.rentCents)} <small>/ mes</small>
                        </strong>
                      </span>
                    </a>
                    <IconButton
                      label={
                        saved.ids.includes(item.id)
                          ? `Quitar ${item.name} de guardados`
                          : `Guardar ${item.name}`
                      }
                      icon="favorite"
                      pressed={saved.ids.includes(item.id)}
                      onClick={() => saved.toggle(item.id)}
                    />
                  </li>
                ))}
              </ul>
            ) : (
              <p role="status">No hay ejemplos recientes.</p>
            )}
            <p className="catalog-recent-note">
              Lista ilustrativa: no se registra tu historial de navegación.
            </p>
            {saved.error && <p role="alert">{saved.error}</p>}
            <div className="catalog-recent-actions">
              <Button full onClick={() => setMenu(null)}>
                Volver al catálogo
              </Button>
              {showRecentExamples && (
                <Button full variant="soft" onClick={() => setShowRecentExamples(false)}>
                  Limpiar ejemplos recientes
                </Button>
              )}
              <Button full variant="link" onClick={() => setMenu('options')}>
                Volver a opciones
              </Button>
            </div>
          </>
        ) : null}
      </Overlay>
      <Overlay
        title="Servicios y acceso"
        open={amenitiesOpen}
        onDismiss={() => setAmenitiesOpen(false)}
      >
        <fieldset className="catalog-amenities">
          <legend>Características de ejemplo</legend>
          {amenities.map((amenity) => (
            <label key={amenity}>
              <input
                type="checkbox"
                checked={amenitiesDraft.includes(amenity)}
                onChange={(event) =>
                  setAmenitiesDraft((current) =>
                    event.target.checked
                      ? [...current, amenity]
                      : current.filter((item) => item !== amenity),
                  )
                }
              />{' '}
              {amenity}
            </label>
          ))}
        </fieldset>
        <p>Los servicios y las medidas de acceso son ilustrativos y deben confirmarse.</p>
        <Button
          full
          onClick={() => {
            setFilterDraft({ ...filterDraft, amenities: amenitiesDraft })
            setAmenitiesOpen(false)
          }}
        >
          Aplicar selección
        </Button>
        <Button full variant="link" onClick={() => setAmenitiesDraft([])}>
          Restablecer
        </Button>
      </Overlay>
    </VisitorThemeScope>
  )
}
