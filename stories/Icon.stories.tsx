import type { Meta, StoryObj } from '@storybook/react-vite'

import { registry } from '../src/shared/icons/registry'

import { Icon } from '../src/shared/ui'
const meta = {
  title: 'Componentes/U01 Icon',
  component: Icon,
  tags: ['autodocs'],
  parameters: {
    docs: {
      description: {
        component:
          'Resuelve el nombre semántico en el registro único. Omite label para iconos decorativos.',
      },
    },
  },
  args: { name: 'property', size: 24, label: 'Inmueble' },
  argTypes: { name: { control: 'select', options: Object.keys(registry) } },
} satisfies Meta<typeof Icon>
export default meta
type Story = StoryObj<typeof meta>
export const Base: Story = {}
export const Agua: Story = { args: { name: 'water', tone: 'link' } }
export const Favorito: Story = { args: { name: 'favorite', tone: 'danger', filled: true } }
