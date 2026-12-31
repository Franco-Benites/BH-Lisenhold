import type { Meta, StoryObj } from '@storybook/react-vite'
import { fn } from 'storybook/test'
import { useArgs } from 'storybook/preview-api'

import { SearchField } from '../src/shared/ui/Controls'
const meta = {
  title: 'Componentes/U19 SearchField',
  component: SearchField,
  tags: ['autodocs'],
  parameters: { docs: { description: { component: 'Búsqueda con acción para borrar el texto.' } } },
  args: { label: 'Buscar ayuda', value: 'Accesos', update: fn() },
  render: function Interactive(args) {
    const [, update] = useArgs()
    return <SearchField {...args} update={(value) => update({ value })} />
  },
} satisfies Meta<typeof SearchField>
export default meta
type Story = StoryObj<typeof meta>
export const Base: Story = {}
export const Vacio: Story = { args: { value: '' } }
export const Alquileres: Story = {
  args: { label: 'Buscar alquiler', value: '', placeholder: 'Nombre o departamento' },
}
