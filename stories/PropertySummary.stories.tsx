import type { Meta, StoryObj } from '@storybook/react-vite'

import { PropertySummary } from '../src/entities/session/Summaries'
const meta = {
  title: 'Entidades/B01 PropertySummary',
  component: PropertySummary,
  tags: ['autodocs'],
  parameters: { docs: { description: { component: 'Portada con información contextual.' } } },
  args: { title: 'Los Olivos', detail: 'Surco · Dpto. 302' },
} satisfies Meta<typeof PropertySummary>
export default meta
type Story = StoryObj<typeof meta>
export const Base: Story = {}
export const Cuenta: Story = {
  args: { image: 'verde', title: 'Diego Rojas', detail: 'Administrador' },
}
