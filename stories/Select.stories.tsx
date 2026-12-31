import type { Meta, StoryObj } from '@storybook/react-vite'
import { fn } from 'storybook/test'
import { useArgs } from 'storybook/preview-api'

import { Select } from '../src/shared/ui/Controls'
const meta = {
  title: 'Componentes/U17 Select',
  component: Select,
  tags: ['autodocs'],
  parameters: {
    docs: {
      description: { component: 'Selección nativa compatible con el teclado del dispositivo.' },
    },
  },
  args: {
    label: 'Banco',
    value: 'BCP',
    icon: 'landmark',
    items: ['BCP', 'BBVA', 'Interbank'],
    update: fn(),
  },
  render: function Interactive(args) {
    const [, update] = useArgs()
    return <Select {...args} update={(value) => update({ value })} />
  },
} satisfies Meta<typeof Select>
export default meta
type Story = StoryObj<typeof meta>
export const Base: Story = {}
export const Error: Story = { args: { error: 'Selecciona un banco.' } }
