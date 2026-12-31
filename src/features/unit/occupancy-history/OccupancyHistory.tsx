'use client'

import type { DemoProperty } from '../../../entities/property/demo'
import type { DemoUnit } from '../../../entities/unit/demo'
import { Button, ListRow, Notice } from '../../../shared/ui'
import { money } from '../../../shared/utils/money'
import './occupancy-history.css'

export type OccupancyStay = {
  id: string
  tenantName: string
  startsOn: string
  endsOn?: string
  current: boolean
  balanceCents?: number | null
  depositStatus?: string
  accessStatus?: string
  document?: { name: string; detail?: string }
}

export type OccupancyHistoryProps = {
  property: Pick<DemoProperty, 'name' | 'district'>
  unit: Pick<DemoUnit, 'number' | 'type' | 'floor'>
  stays: readonly OccupancyStay[]
  selectedStayId?: string
  onSelectStay: (stayId: string) => void
  onBack: () => void
  onOpenCurrent?: (stayId: string) => void
  onOpenDocument?: (stayId: string) => void
}

function dateLabel(value: string) {
  const date = new Date(`${value}T00:00:00Z`)
  return Number.isNaN(date.getTime())
    ? 'Fecha no disponible'
    : new Intl.DateTimeFormat('es-PE', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
        timeZone: 'UTC',
      }).format(date)
}

function period(stay: OccupancyStay) {
  return stay.endsOn
    ? `${dateLabel(stay.startsOn)} – ${dateLabel(stay.endsOn)}`
    : `Desde el ${dateLabel(stay.startsOn)}`
}

/** The caller supplies only stays and document metadata authorized by its service. */
export function OccupancyHistory({
  property,
  unit,
  stays,
  selectedStayId,
  onSelectStay,
  onBack,
  onOpenCurrent,
  onOpenDocument,
}: OccupancyHistoryProps) {
  const current = stays.find((stay) => stay.current)
  const previous = stays.filter((stay) => !stay.current)
  const selected = previous.find((stay) => stay.id === selectedStayId)
  const unitName = `${unit.type} ${unit.number}`

  return (
    <div className="occupancy-history">
      <div className="occupancy-history__context">
        <ListRow
          leading={selected ? 'security' : 'building'}
          title={selected ? 'Historial privado' : `${property.name} · ${unitName}`}
          detail={
            selected ? `${property.name} · ${unitName}` : `${property.district} · ${unit.floor}`
          }
        />
      </div>
      {selected ? (
        <>
          <div className="occupancy-history__summary">
            <strong>{selected.tenantName}</strong>
            <span>Cerrada</span>
            <small>{period(selected)}</small>
          </div>
          <dl className="occupancy-history__facts">
            <div>
              <dt>Saldo pendiente</dt>
              <dd>{money(selected.balanceCents ?? null)}</dd>
            </div>
            <div>
              <dt>Garantía</dt>
              <dd>{selected.depositStatus ?? 'Sin información'}</dd>
            </div>
            <div>
              <dt>Acceso</dt>
              <dd>{selected.accessStatus ?? 'Sin información'}</dd>
            </div>
          </dl>
          {selected.document && (
            <ListRow
              leading="file"
              title={selected.document.name}
              detail={selected.document.detail}
              onOpen={onOpenDocument ? () => onOpenDocument(selected.id) : undefined}
            />
          )}
          <Notice icon="security">Los documentos corresponden únicamente a esta estancia.</Notice>
          <Button full onClick={onBack}>
            Volver al historial
          </Button>
        </>
      ) : (
        <>
          {current && (
            <section>
              <h3>Estancia actual</h3>
              <div className="occupancy-history__current">
                <ListRow
                  leading="user"
                  title={current.tenantName}
                  detail={period(current)}
                  onOpen={onOpenCurrent ? () => onOpenCurrent(current.id) : undefined}
                />
              </div>
            </section>
          )}
          <section>
            <h3>Estancias anteriores</h3>
            {previous.length ? (
              <ul className="occupancy-history__list" role="list">
                {previous.map((stay) => (
                  <li key={stay.id}>
                    <ListRow
                      leading="user"
                      title={stay.tenantName}
                      detail={period(stay)}
                      onOpen={() => onSelectStay(stay.id)}
                    />
                  </li>
                ))}
              </ul>
            ) : (
              <p>No hay estancias anteriores disponibles.</p>
            )}
          </section>
          <Notice icon="shieldCheck" tone="info">
            Consulta el detalle de cada estancia anterior.
          </Notice>
          {current && onOpenCurrent && (
            <Button full onClick={() => onOpenCurrent(current.id)}>
              Ver alquiler actual
            </Button>
          )}
        </>
      )}
    </div>
  )
}
