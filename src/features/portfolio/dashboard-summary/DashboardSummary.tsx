import type { DemoProperty } from '../../../entities/property/demo'
import type { DemoUnit } from '../../../entities/unit/demo'
import { Actions, usePrivate } from '../../../entities/session/flow'
import {
  Button,
  Avatar,
  DonutChart,
  IconButton,
  ListRow,
  Notice,
  ProgressBar,
  SegmentedControl,
} from '../../../shared/ui'
import { useObjectUrl } from '../../../shared/utils/use-object-url'
import { periodLabel } from '../select-period/SelectPeriod'
import './dashboard.css'

function PropertyCard({ property, onOpen }: { property: DemoProperty; onOpen: () => void }) {
  const cover = useObjectUrl(property.photo)

  return (
    <button
      type="button"
      className="p2-dashboard-property"
      onClick={onOpen}
      style={
        cover
          ? { backgroundImage: `linear-gradient(transparent, #102237), url("${cover}")` }
          : undefined
      }
    >
      <strong>{property.name}</strong>
      <span>{property.district}</span>
    </button>
  )
}

export function DashboardSummary({
  properties,
  units,
  period,
  hidden,
  setHidden,
  openPeriod,
  openProperty,
}: {
  properties: DemoProperty[]
  units: DemoUnit[]
  period: string
  hidden: boolean
  setHidden: (value: boolean) => void
  openPeriod: () => void
  openProperty: (id: string) => void
}) {
  const { main, go, back, future, data } = usePrivate()
  const tab = main === 'A209' ? 1 : main === 'A210' ? 2 : 0
  const activeUnits = units.filter((unit) =>
    properties.some((property) => property.id === unit.propertyId),
  )
  const available = (id?: string) =>
    activeUnits.filter((unit) => (!id || unit.propertyId === id) && unit.available && !unit.blocked)
      .length
  return (
    <div className="p-flow p2-dashboard">
      {tab !== 2 && (
        <div className="p2-dashboard-hero">
          <button
            className="p2-dashboard-account p-mobile"
            type="button"
            aria-label="Gestionar cuenta desde foto"
            onClick={() => go('A202')}
          >
            <Avatar name={data.profile.name} src={data.profile.photo} size={44} />
            <span>BH-Lisenhold</span>
          </button>
          <span>Cobrado · {periodLabel(period)}</span>
          <IconButton
            icon={hidden ? 'eyeOff' : 'eye'}
            label={hidden ? 'Mostrar montos' : 'Ocultar montos'}
            variant="photo"
            onClick={() => {
              setHidden(!hidden)
              if (tab === 0) go(hidden ? 'A201' : 'A212')
            }}
          />
          <strong>{hidden ? 'Montos ocultos' : 'Sin información'}</strong>
        </div>
      )}
      <SegmentedControl
        label="Resumen de gestión"
        items={['Resumen', 'Cobros', 'Ocupación']}
        value={tab}
        onChange={(index) =>
          go(index === 1 ? 'A209' : index === 2 ? 'A210' : hidden ? 'A212' : 'A201')
        }
      />
      {tab === 0 ? (
        <>
          <div className="p2-dashboard-links">
            <Button variant="soft" onClick={() => go('A202')}>
              Mi gestión
            </Button>
            <Button variant="soft" onClick={openPeriod}>
              Cambiar periodo
            </Button>
            <Button variant="soft" onClick={() => go('A204')}>
              Buscar en mi cartera
            </Button>
            <Button variant="soft" onClick={() => go('A206')}>
              Ver notificaciones
            </Button>
          </div>
          <Notice icon="info">
            Los datos de cobranza estarán disponibles al integrar el servicio.
          </Notice>
          <h3>Para hoy · ejemplos</h3>
          <ListRow
            leading="clock"
            title="Pagos pendientes de ejemplo"
            detail="Revisar cobros"
            onOpen={() => go('A701')}
          />
          <ListRow
            leading="water"
            title="Servicio de agua de ejemplo"
            detail="Revisar reparto"
            onOpen={() => go('A803')}
          />
          <p className="p2-dashboard-count">
            <span>Tu cartera</span>
            {activeUnits.length}{' '}
            {activeUnits.length === 1 ? 'espacio registrado' : 'espacios registrados'}
          </p>
          <h3>Mis inmuebles</h3>
          <div className="p2-dashboard-properties">
            {properties.map((property) => (
              <PropertyCard
                key={property.id}
                property={property}
                onOpen={() => openProperty(property.id)}
              />
            ))}
          </div>
          <Actions
            primary={hidden ? 'Mostrar montos' : 'Ver todos'}
            icon={hidden ? 'eye' : undefined}
            secondary="Acciones rápidas"
            accept={() => {
              if (hidden) {
                setHidden(false)
                go('A201')
              } else {
                go('A301')
              }
            }}
            cancel={() => go('A203')}
          >
            {hidden && (
              <Button full variant="link" onClick={() => go('A301')}>
                Ver todos
              </Button>
            )}
          </Actions>
        </>
      ) : tab === 1 ? (
        <>
          <Notice icon="info">Los cobros del periodo aún no están disponibles.</Notice>
          <h3>Ejemplo visual de cobros</h3>
          <div className="p2-chart-heading">
            <span>Cobrado</span>
            <strong>84 %</strong>
          </div>
          <ProgressBar value={84} label="Cobrado de ejemplo" />
          <div className="p2-availability-summary">
            <div>
              <span>Confirmados</span>
              <strong>10</strong>
            </div>
            <div>
              <span>Vencidos</span>
              <strong>2</strong>
            </div>
          </div>
          <h3>Falta cobrar · ejemplo</h3>
          <ListRow
            leading="user"
            title="Persona de ejemplo"
            detail="Espacio de ejemplo · 201"
            onOpen={() => go('A701')}
          />
          <ListRow
            leading="user"
            title="Persona de ejemplo 2"
            detail="Espacio de ejemplo · 202"
            onOpen={() => go('A701')}
          />
          <Button icon="payments" onClick={() => go('A701')}>
            Ver cobros
          </Button>
          <Button variant="link" onClick={back}>
            Volver
          </Button>
        </>
      ) : (
        <>
          <Notice icon="info">La ocupación real aún no está disponible.</Notice>
          <h3>Ejemplo visual de ocupación</h3>
          <div className="p2-chart-row">
            <DonutChart value={80} label="Ocupación de ejemplo" />
            <div>
              <strong>12 ocupados</strong>
              <p>3 disponibles</p>
            </div>
          </div>
          <h3>Ocupación por inmueble · ejemplo</h3>
          {[
            { name: 'Inmueble de ejemplo 1', occupied: '5 de 5', value: 100 },
            { name: 'Inmueble de ejemplo 2', occupied: '4 de 5', value: 80 },
            { name: 'Inmueble de ejemplo 3', occupied: '3 de 5', value: 60 },
          ].map((item) => (
            <div className="p2-occupancy-example" key={item.name}>
              <div className="p2-chart-heading">
                <span>{item.name}</span>
                <strong>{item.occupied}</strong>
              </div>
              <ProgressBar value={item.value} label={`${item.name}: ocupación de ejemplo`} />
            </div>
          ))}
          <p className="p2-dashboard-availability">
            <strong>{available()}</strong> espacios disponibles de {activeUnits.length} registrados
          </p>
          <h3>Disponibilidad por inmueble</h3>
          {properties.map((property) => (
            <ListRow
              key={property.id}
              leading="property"
              title={property.name}
              detail={`${available(property.id)} disponibles de ${activeUnits.filter((unit) => unit.propertyId === property.id).length}`}
            />
          ))}
          <Button variant="soft" onClick={() => go('A402')}>
            Ver disponibles
          </Button>
          <Button icon="layoutGrid" onClick={() => go('A401')}>
            Ver mapa de espacios
          </Button>
          <Button variant="link" onClick={back}>
            Volver
          </Button>
        </>
      )}
    </div>
  )
}
