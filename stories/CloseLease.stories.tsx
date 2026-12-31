import { useState } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { FlowContext, type Flow, type View } from '../src/entities/session/flow'
import { demoLeases } from '../src/entities/lease/demo'
import { CloseLease } from '../src/features/lease/close-lease/CloseLease'

function Example({ initialView = 'A515' }: { initialView?: View }) {
  const [view, setView] = useState<View>(initialView)
  const flow = {
    api: { read: () => ({}) },
    view,
    main: view === 'A517' ? 'A516' : view,
    go: setView,
    back: () => {},
    future: () => {},
    busy: false,
    amountsHidden: false,
  } as unknown as Flow
  return (
    <FlowContext.Provider value={flow}>
      <div className="p-app p-card p-detail">
        <CloseLease lease={demoLeases[0]} />
      </div>
    </FlowContext.Provider>
  )
}
const meta = { title: 'Funciones/Cierre de demostración', component: Example } satisfies Meta<
  typeof Example
>
export default meta
type Story = StoryObj<typeof meta>
export const Recorrido: Story = {}
export const Revision: Story = { args: { initialView: 'A517' } }
export const Resultado: Story = { args: { initialView: 'A518' } }
