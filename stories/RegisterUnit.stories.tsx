import { useState } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { FlowContext, sheets, type Flow, type View } from '../src/entities/session/flow'
import type { DemoProperty } from '../src/entities/property/demo'
import { DemoUnitRepository } from '../src/entities/unit/demo'
import { RegisterUnit } from '../src/features/unit/register-unit/RegisterUnit'
const property: DemoProperty = {
  id: 'example',
  name: 'Inmueble de ejemplo',
  type: 'Casa',
  district: 'Lima',
  address: 'Dirección de ejemplo',
  archived: false,
}
function UnitRegistration({ initialView = 'A405' }: { initialView?: View }) {
  const [view, setView] = useState<View>(initialView)
  const [units] = useState(() => new DemoUnitRepository())
  const flow = {
    view,
    main: sheets[view] ?? view,
    go: setView,
    back: () => {},
    future: () => {},
    commit: (action: () => void) => action(),
    api: { read: () => ({}) },
  } as unknown as Flow
  return (
    <FlowContext.Provider value={flow}>
      <div className="p-app p-card p-detail">
        <RegisterUnit
          properties={[property]}
          units={units}
          initialPropertyId={property.id}
          openExisting={() => {}}
          preparePublication={() => {}}
        />
      </div>
    </FlowContext.Provider>
  )
}
const meta = { title: 'Funciones/Registro de espacio', component: UnitRegistration } satisfies Meta<
  typeof UnitRegistration
>
export default meta
type Story = StoryObj<typeof meta>
export const Ubicacion: Story = {}
export const Tipo: Story = { args: { initialView: 'A406' } }
export const Caracteristicas: Story = { args: { initialView: 'A408' } }
export const PrecioYFotos: Story = { args: { initialView: 'A409' } }
