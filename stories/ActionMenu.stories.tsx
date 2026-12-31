import type { Meta, StoryObj } from '@storybook/react-vite'
import { fn } from 'storybook/test'

import { ActionMenu } from '../src/shared/ui/Controls'
const meta = {
  title: 'Componentes/U25 ActionMenu',
  component: ActionMenu,
  tags: ['autodocs'],
  parameters: {
    docs: { description: { component: 'Menú de acciones que usa flechas y Escape.' } },
  },
  args: {
    label: 'Más opciones',
    items: [
      { title: 'Perfil', icon: 'profile', run: fn() },
      { title: 'Cerrar sesión', icon: 'logOut', run: fn() },
    ],
  },
} satisfies Meta<typeof ActionMenu>
export default meta
type Story = StoryObj<typeof meta>
export const Base: Story = {}
