import type { Meta, StoryObj } from '@storybook/react-vite'
import { fn } from 'storybook/test'
import { useArgs } from 'storybook/preview-api'

import { TextArea } from '../src/shared/ui/Controls'
const meta = {
  title: 'Componentes/U18 TextArea',
  component: TextArea,
  tags: ['autodocs'],
  parameters: { docs: { description: { component: 'Comentario con etiqueta y error asociado.' } } },
  args: { label: 'Mensaje', value: '¿Cómo reviso la invitación?', update: fn() },
  render: function Interactive(args) {
    const [, update] = useArgs()
    return <TextArea {...args} update={(value) => update({ value })} />
  },
} satisfies Meta<typeof TextArea>
export default meta
type Story = StoryObj<typeof meta>
export const Base: Story = {}
export const Error: Story = { args: { value: '', error: 'Escribe tu consulta.' } }
