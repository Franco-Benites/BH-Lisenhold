import type { Meta, StoryObj } from '@storybook/react-vite'
import { FlowContext, type Flow, type View } from '../src/entities/session/flow'
import type { DemoProperty } from '../src/entities/property/demo'
import type { DemoUnit } from '../src/entities/unit/demo'
import { EditUnit } from '../src/features/unit/edit-unit/EditUnit'

const property: DemoProperty = {
  id: 'property',
  name: 'Inmueble de ejemplo',
  type: 'Casa',
  district: 'Lima',
  address: 'Dirección de ejemplo',
  archived: false,
}
const unit: DemoUnit = {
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

function Example({ view, type }: { view: View; type: string }) {
  const flow = {
    api: { read: () => ({}) },
    view,
    main: view,
    go: () => {},
    commit: (action: () => void) => action(),
    amountsHidden: false,
  } as unknown as Flow
  return (
    <FlowContext.Provider value={flow}>
      <div className="p-app p-card p-detail p-flow">
        <EditUnit unit={{ ...unit, type }} property={property} save={() => {}} />
      </div>
    </FlowContext.Provider>
  )
}

const meta = { title: 'Funciones/Edición de espacio', component: Example } satisfies Meta<
  typeof Example
>
export default meta
type Story = StoryObj<typeof meta>
export const Departamento: Story = { args: { view: 'A411', type: 'Departamento' } }
export const Habitacion: Story = { args: { view: 'A421', type: 'Habitación' } }
export const Minidepartamento: Story = { args: { view: 'A422', type: 'Minidepartamento' } }
