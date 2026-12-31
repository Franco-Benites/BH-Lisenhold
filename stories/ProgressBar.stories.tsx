import type { Meta, StoryObj } from '@storybook/react-vite'
import { ProgressBar } from '../src/shared/ui'

const meta = { title: 'Componentes/Barra de progreso', component: ProgressBar } satisfies Meta<
  typeof ProgressBar
>
export default meta
type Story = StoryObj<typeof meta>
export const Ejemplo: Story = { args: { value: 84, label: 'Cobrado de ejemplo' } }
export const Vacio: Story = { args: { value: 0, label: 'Sin progreso' } }
