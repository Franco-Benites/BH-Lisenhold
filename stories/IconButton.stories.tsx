import type { Meta, StoryObj } from '@storybook/react-vite'
import { fn } from 'storybook/test'

import { IconButton } from '../src/shared/ui'
const meta = {
  title: 'Componentes/U04 IconButton',
  component: IconButton,
  tags: ['autodocs'],
  parameters: {
    docs: {
      description: {
        component: 'El nombre accesible es obligatorio. Usa pressed para estados binarios.',
      },
    },
  },
  args: { icon: 'favorite', label: 'Guardar inmueble', variant: 'disc', onClick: fn() },
} satisfies Meta<typeof IconButton>
export default meta
type Story = StoryObj<typeof meta>
export const Base: Story = {}
export const Activo: Story = { args: { pressed: true } }
export const SobreFoto: Story = { args: { variant: 'photo' } }
export const Plano: Story = { args: { variant: 'plain' } }
