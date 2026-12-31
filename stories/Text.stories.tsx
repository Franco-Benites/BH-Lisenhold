import type { Meta, StoryObj } from '@storybook/react-vite'

import { Text } from '../src/shared/ui'
const meta = {
  title: 'Componentes/U02 Text',
  component: Text,
  tags: ['autodocs'],
  parameters: {
    docs: {
      description: { component: 'El nivel HTML y el estilo visual se eligen por separado.' },
    },
  },
  args: { children: 'Casa Grau', as: 'h2', variant: 'title' },
} satisfies Meta<typeof Text>
export default meta
type Story = StoryObj<typeof meta>
export const Base: Story = {}
export const Importe: Story = { args: { variant: 'amount', children: 'S/ 1,800' } }
export const Ayuda: Story = {
  args: { variant: 'caption', tone: 'sub', children: 'Barranco, Lima' },
}
