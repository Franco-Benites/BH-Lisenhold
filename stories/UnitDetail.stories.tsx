import { useState } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { FlowContext, type Flow, type View } from '../src/entities/session/flow'
import { UnitDetail } from '../src/features/unit/browse-units/UnitDetail'
import type { DemoUnit } from '../src/entities/unit/demo'
import type { DemoProperty } from '../src/entities/property/demo'

const property: DemoProperty = {
  id: 'property',
  name: 'Inmueble de ejemplo',
  type: 'Casa',
  district: 'Lima',
  address: 'Dirección de ejemplo',
  archived: false,
}
const base: DemoUnit = {
  id: 'unit',
  propertyId: property.id,
  number: '101',
  type: 'Departamento',
  floor: 'Primer piso',
  area: 38,
  bedrooms: 1,
  bathrooms: 1,
  bathroomKind: 'privado',
  furnished: false,
  electricity: false,
  sharedWater: false,
  rentCents: 125000,
  depositCents: 125000,
  available: true,
  photos: [],
  blocked: false,
  availableBeforeBlock: true,
}
function UnitExample({ view, type }: { view: View; type: string }) {
  const [hidden, setHidden] = useState(false)
  const flow = {
    view,
    go: () => {},
    back: () => {},
    future: () => {},
    api: { read: () => ({}) },
    amountsHidden: hidden,
    setAmountsHidden: setHidden,
  } as unknown as Flow
  return (
    <FlowContext.Provider value={flow}>
      <div className="p-app p-card p-detail">
        <UnitDetail
          unit={{
            ...base,
            type,
            blocked: view === 'A415',
            maintenance: view === 'A415' ? { until: '2099-07-15', reason: 'Pintura' } : undefined,
          }}
          property={property}
          unblock={() => {}}
          openPublication={() => {}}
        />
      </div>
    </FlowContext.Provider>
  )
}
const meta = { title: 'Funciones/Ficha de espacio', component: UnitExample } satisfies Meta<
  typeof UnitExample
>
export default meta
type Story = StoryObj<typeof meta>
export const Departamento: Story = { args: { view: 'A404', type: 'Departamento' } }
export const Habitacion: Story = { args: { view: 'A417', type: 'Habitación' } }
export const Minidepartamento: Story = { args: { view: 'A418', type: 'Minidepartamento' } }
export const EnMantenimiento: Story = { args: { view: 'A415', type: 'Departamento' } }
