import type { Meta, StoryObj } from '@storybook/react-vite'

import { Image } from '../src/shared/ui'
const meta = {
  title: 'Componentes/U08 Image',
  component: Image,
  tags: ['autodocs'],
  parameters: {
    docs: {
      description: {
        component: 'Reserva la proporción hasta que se carga el recurso. Describe la foto en alt.',
      },
    },
  },
  args: { src: '/casa-grau/sala.webp', alt: 'Sala con vista al mar', ratio: '16 / 9' },
} satisfies Meta<typeof Image>
export default meta
type Story = StoryObj<typeof meta>
export const Base: Story = {}
export const Cuadrada: Story = {
  args: { ratio: '1 / 1', src: '/casa-grau/balcon.webp', alt: 'Balcón al atardecer' },
}
export const Fallo: Story = { args: { src: 'data:image/png;base64,AA==' } }
