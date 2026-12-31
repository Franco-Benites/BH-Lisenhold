import type { Meta, StoryObj } from '@storybook/react-vite'
import { fn } from 'storybook/test'

import { FileRow } from '../src/shared/ui/Controls'
const meta = {
  title: 'Componentes/U26 FileRow',
  component: FileRow,
  tags: ['autodocs'],
  parameters: { docs: { description: { component: 'Reemplaza o retira el archivo local.' } } },
  args: { name: 'QR-Yape.png', detail: 'Imagen · 85 KB', onOpen: fn() },
} satisfies Meta<typeof FileRow>
export default meta
type Story = StoryObj<typeof meta>
export const Base: Story = {}
export const Retirar: Story = { args: { remove: true } }
export const Documento: Story = {
  args: {
    name: 'Contrato de ejemplo.pdf',
    detail: 'Documento de ejemplo',
    icon: 'file',
    remove: true,
  },
}
