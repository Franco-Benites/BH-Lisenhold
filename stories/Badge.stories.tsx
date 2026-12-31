import type { Meta, StoryObj } from '@storybook/react-vite'

import { Badge } from '../src/shared/ui'
const meta = {
  title: 'Componentes/U06 Badge',
  component: Badge,
  tags: ['autodocs'],
  parameters: {
    docs: {
      description: { component: 'Combina texto e indicación visual para comunicar un estado.' },
    },
  },
  args: { children: 'Disponible', tone: 'success', icon: 'circleCheck' },
} satisfies Meta<typeof Badge>
export default meta
type Story = StoryObj<typeof meta>
export const Base: Story = {}
export const EnRevision: Story = { args: { tone: 'info', children: 'En revisión', icon: 'clock' } }
export const Pendiente: Story = { args: { tone: 'warning', children: 'Pendiente', icon: 'clock' } }
export const Observado: Story = {
  args: { tone: 'danger', children: 'Observado', icon: 'circleAlert' },
}
