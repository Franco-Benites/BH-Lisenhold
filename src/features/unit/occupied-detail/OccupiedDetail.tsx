'use client'

import type { DemoProperty } from '../../../entities/property/demo'
import type { DemoUnit } from '../../../entities/unit/demo'
import { Avatar, Button, Icon, ListRow, type IconName } from '../../../shared/ui'
import { money } from '../../../shared/utils/money'
import { useObjectUrl } from '../../../shared/utils/use-object-url'
import './occupied-detail.css'

export type OccupiedDetailProps = {
  property: Pick<DemoProperty, 'name' | 'district' | 'photo'>
  unit: Pick<DemoUnit, 'type' | 'number' | 'floor' | 'photos'>
  stay: { tenantName: string; rentCents: number | null; contractEndLabel?: string }
  amountsHidden?: boolean
  onHistory: () => void
  onEdit: () => void
  onLease: () => void
  onAccess: () => void
  onServices: () => void
  onPayments: () => void
  onBack: () => void
}

export function OccupiedDetail({
  property,
  unit,
  stay,
  amountsHidden = false,
  onHistory,
  onEdit,
  onLease,
  onAccess,
  onServices,
  onPayments,
  onBack,
}: OccupiedDetailProps) {
  const photo = useObjectUrl(unit.photos[0] ?? property.photo)
  const actions: { label: string; icon: IconName; onClick: () => void }[] = [
    { label: 'Historial', icon: 'history', onClick: onHistory },
    { label: 'Acceso', icon: 'security', onClick: onAccess },
    { label: 'Servicios', icon: 'water', onClick: onServices },
    { label: 'Cobros', icon: 'payments', onClick: onPayments },
  ]
  return (
    <div className="occupied-detail-container">
      <div className="occupied-detail">
        <div
          className="occupied-detail__cover"
          style={
            photo
              ? { backgroundImage: `linear-gradient(transparent, #102237), url("${photo}")` }
              : undefined
          }
        >
          <strong>{property.name}</strong>
          <span>
            {property.district} · {unit.floor}
          </span>
        </div>
        <p className="occupied-detail__demo">Datos de demostración</p>
        <div className="occupied-detail__tenant">
          <Avatar name={stay.tenantName} />
          <div>
            <strong>{stay.tenantName}</strong>
            <span>
              {property.name} · {unit.type} {unit.number}
            </span>
          </div>
        </div>
        <dl className="occupied-detail__metrics">
          <div>
            <dt>Alquiler</dt>
            <dd>{amountsHidden ? 'Monto oculto' : money(stay.rentCents)}</dd>
          </div>
          <div>
            <dt>Estado</dt>
            <dd>Ocupado</dd>
          </div>
        </dl>
        <div className="occupied-detail__actions">
          {actions.map(({ label, icon, onClick }) => (
            <button type="button" key={label} onClick={onClick}>
              <span>
                <Icon name={icon} />
              </span>
              {label}
            </button>
          ))}
        </div>
        <ListRow
          leading="file"
          title="Contrato vigente"
          detail={stay.contractEndLabel}
          onOpen={onLease}
        />
        <div className="occupied-detail__footer">
          <Button full icon="lease" onClick={onLease}>
            Ver alquiler
          </Button>
          <Button full variant="link" onClick={onEdit}>
            Editar espacio
          </Button>
          <Button full variant="link" onClick={onBack}>
            Volver
          </Button>
        </div>
      </div>
    </div>
  )
}
