import type { Meta, StoryObj } from '@storybook/react-vite'

import { Alert } from '../src/shared/ui'
const meta = {
  title: 'Componentes/U12 Alert',
  component: Alert,
  tags: ['autodocs'],
  parameters: {
    docs: {
      description: {
        component:
          'Texto de ayuda o error. Usa urgent para los avisos que requieren atención inmediata.',
      },
    },
  },
  args: { tone: 'info', children: 'Tu pago está en revisión.' },
} satisfies Meta<typeof Alert>
export default meta
type Story = StoryObj<typeof meta>
export const Base: Story = {}
export const Aviso: Story = { args: { tone: 'warning', children: 'Falta una lectura.' } }
export const Error: Story = {
  args: { tone: 'danger', urgent: true, children: 'No se pudo enviar el archivo.' },
}
export const Exito: Story = { args: { tone: 'success', children: 'Pago registrado.' } }
