import type { Meta, StoryObj } from '@storybook/react-vite'
import { fn } from 'storybook/test'
import { useArgs } from 'storybook/preview-api'

import { SegmentedControl } from '../src/shared/ui/Controls'
const meta = {
  title: 'Componentes/U23 SegmentedControl',
  component: SegmentedControl,
  tags: ['autodocs'],
  parameters: {
    docs: { description: { component: 'Una sola elección para el tamaño de lectura.' } },
  },
  args: {
    label: 'Tamaño del texto',
    items: ['Normal', 'Grande', 'Muy grande'],
    value: 1,
    onChange: fn(),
  },
  render: function Interactive(args) {
    const [, update] = useArgs()
    return <SegmentedControl {...args} onChange={(value) => update({ value })} />
  },
} satisfies Meta<typeof SegmentedControl>
export default meta
type Story = StoryObj<typeof meta>
export const Base: Story = {}
export const Inicial: Story = { args: { value: 0 } }
export const Fichas: Story = {
  args: {
    label: 'Estado',
    items: ['Activos', 'Sin asignar', 'Anteriores'],
    value: 0,
    variant: 'chips',
  },
}
