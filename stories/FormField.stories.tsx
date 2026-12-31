import type { Meta, StoryObj } from '@storybook/react-vite'

import { FormField, Input } from '../src/shared/ui'
const meta = {
  title: 'Componentes/U15 FormField',
  component: FormField,
  tags: ['autodocs'],
  parameters: {
    docs: {
      description: {
        component:
          'Vincula el rótulo, la ayuda y el error con el control mediante un identificador estable.',
      },
    },
  },
  args: {
    label: 'Nombre',
    required: true,
    hint: 'Usa un nombre corto.',
    children: (binding) => <Input icon="property" {...binding} />,
  },
} satisfies Meta<typeof FormField>
export default meta
type Story = StoryObj<typeof meta>
export const Base: Story = {}
export const Error: Story = { args: { error: 'El nombre es obligatorio.' } }
