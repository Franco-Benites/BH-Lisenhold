import type { Meta, StoryObj } from '@storybook/react-vite'
import { fn } from 'storybook/test'
import { registry } from '../src/shared/icons/registry'

import { Button } from '../src/shared/ui'
const meta = {
  title: 'Componentes/U03 Button',
  component: Button,
  tags: ['autodocs'],
  parameters: {
    docs: {
      description: {
        component: 'Usa un verbo en la etiqueta. El estado ocupado evita un segundo envío.',
      },
    },
  },
  args: {
    children: 'Registrar inmueble',
    icon: 'property',
    variant: 'primary',
    size: 'lg',
    onClick: fn(),
  },
  argTypes: { icon: { control: 'select', options: Object.keys(registry) } },
} satisfies Meta<typeof Button>
export default meta
type Story = StoryObj<typeof meta>
export const Base: Story = {}
export const Suave: Story = { args: { variant: 'soft' } }
export const Neutro: Story = { args: { variant: 'neutral' } }
export const Enlace: Story = { args: { variant: 'link' } }
export const Destructivo: Story = {
  args: { variant: 'destructive', children: 'Archivar', icon: 'archive' },
}
export const Ocupado: Story = { args: { busy: true, children: 'Registrando' } }
export const Deshabilitado: Story = { args: { disabled: true } }
export const AnchoCompleto: Story = { args: { full: true } }
