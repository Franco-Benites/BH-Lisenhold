import { useState } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { FlowContext, type Flow, type View } from '../src/entities/session/flow'
import type { DemoUnit } from '../src/entities/unit/demo'
import type { DemoProperty } from '../src/entities/property/demo'
import { BrowseUnits } from '../src/features/unit/browse-units/BrowseUnits'

const property: DemoProperty = {
  id: 'example',
  name: 'Inmueble de ejemplo',
  type: 'Casa',
  district: 'Lima',
  address: 'Dirección de ejemplo',
  archived: false,
}
const unit: DemoUnit = {
  id: 'example-unit',
  propertyId: property.id,
  number: '101',
  type: 'Departamento',
  floor: 'Primer piso',
  area: 38,
  bedrooms: 1,
  bathrooms: 1,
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
function UnitDirectory({ initial }: { initial: View }) {
  const [view, setView] = useState(initial)
  const [type, setType] = useState('')
  const flow = {
    main: view === 'A416' ? 'A402' : view,
    view,
    go: setView,
    back: () => {},
    api: { read: () => ({}) },
    amountsHidden: false,
    unitListOrigin: 'A401',
  } as unknown as Flow
  return (
    <FlowContext.Provider value={flow}>
      <div className="p-app p-card p-detail">
        <BrowseUnits
          properties={[property]}
          units={[unit]}
          type={type}
          setType={setType}
          openUnit={() => {}}
          openOccupied={() => {}}
        />
      </div>
    </FlowContext.Provider>
  )
}
const meta = {
  title: 'Funciones/Disponibilidad de espacios',
  component: UnitDirectory,
} satisfies Meta<typeof UnitDirectory>
export default meta
type Story = StoryObj<typeof meta>
export const Mapa: Story = { args: { initial: 'A401' } }
export const Libres: Story = { args: { initial: 'A402' } }
export const Filtro: Story = { args: { initial: 'A416' } }
export const Ocupados: Story = { args: { initial: 'A419' } }
