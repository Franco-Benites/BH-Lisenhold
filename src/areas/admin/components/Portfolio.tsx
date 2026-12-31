import { useEffect } from 'react'
import { Actions, usePrivate } from '../../../entities/session/flow'
import { Icon, ListRow } from '../../../shared/ui'
import { PropertySummary } from '../../../entities/session/Summaries'
import type { DemoProperty } from '../../../entities/property/demo'
import { unitDetailView, type DemoUnit } from '../../../entities/unit/demo'
import { useObjectUrl } from '../../../shared/utils/use-object-url'
import { DashboardSummary } from '../../../features/portfolio/dashboard-summary/DashboardSummary'

export function PortfolioContext({
  properties,
  units,
  selectedProperty,
  selectedUnit,
  selectUnit,
}: {
  properties: DemoProperty[]
  units: DemoUnit[]
  selectedProperty: string
  selectedUnit: string
  selectUnit: (id: string) => void
}) {
  const { main, go } = usePrivate()
  const propertyPage = /^A3/.test(main)
  const unitPage = /^A4/.test(main)
  const unitDetail = ['A403', 'A404', 'A415', 'A417', 'A418'].includes(main)
  const unitEdit = ['A411', 'A420', 'A421', 'A422'].includes(main)
  const unitHistory = ['A412', 'A413'].includes(main)
  const unitDirectory = ['A401', 'A402', 'A419'].includes(main)
  const property =
    unitHistory && selectedUnit === 'demo-history'
      ? undefined
      : properties.find(
          (item) =>
            item.id ===
            (selectedProperty || units.find((unit) => unit.id === selectedUnit)?.propertyId),
        )
  const cover = useObjectUrl(
    unitDetail || unitEdit || unitHistory || unitDirectory ? property?.photo : undefined,
  )
  return (
    <aside className="p-context p-card p-flow">
      {(unitDetail || unitEdit || unitHistory || unitDirectory) && property ? (
        <div
          className="p2-context-cover"
          style={
            cover
              ? { backgroundImage: `linear-gradient(transparent, #061b33c9), url("${cover}")` }
              : undefined
          }
        >
          <strong>{property.name}</strong>
          <span>{property.district}</span>
        </div>
      ) : (
        <PropertySummary
          title={
            unitHistory || unitDirectory
              ? 'Espacios'
              : unitPage
                ? 'Registro de espacio'
                : propertyPage
                  ? 'Mis inmuebles'
                  : 'Inicio'
          }
          detail={
            unitHistory
              ? 'Datos de demostración'
              : unitDirectory || unitPage
                ? 'Inmuebles'
                : propertyPage
                  ? `${properties.length} inmuebles`
                  : 'Resumen'
          }
          image="verde"
        />
      )}
      {unitDirectory ? (
        <nav aria-label="Espacios del inmueble">
          {units
            .filter((unit) => !property || unit.propertyId === property.id)
            .map((unit) => (
              <ListRow
                key={unit.id}
                leading={unit.type === 'Habitación' ? 'bed' : 'doorOpen'}
                title={`${unit.type} ${unit.number}`}
                selected={unit.id === selectedUnit}
                onOpen={() => {
                  selectUnit(unit.id)
                  go(unitDetailView(unit))
                }}
              />
            ))}
        </nav>
      ) : unitHistory && !property ? (
        <nav aria-label="Espacios del inmueble">
          <ListRow leading="doorOpen" title="Departamento de ejemplo · 103" />
        </nav>
      ) : (unitDetail || unitEdit || unitHistory) && property ? (
        <nav aria-label="Espacios del inmueble">
          {units
            .filter((unit) => unit.propertyId === property.id)
            .map((unit) => (
              <ListRow
                key={unit.id}
                leading={
                  unit.type === 'Habitación'
                    ? 'bed'
                    : unit.type === 'Minidepartamento'
                      ? 'home'
                      : 'doorOpen'
                }
                title={`${unit.type} ${unit.number}`}
                selected={unit.id === selectedUnit}
                onOpen={
                  unitDetail
                    ? () => {
                        selectUnit(unit.id)
                        go(unitDetailView(unit))
                      }
                    : undefined
                }
              />
            ))}
        </nav>
      ) : unitPage ? (
        <nav aria-label="Registro de espacio">
          <ListRow leading="property" title="Inmueble" selected={main === 'A405'} />
          <ListRow leading="doorOpen" title="Tipo de espacio" />
          <ListRow leading="settings" title="Características" selected={main === 'A408'} />
          <ListRow leading="payments" title="Precio" selected={main === 'A409'} />
          <ListRow leading="images" title="Fotos" />
        </nav>
      ) : propertyPage ? (
        <nav aria-label="Mis inmuebles">
          {properties.map((property) => (
            <ListRow
              key={property.id}
              leading="property"
              title={property.name}
              detail={property.district}
            />
          ))}
        </nav>
      ) : (
        <nav aria-label="Inicio">
          <ListRow
            leading="home"
            title="Resumen"
            selected={['A201', 'A212'].includes(main)}
            onOpen={() => go('A201')}
          />
          <ListRow
            leading="payments"
            title="Cobros"
            selected={main === 'A209'}
            onOpen={() => go('A209')}
          />
          <ListRow
            leading="layoutGrid"
            title="Ocupación"
            selected={main === 'A210'}
            onOpen={() => go('A210')}
          />
          <ListRow
            leading="notifications"
            title="Notificaciones"
            selected={['A206', 'A207'].includes(main)}
            onOpen={() => go('A206')}
          />
          <ListRow leading="property" title="Inmuebles" onOpen={() => go('A301')} />
        </nav>
      )}
      {!unitEdit && (!unitHistory || property) && (
        <Actions
          primary={
            unitDetail || unitHistory || unitDirectory
              ? 'Ver mapa de espacios'
              : propertyPage
                ? 'Nuevo inmueble'
                : 'Acciones rápidas'
          }
          icon={unitDetail || unitHistory || unitDirectory ? 'layoutGrid' : 'plus'}
          variant="soft"
          accept={() =>
            go(unitDetail || unitHistory || unitDirectory ? 'A401' : propertyPage ? 'A305' : 'A203')
          }
        />
      )}
    </aside>
  )
}

