import { useEffect } from 'react'
import { Actions, usePrivate } from '../../../entities/session/flow'
import type { DemoProperty } from '../../../entities/property/demo'
import { unitDetailView, unitEditView, type DemoUnit } from '../../../entities/unit/demo'
import { money } from '../../../shared/utils/money'
import { calendarDate } from '../../../shared/utils/calendar-date'
import { Badge, Button, Image, ListRow, Notice, Text } from '../../../shared/ui'
import { useObjectUrl } from '../../../shared/utils/use-object-url'

export function UnitDetail({
  unit,
  property,
  unblock,
  openPublication,
}: {
  unit?: DemoUnit
  property?: DemoProperty
  unblock: (id: string) => void
  openPublication: (unit: DemoUnit) => void
}) {
  const { view, go, back, commit, amountsHidden, setAmountsHidden } = usePrivate()
  const photo = useObjectUrl(unit?.photos[0])
  useEffect(() => {
    if (!unit || !property) go('A301', 'El espacio ya no está disponible.', true)
    else if (['A404', 'A415', 'A417', 'A418'].includes(view) && view !== unitDetailView(unit))
      go(unitDetailView(unit), undefined, true)
  }, [view, unit?.id, unit?.blocked, unit?.type, property?.id])
  if (
    !unit ||
    !property ||
    (['A404', 'A415', 'A417', 'A418'].includes(view) && view !== unitDetailView(unit))
  )
    return null
  return (
    <div className="p-flow p2-unit-detail">
      {photo ? (
        <div className="p2-unit-cover">
          <Image src={photo} alt={`Foto de ${unit.type} ${unit.number}`} />
          <div>
            <h3>{property.name}</h3>
            <p>
              {property.district} · {unit.floor}
            </p>
          </div>
        </div>
      ) : (
        <div>
          <h3>
            {property.name} · {unit.type} {unit.number}
          </h3>
          <p>
            {property.district} · {unit.floor}
          </p>
        </div>
      )}
      {!unit.blocked && (
        <>
          <div className="p3-lease-amount">
            <div>
              <span>Alquiler mensual</span>
              <Text as="p" variant={amountsHidden ? 'section' : 'amount'} weight={700}>
                {amountsHidden ? 'Monto oculto' : money(unit.rentCents)}
              </Text>
            </div>
            <Badge tone={unit.available ? 'success' : 'neutral'}>
              {unit.available ? 'Disponible' : 'No disponible'}
            </Badge>
          </div>
          <Button variant="link" onClick={() => setAmountsHidden(!amountsHidden)}>
            {amountsHidden ? 'Mostrar montos' : 'Ocultar montos'}
          </Button>
        </>
      )}
      {unit.blocked ? (
        <>
          <div className="p2-unit-maintenance">
            <ListRow
              title={unit.maintenance?.reason ?? 'Mantenimiento'}
              detail={`Hasta ${calendarDate(unit.maintenance?.until ?? '')}`}
              end={<Badge tone="warning">Bloqueado</Badge>}
            />
          </div>
          <Notice icon="info" tone="info">
            Al finalizar el mantenimiento se recuperará el estado anterior. La publicación se
            gestiona por separado.
          </Notice>
          <Actions
            primary={unit.availableBeforeBlock ? 'Marcar disponible' : 'Finalizar mantenimiento'}
            icon="lockOpen"
            secondary="Volver"
            accept={() =>
              commit(() => {
                unblock(unit.id)
                go(unitDetailView({ ...unit, blocked: false }), undefined, true)
              })
            }
            cancel={back}
          />
        </>
      ) : (
        <>
          <dl className="p2-unit-facts">
            <div>
              <dt>Área</dt>
              <dd>{unit.area} m²</dd>
            </div>
            <div>
              <dt>Dormitorios</dt>
              <dd>{unit.bedrooms}</dd>
            </div>
            <div>
              <dt>Baños</dt>
              <dd>{unit.bathrooms}</dd>
            </div>
            {['Habitación', 'Minidepartamento'].includes(unit.type) && (
              <div>
                <dt>Tipo de baño</dt>
                <dd>
                  {unit.bathroomKind === 'privado'
                    ? 'Privado'
                    : unit.bathroomKind === 'compartido'
                      ? 'Compartido'
                      : 'Sin especificar'}
                </dd>
              </div>
            )}
            <div>
              <dt>Amoblado</dt>
              <dd>{unit.furnished ? 'Sí' : 'No'}</dd>
            </div>
          </dl>
          <ListRow
            leading="publications"
            title="Consultar anuncio de ejemplo"
            detail="Simula un anuncio en pausa; no consulta publicaciones reales"
            onOpen={() => openPublication(unit)}
          />
          <ListRow
            leading="lease"
            title="Ver ocupación de ejemplo"
            detail="Simulación independiente de la disponibilidad del espacio"
            onOpen={() => go('A403')}
          />
          <div className="p2-unit-extra-actions">
            <ListRow leading="history" title="Historial de ocupación" onOpen={() => go('A412')} />
            <ListRow
              leading="maintenance"
              title="Bloquear por mantenimiento"
              onOpen={() => go('A414')}
            />
          </div>
          <div className="p-actions">
            {unit.available && (
              <Button full icon="lease" onClick={() => go('A503')}>
                Crear alquiler
              </Button>
            )}
            <div className="p2-unit-secondary">
              <Button full variant="link" onClick={() => go(unitEditView(unit))}>
                Editar espacio
              </Button>
              <Button full variant="link" onClick={back}>
                Volver
              </Button>
            </div>
          </div>
        </>
      )}
    </div>
  )
}
