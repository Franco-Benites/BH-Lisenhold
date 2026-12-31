import { useState } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { FlowContext, type Flow, type View } from '../src/entities/session/flow'
import { ReportDemo, useReportDemo } from '../src/features/report/ReportDemo'

function ReportScene({ initial }: { initial: View }) {
  const [view, setView] = useState(initial)
  const model = useReportDemo()
  const flow = {
    view,
    main: view,
    go: setView,
    back: () => setView('A1201'),
    api: { read: () => ({ session: {}, data: {} }) },
  } as unknown as Flow
  return (
    <FlowContext.Provider value={flow}>
      <div className="p-app p-card p-detail">
        <ReportDemo model={model} />
      </div>
    </FlowContext.Provider>
  )
}

const meta = {
  title: 'Funcionalidades/P9 Reportes de ejemplo',
  component: ReportScene,
} satisfies Meta<typeof ReportScene>
export default meta
type Story = StoryObj<typeof meta>
export const Balance: Story = { args: { initial: 'A1201' } }
export const Ingresos: Story = { args: { initial: 'A1202' } }
export const Gastos: Story = { args: { initial: 'A1203' } }
export const Registro: Story = { args: { initial: 'A1204' } }
export const Detalle: Story = { args: { initial: 'A1205' } }
export const Ocupacion: Story = { args: { initial: 'A1206' } }
export const Exportar: Story = { args: { initial: 'A1207' } }
export const Preparado: Story = { args: { initial: 'A1208' } }
export const Filtros: Story = { args: { initial: 'A1209' } }
export const Eliminar: Story = { args: { initial: 'A1210' } }
export const Movimientos: Story = { args: { initial: 'A1211' } }
export const VistaPrevia: Story = { args: { initial: 'A1212' } }
