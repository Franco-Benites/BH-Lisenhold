import type { Meta, StoryObj } from '@storybook/react-vite'
import { FlowContext, type Flow } from '../src/entities/session/flow'
import type { DemoProperty, PropertyDraft } from '../src/entities/property/demo'
import { EditProperty } from '../src/features/property/edit-property/EditProperty'
import { ChangeCover } from '../src/features/property/edit-property/ChangeCover'
const property: DemoProperty = {
  id: 'example',
  name: 'Inmueble de ejemplo',
  type: 'Casa',
  district: 'Lima',
  address: 'Dirección de ejemplo',
  archived: false,
}
function PropertyEditing({ cover }: { cover: boolean }) {
  const flow = {
    view: cover ? 'A310' : 'A309',
    go: () => {},
    back: () => {},
    commit: () => {},
    api: { read: () => ({}) },
  } as unknown as Flow
  const save = (id: string, draft: PropertyDraft): DemoProperty => ({
    ...draft,
    id,
    archived: false,
  })
  return (
    <FlowContext.Provider value={flow}>
      <div className="p-app p-card p-detail">
        {cover ? (
          <>
            <p>Inmueble de ejemplo</p>
            <ChangeCover property={property} save={save} />
          </>
        ) : (
          <EditProperty property={property} save={save} />
        )}
      </div>
    </FlowContext.Provider>
  )
}
const meta = { title: 'Funciones/Editar inmueble', component: PropertyEditing } satisfies Meta<
  typeof PropertyEditing
>
export default meta
type Story = StoryObj<typeof meta>
export const Datos: Story = { args: { cover: false } }
export const Portada: Story = { args: { cover: true } }
