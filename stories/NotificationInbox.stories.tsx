import { useState } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { FlowContext, type Flow, type View } from '../src/entities/session/flow'
import { NotificationInbox } from '../src/features/notification/notification-inbox/NotificationInbox'

function Notifications({ initial }: { initial: View }) {
  const [view, setView] = useState(initial)
  const [read, setRead] = useState(initial === 'A207')
  const flow = {
    view,
    go: setView,
    back: () => {},
    future: () => {},
    api: { read: () => ({}) },
    commit: (action: () => void) => action(),
  } as unknown as Flow
  return (
    <FlowContext.Provider value={flow}>
      <div className="p-app p-card p-detail">
        <NotificationInbox read={read} setRead={setRead} onOpenProof={() => setView('A707')} />
      </div>
    </FlowContext.Provider>
  )
}

const meta = {
  title: 'Funciones/Notificaciones de demostración',
  component: Notifications,
} satisfies Meta<typeof Notifications>
export default meta
type Story = StoryObj<typeof meta>
export const Pendientes: Story = { args: { initial: 'A206' } }
export const AlDia: Story = { args: { initial: 'A207' } }
