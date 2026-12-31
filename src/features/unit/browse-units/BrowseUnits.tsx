import { useState } from 'react'
import { usePrivate } from '../../../entities/session/flow'
import type { DemoProperty } from '../../../entities/property/demo'
import type { DemoUnit } from '../../../entities/unit/demo'
import {
  Button,
  ChoiceRow,
  FormField,
  ListRow,
  Notice,
  Overlay,
  SegmentedControl,
} from '../../../shared/ui'
import { money } from '../../../shared/utils/money'

export function BrowseUnits({
  properties,
  units,
  type,
  setType,
  openUnit,
  openOccupied,
}: {
  properties: DemoProperty[]
  units: DemoUnit[]
  type: string
  setType: (type: string) => void
  openUnit: (unit: DemoUnit) => void
  openOccupied: (unit: DemoUnit) => void
}) {
  const { main, view, go, back, unitListOrigin, amountsHidden } = usePrivate()
  const [draft, setDraft] = useState(type)
  const [propertyId, setPropertyId] = useState('')
  const visible = units.filter((unit) =>
    properties.some((property) => property.id === unit.propertyId),
  )
  const available = visible.filter((unit) => unit.available && !unit.blocked)
  return (
    <div className="p-flow p2-property-step">
      {main === 'A401' && (
        <div className="p2-availability-summary">
          <div>
            <span>Espacios registrados</span>
            <strong>{visible.length}</strong>
          </div>
          <div>
            <span>Disponibles</span>
            <strong>{available.length}</strong>
          </div>
        </div>
      )}
      <SegmentedControl
        label="Estado de los espacios"
        items={['Todos', 'Libres', 'Ocupados']}
        value={main === 'A401' ? 0 : main === 'A402' ? 1 : 2}
        onChange={(index) => go(index === 0 ? 'A401' : index === 1 ? 'A402' : 'A419')}
      />
      {main === 'A401' ? (
        <>
          {properties.map((property) => {
            const items = visible.filter((unit) => unit.propertyId === property.id)
            if (!items.length) return null
            return (
              <section key={property.id} className="p2-unit-group">
                <h3>{property.name}</h3>
                <p>{property.district}</p>
                <div className="p2-unit-grid">
                  {items.map((unit) => (
                    <button
                      key={unit.id}
                      type="button"
                      data-available={unit.available && !unit.blocked}
                      onClick={() => openUnit(unit)}
                    >
                      <strong>{unit.number}</strong>
                      <span>
                        {unit.blocked ? 'Bloqueado' : unit.available ? 'Libre' : 'No libre'}
                      </span>
                    </button>
                  ))}
                </div>
              </section>
            )
          })}
          {!visible.length && <p>Aún no hay espacios registrados.</p>}
          <Notice icon="info">Elige un espacio para consultar su detalle.</Notice>
          <div className="p-actions">
            <Button full icon="doorOpen" onClick={() => go('A402')}>
              Ver espacios libres
            </Button>
            <Button full variant="link" onClick={back}>
              Volver
            </Button>
          </div>
        </>
      ) : main === 'A419' ? (
        <>
          <FormField label="Inmueble">
            {(props) => (
              <select
                {...props}
                className="p2-select"
                value={propertyId}
                onChange={(event) => setPropertyId(event.target.value)}
              >
                <option value="">Todos los inmuebles</option>
                {properties.map((property) => (
                  <option key={property.id} value={property.id}>
                    {property.name}
                  </option>
                ))}
              </select>
            )}
          </FormField>
          <Notice icon="info">La ocupación estará disponible al integrar alquileres.</Notice>
          {visible
            .filter((unit) => !propertyId || unit.propertyId === propertyId)
            .map((unit) => (
              <ListRow
                key={unit.id}
                leading="doorOpen"
                title={`${unit.type} ${unit.number}`}
                detail="Vista de ocupación de ejemplo"
                onOpen={() => openOccupied(unit)}
              />
            ))}
          <div className="p-actions">
            <Button full onClick={() => go('A501')}>
              Ver alquileres
            </Button>
            <Button full variant="link" onClick={() => go('A401')}>
              Volver al mapa
            </Button>
          </div>
        </>
      ) : (
        <>
          {available
            .filter((unit) => !type || unit.type === type)
            .map((unit) => {
              const property = properties.find((item) => item.id === unit.propertyId)!
              return (
                <ListRow
                  key={unit.id}
                  leading="doorOpen"
                  title={`${unit.type} ${unit.number}`}
                  detail={`${property.name} · ${property.district} · ${amountsHidden ? 'Monto oculto' : money(unit.rentCents)}`}
                  onOpen={() => openUnit(unit)}
                />
              )
            })}
          {!available.some((unit) => !type || unit.type === type) && (
            <p>No hay espacios disponibles para este filtro.</p>
          )}
          <Button
            variant="soft"
            onClick={() => {
              setDraft(type)
              go('A416')
            }}
          >
            Filtrar espacios
          </Button>
          <div className="p-actions">
            <Button full icon="lease" onClick={() => go('A503')}>
              Crear un alquiler
            </Button>
            <Button full variant="link" onClick={back}>
              {unitListOrigin === 'A210' ? 'Volver a ocupación' : 'Volver al mapa'}
            </Button>
          </div>
          {view === 'A416' && (
            <Overlay
              title="Filtrar espacios"
              open={view === 'A416'}
              onDismiss={() => go('A402', undefined, true)}
            >
              <div className="p-flow">
                {(
                  [
                    ['', 'Todos', 'layoutGrid'],
                    ['Departamento', 'Departamento', 'property'],
                    ['Minidepartamento', 'Minidepartamento', 'home'],
                    ['Habitación', 'Habitación', 'bed'],
                  ] as const
                ).map(([value, label, icon]) => (
                  <ChoiceRow
                    key={value}
                    name="unitType"
                    label={label}
                    icon={icon}
                    checked={draft === value}
                    onChange={() => setDraft(value)}
                  />
                ))}
                <Button
                  full
                  onClick={() => {
                    setType(draft)
                    go('A402', undefined, true)
                  }}
                >
                  Ver resultados
                </Button>
                <Button full variant="link" onClick={() => go('A402', undefined, true)}>
                  Cancelar
                </Button>
              </div>
            </Overlay>
          )}
        </>
      )}
    </div>
  )
}
