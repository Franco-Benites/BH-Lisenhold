import { useState } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { FlowContext, type Flow, type View } from '../src/entities/session/flow'
import { demoResidents } from '../src/entities/resident/demo'
import { RegisterLease } from '../src/features/lease/register-lease/RegisterLease'

function Example({ initial = 'A503' }: { initial?: View }) {
  const [view, setView] = useState<View>(initial)
  const flow = {
    api: { read: () => ({}) },
    view,
    main: view === 'A507' ? 'A506' : view === 'A509' ? 'A505' : view,
    go: setView,
    back: () => {},
    busy: false,
  } as unknown as Flow
  return (
    <FlowContext.Provider value={flow}>
      <div className="p-app p-card p-detail">
        <RegisterLease properties={[]} units={[]} residents={demoResidents} />
      </div>
    </FlowContext.Provider>
  )
}

const meta = {
  title: 'Funciones/Nuevo alquiler de demostración',
  component: Example,
} satisfies Meta<typeof Example>
export default meta
type Story = StoryObj<typeof meta>
export const Recorrido: Story = {}
export const FechasCruzadas: Story = { args: { initial: 'A509' } }
