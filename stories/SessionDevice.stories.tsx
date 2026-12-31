import type { Meta, StoryObj } from '@storybook/react-vite'
import { fn } from 'storybook/test'

import { SessionDevice } from '../src/entities/session/Summaries'
const meta = {
  title: 'Entidades/B10 SessionDevice',
  component: SessionDevice,
  tags: ['autodocs'],
  parameters: {
    docs: {
      description: { component: 'La sesión actual se identifica por el contrato de sesión.' },
    },
  },
  args: {
    device: {
      current: true,
      name: 'Windows · Chrome',
      desktop: true,
      id: 'here',
      detail: 'Lima, Perú · Ahora',
    },
  },
} satisfies Meta<typeof SessionDevice>
export default meta
type Story = StoryObj<typeof meta>
export const Base: Story = {}
export const Otro: Story = {
  args: {
    device: {
      current: false,
      name: 'iPhone · Safari',
      desktop: false,
      id: 'other',
      detail: 'Hoy, 8:20',
    },
    onOpen: fn(),
  },
}
