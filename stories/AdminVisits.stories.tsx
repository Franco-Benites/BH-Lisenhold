import { useState } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { FlowContext, type Flow, type View } from '../src/entities/session/flow'
import { AdminVisits } from '../src/features/visit/admin-visits/AdminVisits'
import { ContactVisitor } from '../src/features/visit/contact-visitor/ContactVisitor'
import { ManageSlots } from '../src/features/visit/manage-slots/ManageSlots'
import { Button } from '../src/shared/ui'

function Scene({ initial }: { initial: View }) {
  const [view, setView] = useState(initial)
  const flow = { view, main: view, go: setView, api: { read: () => ({}) } } as unknown as Flow
  return (
    <FlowContext.Provider value={flow}>
      <div className="p-app p-card p-detail">
        {view === 'A1105' ? <ManageSlots onFinish={() => setView('A1101')} /> : <AdminVisits />}
      </div>
    </FlowContext.Provider>
  )
}
const meta = { title: 'Administrador/Visitas de ejemplo', component: Scene } satisfies Meta<
  typeof Scene
>
export default meta
type Story = StoryObj<typeof meta>
export const Agenda: Story = { args: { initial: 'A1101' } }
export const Solicitudes: Story = { args: { initial: 'A1112' } }
export const Solicitud: Story = { args: { initial: 'A1102' } }
export const Confirmada: Story = { args: { initial: 'A1103' } }
export const Propuesta: Story = { args: { initial: 'A1110' } }
export const Horarios: Story = { args: { initial: 'A1105' } }
export const Registro: Story = { args: { initial: 'A1106' } }
export const Resultado: Story = { args: { initial: 'A1108' } }
export const Historial: Story = { args: { initial: 'A1109' } }
export const Cancelada: Story = { args: { initial: 'A1111' } }
function ContactScene() {
  const [open, setOpen] = useState(false)
  return (
    <>
      <Button onClick={() => setOpen(true)}>Abrir contacto de ejemplo</Button>
      <ContactVisitor open={open} onDismiss={() => setOpen(false)} />
    </>
  )
}
export const Contacto: Story = {
  args: { initial: 'A1103' },
  render: () => <ContactScene />,
}
