import { useState } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { FlowContext, type Flow, type View } from '../src/entities/session/flow'
import { ManagementMenu } from '../src/features/portfolio/quick-actions/ManagementMenu'
import { QuickActions } from '../src/features/portfolio/quick-actions/QuickActions'
import { Button } from '../src/shared/ui'

function ManagementMenus({ initial }: { initial: 'A202' | 'A203' }) {
  const [view, setView] = useState<View>(initial)
  const flow = {
    view,
    go: setView,
    back: () => setView('A201'),
    future: () => {},
    api: { read: () => ({ data: { profile: { name: 'Persona de ejemplo', photo: '' } } }) },
  } as unknown as Flow
  return (
    <FlowContext.Provider value={flow}>
      <div className="p-app p-card p-detail">
        <Button onClick={() => setView(initial)}>Abrir menú</Button>
        <ManagementMenu />
        <QuickActions startUnit={() => setView('A405')} />
      </div>
    </FlowContext.Provider>
  )
}

const meta = { title: 'Funciones/Menús de gestión', component: ManagementMenus } satisfies Meta<
  typeof ManagementMenus
>
export default meta
type Story = StoryObj<typeof meta>
export const Gestion: Story = { args: { initial: 'A202' } }
export const AccionesRapidas: Story = { args: { initial: 'A203' } }
