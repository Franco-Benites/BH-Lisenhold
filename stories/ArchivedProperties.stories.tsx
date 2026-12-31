import type { Meta, StoryObj } from '@storybook/react-vite'
import { FlowContext, type Flow } from '../src/entities/session/flow'
import type { DemoProperty } from '../src/entities/property/demo'
import { ArchivedProperties } from '../src/features/property/archive-property/ArchiveProperty'
const property: DemoProperty = {
  id: 'example',
  name: 'Inmueble de ejemplo',
  type: 'Casa',
  district: 'Lima',
  address: 'Dirección de ejemplo',
  archived: true,
}
function ArchivedExample({ restored }: { restored: boolean }) {
  const flow = {
    view: restored ? 'A314' : 'A313',
    go: () => {},
    commit: () => {},
    api: { read: () => ({}) },
  } as unknown as Flow
  return (
    <FlowContext.Provider value={flow}>
      <div className="p-app p-card p-detail">
        <ArchivedProperties
          properties={restored ? [] : [property]}
          restored={restored ? { ...property, archived: false } : undefined}
          restore={() => {}}
        />
      </div>
    </FlowContext.Provider>
  )
}
const meta = { title: 'Funciones/Inmuebles archivados', component: ArchivedExample } satisfies Meta<
  typeof ArchivedExample
>
export default meta
type Story = StoryObj<typeof meta>
export const Archivado: Story = { args: { restored: false } }
export const Restaurado: Story = { args: { restored: true } }
