import { useState } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { FlowContext, type Flow, type View } from '../src/entities/session/flow'
import { DashboardSummary } from '../src/features/portfolio/dashboard-summary/DashboardSummary'
import { Portfolio } from '../src/areas/admin/components/Portfolio'
import { currentPeriod } from '../src/features/portfolio/select-period/SelectPeriod'

function DashboardExample({ initial }: { initial: View }) {
  const [main, setMain] = useState(initial)
  const [hidden, setHidden] = useState(initial === 'A212')
  const flow = {
    main,
    view: main,
    go: setMain,
    back: () => {},
    future: () => {},
    api: { read: () => ({ data: { profile: { name: 'Diego Rojas', photo: '' } } }) },
  } as unknown as Flow
  return (
    <FlowContext.Provider value={flow}>
      <div className="p-app p-card p-detail">
        {initial === 'A211' ? (
          <Portfolio
            properties={[]}
            units={[]}
            period={currentPeriod()}
            hidden={hidden}
            setHidden={setHidden}
            openPeriod={() => {}}
            openProperty={() => {}}
          />
        ) : (
          <DashboardSummary
            properties={[]}
            units={[]}
            period={currentPeriod()}
            hidden={hidden}
            setHidden={setHidden}
            openPeriod={() => {}}
            openProperty={() => {}}
          />
        )}
      </div>
    </FlowContext.Provider>
  )
}
const meta = { title: 'Funciones/Resumen de cartera', component: DashboardExample } satisfies Meta<
  typeof DashboardExample
>
export default meta
type Story = StoryObj<typeof meta>
export const Resumen: Story = { args: { initial: 'A201' } }
export const Cobros: Story = { args: { initial: 'A209' } }
export const Ocupacion: Story = { args: { initial: 'A210' } }
export const Privacidad: Story = { args: { initial: 'A212' } }
export const Bienvenida: Story = { args: { initial: 'A211' } }
