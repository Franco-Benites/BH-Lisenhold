import type { Meta, StoryObj } from '@storybook/react-vite'

import { Input } from '../src/shared/ui'
const meta = {
  title: 'Componentes/U16 Input',
  component: Input,
  tags: ['autodocs'],
  parameters: {
    docs: {
      description: {
        component: 'Acompaña el control con una etiqueta visible mediante FormField.',
      },
    },
  },
  args: { icon: 'property', placeholder: 'Casa Prado', 'aria-label': 'Nombre del inmueble' },
} satisfies Meta<typeof Input>
export default meta
type Story = StoryObj<typeof meta>
export const Base: Story = {}
export const Numerico: Story = {
  args: { inputMode: 'decimal', icon: 'payments', placeholder: 'S/ 0.00', 'aria-label': 'Monto' },
}
export const Lectura: Story = { args: { readOnly: true, value: 'Casa Grau' } }
export const Deshabilitado: Story = { args: { disabled: true } }
