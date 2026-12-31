import type { Meta, StoryObj } from '@storybook/react-vite'
import { useState } from 'react'
import { FlowContext, type Flow, type View } from '../src/entities/session/flow'
import type { DemoProperty } from '../src/entities/property/demo'
import { ArchiveProperty } from '../src/features/property/archive-property/ArchiveProperty'
import { Button } from '../src/shared/ui'

const property: DemoProperty = {
  id: 'example',
  name: 'Inmueble de ejemplo',
  type: 'Casa',
  district: 'Lima',
  address: 'Dirección de ejemplo',
  archived: false,
}
function ArchiveExample({ blocked }: { blocked: boolean }) {
  const initial = blocked ? 'A311' : 'A312'
  const [view, setView] = useState<View>(initial)
  const flow = {
    view,
    go: setView,
    commit: (action: () => void) => action(),
    api: { read: () => ({}) },
  } as unknown as Flow
  return (
    <FlowContext.Provider value={flow}>
      <div className="p-app p-card p-detail">
        <p>Inmueble de ejemplo</p>
        <Button onClick={() => setView(initial)}>Abrir archivo</Button>
        <ArchiveProperty property={property} blocked={blocked} archive={() => {}} />
      </div>
    </FlowContext.Provider>
  )
}
const meta = { title: 'Funciones/Archivar inmueble', component: ArchiveExample } satisfies Meta<
  typeof ArchiveExample
>
export default meta
type Story = StoryObj<typeof meta>
export const Bloqueado: Story = { args: { blocked: true } }
export const Disponible: Story = { args: { blocked: false } }
