import type { Meta, StoryObj } from '@storybook/react-vite'
import { fn } from 'storybook/test'
import { useArgs } from 'storybook/preview-api'

import { Switch } from '../src/shared/ui/Controls'
const meta = {
  title: 'Componentes/U21 Switch',
  component: Switch,
  tags: ['autodocs'],
  parameters: {
    docs: {
      description: { component: 'La fila completa permite cambiar la opción con toque o teclado.' },
    },
  },
  args: { label: 'Reducir movimiento', checked: true, onChange: fn() },
  render: function Interactive(args) {
    const [, update] = useArgs()
    return <Switch {...args} onChange={(checked) => update({ checked })} />
  },
} satisfies Meta<typeof Switch>
export default meta
type Story = StoryObj<typeof meta>
export const Base: Story = {}
export const Apagado: Story = { args: { checked: false } }