export function Portfolio({
  properties,
  units,
  period,
  hidden,
  setHidden,
  openProperty,
  openPeriod,
}: {
  properties: DemoProperty[]
  units: DemoUnit[]
  period: string
  hidden: boolean
  setHidden: (hidden: boolean) => void
  openProperty: (id: string) => void
  openPeriod: () => void
}) {
  const { view, main, go } = usePrivate()
  useEffect(() => {
    if (view === 'A211' && properties.length > 0) go('A201', undefined, true)
  }, [view, properties.length])
  if (view === 'A211' && properties.length > 0) return null
  if (['A201', 'A209', 'A210', 'A212'].includes(main))
    return (
      <DashboardSummary
        properties={properties}
        units={units}
        period={period}
        hidden={hidden}
        setHidden={setHidden}
        openPeriod={openPeriod}
        openProperty={openProperty}
      />
    )
  if (main === 'A211')
    return (
      <div className="p-flow">
        <div className="p2-result">
          <Icon name="property" />
          <h3>Agrega tu primer inmueble</h3>
          <p>
            Empieza por el edificio o la casa. Después podrás registrar cada espacio que alquilas.
          </p>
        </div>
        <ListRow leading="location" title="Inmueble" detail="Nombre, distrito y dirección" />
        <ListRow leading="doorOpen" title="Espacios" detail="Departamentos o habitaciones" />
        <ListRow leading="lease" title="Alquiler" detail="Inquilino, fechas y condiciones" />
        <ListRow leading="settings" title="Ajustes" onOpen={() => go('A1301')} />
        <Actions primary="Crear inmueble" icon="plus" accept={() => go('A305')} />
      </div>
    )
  return (
    <div className="p-flow">
      <p>Inmuebles registrados en esta demostración</p>
      {properties.length === 0 ? (
        <p>Aún no tienes inmuebles registrados.</p>
      ) : (
        properties.map((property) => (
          <ListRow
            key={property.id}
            leading="property"
            title={property.name}
            detail={property.district}
          />
        ))
      )}
      <Actions primary="Nuevo inmueble" icon="plus" accept={() => go('A305')} />
    </div>
  )
}
