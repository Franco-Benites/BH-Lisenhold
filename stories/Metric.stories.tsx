import type { Meta, StoryObj } from '@storybook/react-vite'

import { Metric } from '../src/shared/ui/Controls'
const meta = {
  title: 'Componentes/U32 Metric',
  component: Metric,
  tags: ['autodocs'],
  parameters: { docs: { description: { component: 'Resumen con icono y descripción opcional.' } } },
  args: { icon: 'payments', title: 'Cobros en soles', detail: 'Disponibles para tus inquilinos' },
} satisfies Meta<typeof Metric>
export default meta
type Story = StoryObj<typeof meta>
export const Base: Story = {}
export const Seguridad: Story = {
  args: { icon: 'shieldCheck', title: 'Protección de tu cuenta', detail: 'Último acceso hoy' },
}
