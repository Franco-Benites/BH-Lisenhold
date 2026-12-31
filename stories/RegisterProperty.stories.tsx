import { useState } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { FlowContext, type Flow, type View } from '../src/entities/session/flow'
import { RegisterProperty } from '../src/features/property/register-property/RegisterProperty'
function PropertyRegistration() {
  const [view, setView] = useState<View>('A305')
  const flow = {
    view,
    main: view,
    go: setView,
    back: () => {},
    commit: (action: () => void) => action(),
    api: { read: () => ({}) },
  } as unknown as Flow
  return (
    <FlowContext.Provider value={flow}>
      <div className="p-app p-card p-detail">
        <RegisterProperty
          save={(id, draft) => ({ ...draft, id, archived: false })}
          addUnit={() => {}}
        />
      </div>
    </FlowContext.Provider>
  )
}
const meta = {
  title: 'Funciones/Registro de inmueble',
  component: PropertyRegistration,
} satisfies Meta<typeof PropertyRegistration>
export default meta
type Story = StoryObj<typeof meta>
export const Datos: Story = {}
