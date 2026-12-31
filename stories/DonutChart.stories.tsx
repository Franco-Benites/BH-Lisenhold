import type { Meta, StoryObj } from '@storybook/react-vite'
import { DonutChart } from '../src/shared/ui'

const meta = { title: 'Componentes/Gráfico circular', component: DonutChart } satisfies Meta<
  typeof DonutChart
>
export default meta
type Story = StoryObj<typeof meta>
export const Ejemplo: Story = { args: { value: 80, label: 'Ocupación de ejemplo' } }
export const Vacio: Story = { args: { value: 0, label: 'Sin ocupación' } }
