import type { Meta, StoryObj } from '@storybook/react-vite'

import { Timeline } from '../src/shared/ui/Controls'
const meta = {
  title: 'Componentes/U34 Timeline',
  component: Timeline,
  tags: ['autodocs'],
  parameters: { docs: { description: { component: 'Orden de lectura de un procedimiento.' } } },
  args: {
    steps: [
      ['Abre el menú', 'En iPhone, toca Compartir.'],
      ['Elige Agregar a inicio', 'Confirma el nombre.'],
    ],
  },
} satisfies Meta<typeof Timeline>
export default meta
type Story = StoryObj<typeof meta>
export const Base: Story = {}
