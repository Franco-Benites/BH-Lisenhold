import type { Meta, StoryObj } from '@storybook/react-vite'

import { KeyValue } from '../src/shared/ui/Controls'
const meta = {
  title: 'Componentes/U10 KeyValue',
  component: KeyValue,
  tags: ['autodocs'],
  parameters: {
    docs: { description: { component: 'Etiqueta y valor en una lista descriptiva.' } },
  },
  args: { label: 'Destino', value: 'd••••@ejemplo.com' },
} satisfies Meta<typeof KeyValue>
export default meta
type Story = StoryObj<typeof meta>
export const Base: Story = {}
export const TextoLargo: Story = { args: { value: 'micorreo.de.ejemplo@ejemplo.com' } }
