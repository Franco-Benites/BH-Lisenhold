import type { Meta, StoryObj } from '@storybook/react-vite'
import { fn } from 'storybook/test'

import { Image, ListRow } from '../src/shared/ui'
const meta = {
  title: 'Componentes/U09 ListRow',
  component: ListRow,
  tags: ['autodocs'],
  parameters: {
    docs: {
      description: {
        component: 'Fila informativa o seleccionable. Evita anidar controles en una fila activa.',
      },
    },
  },
  args: { leading: 'property', title: 'Casa Grau', detail: 'Barranco, Lima' },
} satisfies Meta<typeof ListRow>
export default meta
type Story = StoryObj<typeof meta>
export const Base: Story = {}
export const Navegable: Story = { args: { onOpen: fn() } }
export const Elegida: Story = { args: { onOpen: fn(), selected: true } }
export const ConImporte: Story = { args: { end: 'S/ 1,800' } }
export const ConImagen: Story = {
  args: {
    leadingMedia: (
      <Image className="p3-space-photo" src="/casa-grau/sala.webp" alt="" ratio="1 / 1" />
    ),
    onOpen: fn(),
  },
}
