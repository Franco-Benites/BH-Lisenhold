import { useState } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { FlowContext, sheets, type Flow, type View } from '../src/entities/session/flow'
import { InspectAccess } from '../src/features/access/inspect-access/InspectAccess'

function AccessDemo({ initial }: { initial: View }) {
  const [view, setView] = useState(initial)
  const flow = {
    view,
    main: sheets[view] ?? view,
    go: setView,
    api: { read: () => ({}) },
  } as unknown as Flow
  return (
    <FlowContext.Provider value={flow}>
      <div className="p-app p-card p-detail">
        <InspectAccess />
      </div>
    </FlowContext.Provider>
  )
}

const meta = { title: 'Funciones/Accesos de demostración', component: AccessDemo } satisfies Meta<
  typeof AccessDemo
>
export default meta
type Story = StoryObj<typeof meta>
export const Activos: Story = { args: { initial: 'A606' } }
export const Pendientes: Story = { args: { initial: 'A613' } }
export const Inactivos: Story = { args: { initial: 'A616' } }
export const Cuenta: Story = { args: { initial: 'A607' } }
export const Renovar: Story = { args: { initial: 'A608' } }
export const Clave: Story = { args: { initial: 'A610' } }
export const Suspender: Story = { args: { initial: 'A611' } }
export const Actividad: Story = { args: { initial: 'A614' } }
export const InvitacionResultado: Story = { args: { initial: 'A609' } }
export const CuentaSuspendida: Story = { args: { initial: 'A612' } }
export const SesionesResultado: Story = { args: { initial: 'A615' } }
export const CuentaNueva: Story = { args: { initial: 'A618' } }
