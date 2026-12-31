import type { Meta, StoryObj } from '@storybook/react-vite'
import { fn } from 'storybook/test'

import { PageHeader } from '../src/shared/ui'
const meta = {
  title: 'Componentes/U45 PageHeader',
  component: PageHeader,
  tags: ['autodocs'],
  parameters: {
    docs: {
      description: {
        component: 'Composición del título, botón de retorno y acciones de contexto.',
      },
    },
  },
  args: { title: 'Inmuebles', level: 1 },
} satisfies Meta<typeof PageHeader>
export default meta
type Story = StoryObj<typeof meta>
export const Base: Story = {}
export const Portada: Story = { args: { variant: 'cover' } }
export const ConRetorno: Story = { args: { variant: 'inner', onBack: fn(), title: 'Casa Grau' } }
export const Superior: Story = { args: { variant: 'top' } }
