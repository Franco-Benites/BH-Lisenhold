import type { Meta, StoryObj } from '@storybook/react-vite'
import { useState } from 'react'
import { Listing, RegisterSample, TaskSample, defaults } from '../src/app/studio/Examples'
const meta = {
  title: 'Ejemplos/Composiciones',
  parameters: {
    docs: {
      description: {
        component:
          'Casos de prueba sin operaciones reales. Los identificadores remiten a los PNG en docs/referencias.',
      },
    },
  },
} satisfies Meta
export default meta
type Story = StoryObj<typeof meta>
export const Ficha: Story = {
  name: 'V401 · Ficha de inmueble',
  render: function Demo() {
    const [photo, set] = useState(0)
    return <Listing options={{ ...defaults, photo }} changePhoto={set} />
  },
}
export const Registro: Story = {
  name: 'A305 · Datos del inmueble',
  render: () => <RegisterSample />,
}
export const Comprobante: Story = {
  name: 'I404 · Revisión del importe',
  render: () => <TaskSample />,
}
export const Reparto: Story = {
  name: 'A803 · Agua en partes iguales',
  render: () => <TaskSample water />,
}
