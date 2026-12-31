import type { Meta, StoryObj } from '@storybook/react-vite'

import { ResultState } from '../src/shared/ui'
const meta = {
  title: 'Componentes/U13 ResultState',
  component: ResultState,
  tags: ['autodocs'],
  parameters: {
    docs: {
      description: { component: 'Presenta el resultado junto con el siguiente paso disponible.' },
    },
  },
  args: {
    title: 'Sin inmuebles',
    body: 'Agrega tu primer inmueble para comenzar.',
    variant: 'empty',
  },
} satisfies Meta<typeof ResultState>
export default meta
type Story = StoryObj<typeof meta>
export const Base: Story = {}
export const Exito: Story = {
  args: { variant: 'success', title: 'Listo', body: 'El formulario se validó.' },
}
export const Error: Story = {
  args: { variant: 'error', title: 'No se pudo guardar', body: 'Conservamos tu borrador.' },
}
export const Espera: Story = {
  args: { variant: 'waiting', title: 'En revisión', body: 'Te avisaremos al confirmar.' },
}
