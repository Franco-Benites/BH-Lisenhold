import { useState } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { fn } from 'storybook/test'
import { OccupiedEdit } from '../src/features/unit/occupied-edit/OccupiedEdit'

const meta = {
  title: 'Funciones/Editar espacio ocupado',
  component: OccupiedEdit,
  args: {
    property: { name: 'Los Olivos', district: 'Surco' },
    unit: { type: 'Departamento', number: '302', floor: 'Tercer piso', area: 54, furnished: true },
    onSave: fn(),
    onCancel: fn(),
    onViewLease: fn(),
  },
} satisfies Meta<typeof OccupiedEdit>

export default meta
type Story = StoryObj<typeof meta>

export const Amoblado: Story = {}
export const SinAmoblar: Story = {
  args: {
    unit: { type: 'Departamento', number: '302', floor: 'Tercer piso', area: 54, furnished: false },
  },
}

export const GuardadoLocal: Story = {
  render: function Example(args) {
    const [message, setMessage] = useState('')
    return (
      <>
        <OccupiedEdit {...args} onSave={() => setMessage('Cambios listos para guardar.')} />
        {message && <p role="status">{message}</p>}
      </>
    )
  },
}
