import type { Meta, StoryObj } from '@storybook/react-vite'

import { Avatar } from '../src/shared/ui/Controls'
const meta = {
  title: 'Componentes/U07 Avatar',
  component: Avatar,
  tags: ['autodocs'],
  parameters: {
    docs: { description: { component: 'Retrato decorativo junto al nombre o iniciales.' } },
  },
  args: { name: 'Lucía Torres', src: '/portal/lucia.webp', size: 76 },
} satisfies Meta<typeof Avatar>
export default meta
type Story = StoryObj<typeof meta>
export const Base: Story = {}
export const SinFoto: Story = { args: { src: '' } }
