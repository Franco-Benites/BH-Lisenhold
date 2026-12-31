import type { Meta, StoryObj } from '@storybook/react-vite'
import { FlowContext, type Flow } from '../src/entities/session/flow'
import type { DemoUnit } from '../src/entities/unit/demo'
import { BlockUnit } from '../src/features/unit/block-unit/BlockUnit'

const unit: DemoUnit = {
  id: 'unit',
  propertyId: 'property',
  type: 'Departamento',
  number: '101',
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
function Example() {
  const flow = {
    view: 'A414',
    api: { read: () => ({}) },
    commit: () => {},
    busy: false,
  } as unknown as Flow
  return (
    <FlowContext.Provider value={flow}>
      <div className="p-app p-card p-detail">
        <p>Espacio de ejemplo</p>
        <BlockUnit unit={unit} block={() => {}} />
      </div>
    </FlowContext.Provider>
  )
}
const meta = { title: 'Funciones/Bloquear espacio', component: Example } satisfies Meta<
  typeof Example
>
export default meta
type Story = StoryObj<typeof meta>
export const Confirmacion: Story = {}
