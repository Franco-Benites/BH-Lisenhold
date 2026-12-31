'use client'

import { useState } from 'react'
import type { DemoProperty } from '../../../entities/property/demo'
import type { DemoUnit } from '../../../entities/unit/demo'
import { Button, FormField, Input, ListRow, Notice, Switch } from '../../../shared/ui'
import './occupied-edit.css'

export type OccupiedEditChanges = Pick<DemoUnit, 'area' | 'furnished'>

export type OccupiedEditProps = {
  property: Pick<DemoProperty, 'name' | 'district'>
  unit: Pick<DemoUnit, 'number' | 'type' | 'floor' | 'area' | 'furnished'>
  onSave: (changes: OccupiedEditChanges) => void
  onCancel: () => void
  onViewLease: () => void
}

/** The caller owns the operation and supplies the current authorized unit. */
export function OccupiedEdit({ property, unit, onSave, onCancel, onViewLease }: OccupiedEditProps) {
  const [area, setArea] = useState(String(unit.area))
  const [furnished, setFurnished] = useState(unit.furnished)

  return (
    <form
      className="occupied-edit"
      onSubmit={(event) => {
        event.preventDefault()
        onSave({ area: Number(area), furnished })
      }}
    >
      <div className="occupied-edit__context">
        <ListRow
          leading="building"
          title={`${property.name} · ${unit.type} ${unit.number}`}
          detail={`${property.district} · ${unit.floor}`}
        />
      </div>
      <FormField label="Identificador">
        {(binding) => <Input {...binding} icon="hash" name="number" value={unit.number} readOnly />}
      </FormField>
      <FormField label="Tipo">
        {(binding) => <Input {...binding} icon="building" name="type" value={unit.type} readOnly />}
      </FormField>
      <FormField label="Superficie (m²)" required>
        {(binding) => (
          <Input
            {...binding}
            icon="maximize"
            type="number"
            name="area"
            required
            min="0.01"
            step="0.01"
            value={area}
            onChange={(event) => setArea(event.target.value)}
          />
        )}
      </FormField>
      <Switch label="Amoblado" checked={furnished} onChange={setFurnished} />
      <Notice icon="info" tone="info">
        Para cambiar la renta vigente, edita las condiciones del alquiler.
      </Notice>
      <div className="occupied-edit__actions">
        <Button full type="submit" icon="check">
          Guardar cambios
        </Button>
        <Button full variant="link" onClick={onViewLease}>
          Ver alquiler
        </Button>
        <Button full variant="neutral" onClick={onCancel}>
          Cancelar
        </Button>
      </div>
    </form>
  )
}
