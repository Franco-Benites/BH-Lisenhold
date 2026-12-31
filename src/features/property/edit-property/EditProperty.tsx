import { useEffect, useState } from 'react'
import { Actions, usePrivate } from '../../../entities/session/flow'
import type { DemoProperty, PropertyDraft } from '../../../entities/property/demo'
import { FormField, Input, Switch } from '../../../shared/ui'

export function EditProperty({
  property,
  save,
}: {
  property?: DemoProperty
  save: (id: string, draft: PropertyDraft) => DemoProperty
}) {
  const { go, commit } = usePrivate()
  const [draft, setDraft] = useState<PropertyDraft | undefined>(property)
  useEffect(() => {
    if (!property) go('A301', 'El inmueble ya no está disponible.', true)
  }, [property?.id])
  if (!property || !draft) return null
  const change = (key: 'name' | 'type' | 'district' | 'address', value: string) =>
    setDraft({ ...draft, [key]: value })
  return (
    <form
      className="p-flow p2-property-step"
      onSubmit={(event) => {
        event.preventDefault()
        commit(() => {
          save(property.id, draft)
          go('A304', 'Datos actualizados.')
        })
      }}
    >
      <FormField label="Nombre" required>
        {(props) => (
          <Input
            {...props}
            icon="property"
            name="name"
            pattern={String.raw`.*\S.*`}
            value={draft.name}
            onChange={(e) => change('name', e.target.value)}
          />
        )}
      </FormField>
      <FormField label="Tipo" required>
        {(props) => (
          <select
            {...props}
            name="type"
            className="p2-select"
            value={draft.type}
            onChange={(e) => change('type', e.target.value)}
          >
            <option>Casa</option>
            <option>Edificio</option>
            <option>Otro</option>
          </select>
        )}
      </FormField>
      <FormField label="Distrito" required>
        {(props) => (
          <Input
            {...props}
            icon="location"
            name="district"
            pattern={String.raw`.*\S.*`}
            value={draft.district}
            onChange={(e) => change('district', e.target.value)}
          />
        )}
      </FormField>
      <FormField label="Dirección privada" required>
        {(props) => (
          <Input
            {...props}
            icon="location"
            name="address"
            autoComplete="street-address"
            pattern={String.raw`.*\S.*`}
            value={draft.address}
            onChange={(e) => change('address', e.target.value)}
          />
        )}
      </FormField>
      <Switch
        label="Mostrar dirección en anuncios"
        checked={draft.showAddress ?? false}
        onChange={(showAddress) => setDraft({ ...draft, showAddress })}
      />
      <Actions primary="Guardar cambios" secondary="Cancelar" cancel={() => go('A304')} />
    </form>
  )
}
