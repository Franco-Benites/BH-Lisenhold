import { useState } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { FlowContext, type Flow, type View } from '../src/entities/session/flow'
import { demoLeases } from '../src/entities/lease/demo'
import { demoResidents } from '../src/entities/resident/demo'
import { ReassignUnit } from '../src/features/lease/reassign-unit/ReassignUnit'

function Example({ initialView = 'A523' }: { initialView?: View }) {
  const [view, setView] = useState<View>(initialView)
  const flow = {
    api: { read: () => ({}) },
    view,
    main: view === 'A524' ? 'A523' : view,
    go: setView,
    back: () => {},
    busy: false,
    amountsHidden: false,
  } as unknown as Flow
  return (
    <FlowContext.Provider value={flow}>
      <div className="p-app p-card p-detail">
        <ReassignUnit lease={demoLeases[0]} residents={demoResidents} />
      </div>
    </FlowContext.Provider>
  )
}
const meta = { title: 'Funciones/Reasignación de demostración', component: Example } satisfies Meta<
  typeof Example
>
export default meta
type Story = StoryObj<typeof meta>
export const Recorrido: Story = {}
export const Revision: Story = { args: { initialView: 'A524' } }
export const Resultado: Story = { args: { initialView: 'A525' } }
