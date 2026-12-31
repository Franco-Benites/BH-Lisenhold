import { useEffect, useState } from 'react'
import { Actions, usePrivate } from '../../../entities/session/flow'
import type { DemoProperty } from '../../../entities/property/demo'
import { unitDetailView, type DemoUnit, type UnitChanges } from '../../../entities/unit/demo'
import { Badge, Button, FormField, Image, Input, ListRow, Notice, Switch } from '../../../shared/ui'
import { inputAmount, parseCents } from '../../../shared/utils/money'
import { useObjectUrl } from '../../../shared/utils/use-object-url'

export function EditUnit({
  unit,
  property,
  save,
}: {
  unit?: DemoUnit
  property?: DemoProperty
  save: (id: string, changes: UnitChanges) => void
}) {
  const { go, commit, amountsHidden } = usePrivate()
  const [showRent, setShowRent] = useState(false)
  const [rent, setRent] = useState(unit ? inputAmount(unit.rentCents) : '')
  const [area, setArea] = useState(unit ? String(unit.area) : '')
  const [bedrooms, setBedrooms] = useState(unit ? String(unit.bedrooms) : '')
  const [bathrooms, setBathrooms] = useState(unit ? String(unit.bathrooms) : '')
  const [bathroomKind, setBathroomKind] = useState<'' | 'privado' | 'compartido'>(
    unit?.bathroomKind ?? '',
  )
  const [furnished, setFurnished] = useState(unit?.furnished ?? false)
  const photo = useObjectUrl(unit?.photos[0])
  useEffect(() => {
    if (!unit || !property) go('A301', 'El espacio ya no está disponible.', true)
  }, [unit?.id, property?.id])
  if (!unit || !property) return null
  const compact = ['Habitación', 'Minidepartamento'].includes(unit.type)
  const areaField = (
    <FormField label="Superficie" required>
      {(props) => (
        <Input
          {...props}
          type="number"
          name="area"
          icon="maximize"
          min="0.01"
          step="0.01"
          value={area}
          onChange={(event) => setArea(event.target.value)}
        />
      )}
    </FormField>
  )
  const rentField =
    amountsHidden && !showRent ? (
      <Button variant="soft" onClick={() => setShowRent(true)}>
        Mostrar monto para editar
      </Button>
    ) : (
      <FormField label="Alquiler mensual" required>
        {(props) => (
          <Input
            {...props}
            type="number"
            name="rent"
            icon="payments"
            min="0"
            step="0.01"
            value={rent}
            onChange={(event) => setRent(event.target.value)}
          />
        )}
      </FormField>
    )
  return (
    <form
      className="p-flow p2-property-step"
      onSubmit={(event) => {
        event.preventDefault()
        commit(() => {
          save(unit.id, {
            rentCents: parseCents(rent),
            area: Number(area),
            bedrooms: Number(bedrooms),
            bathrooms: Number(bathrooms),
            bathroomKind: bathroomKind || undefined,
            furnished,
          })
          go(unitDetailView(unit), 'Datos actualizados.')
        })
      }}
    >
      {compact && photo ? (
        <ListRow
          leadingMedia={
            <div className="p3-space-photo">
              <Image src={photo} alt={`Foto de ${unit.type} ${unit.number}`} />
            </div>
          }
          title={`${unit.type} ${unit.number}`}
          detail={property.name}
          end={
            <Badge tone={unit.available && !unit.blocked ? 'success' : 'neutral'}>
              {unit.blocked ? 'Mantenimiento' : unit.available ? 'Disponible' : 'No disponible'}
            </Badge>
          }
        />
      ) : (
        <Notice icon="doorOpen">
          <strong>
            {unit.type} {unit.number} · {property.name}
          </strong>
          <br />
          {property.district} · {unit.floor}
        </Notice>
      )}
      {compact ? areaField : rentField}
      {compact ? rentField : areaField}
      {!compact && (
        <div className="p2-unit-secondary">
          <FormField label="Dormitorios" required>
            {(props) => (
              <Input
                {...props}
                type="number"
                name="bedrooms"
                icon="bed"
                min="0"
                step="1"
                value={bedrooms}
                onChange={(event) => setBedrooms(event.target.value)}
              />
            )}
          </FormField>
          <FormField label="Baños" required>
            {(props) => (
              <Input
                {...props}
                type="number"
                name="bathrooms"
                icon="bath"
                min="0"
                step="1"
                value={bathrooms}
                onChange={(event) => setBathrooms(event.target.value)}
              />
            )}
          </FormField>
        </div>
      )}
      {compact && (
        <FormField label="Tipo de baño">
          {(props) => (
            <select
              {...props}
              className="p2-select"
              value={bathroomKind}
              onChange={(event) => setBathroomKind(event.target.value as typeof bathroomKind)}
            >
              <option value="">Sin especificar</option>
              <option value="privado">Privado</option>
              <option value="compartido">Compartido</option>
            </select>
          )}
        </FormField>
      )}
      <Switch label="Amoblado" checked={furnished} onChange={setFurnished} />
      <Actions
        primary="Guardar cambios"
        secondary="Cancelar"
        cancel={() => go(unitDetailView(unit))}
      />
    </form>
  )
}
