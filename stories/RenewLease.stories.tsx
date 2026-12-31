import { useState } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { FlowContext, type Flow, type View } from '../src/entities/session/flow'
import { demoLeases } from '../src/entities/lease/demo'
import { RenewLease } from '../src/features/lease/renew-lease/RenewLease'

function Example({ initial }: { initial: View }) {
  const [main, setMain] = useState(initial)
  const flow = {
    main,
    go: setMain,
    back: () => {},
    busy: false,
    api: { read: () => ({}) },
  } as unknown as Flow
  return (
    <FlowContext.Provider value={flow}>
      <div className="p-app p-card p-detail">
        <RenewLease lease={demoLeases[initial === 'A521' ? 1 : 0]} />
      </div>
    </FlowContext.Provider>
  )
}
const meta = { title: 'Funciones/Renovación de demostración', component: Example } satisfies Meta<
  typeof Example
>
export default meta
type Story = StoryObj<typeof meta>
export const Vigente: Story = { args: { initial: 'A513' } }
export const PorVencer: Story = { args: { initial: 'A521' } }
