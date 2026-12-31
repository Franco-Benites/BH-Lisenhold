import type { Meta, StoryObj } from '@storybook/react-vite'

import { Surface } from '../src/shared/ui'
const meta = {
  title: 'Componentes/U05 Surface',
  component: Surface,
  tags: ['autodocs'],
  parameters: {
    docs: {
      description: {
        component: 'Superficie que agrupa secciones, fichas o controles sobre fotografía.',
      },
    },
  },
  args: { children: 'Datos de la propiedad', elevation: 1, padding: 24 },
} satisfies Meta<typeof Surface>
export default meta
type Story = StoryObj<typeof meta>
export const Base: Story = {}
export const Interior: Story = { args: { tone: 'panel', elevation: 0, radius: 'md' } }
export const Vidrio: Story = { args: { tone: 'glass', elevation: 2 } }
