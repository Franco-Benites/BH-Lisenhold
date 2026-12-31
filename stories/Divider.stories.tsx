import type { Meta, StoryObj } from '@storybook/react-vite'

import { Divider } from '../src/shared/ui/Controls'
const meta = {
  title: 'Componentes/U11 Divider',
  component: Divider,
  tags: ['autodocs'],
  parameters: {
    docs: { description: { component: 'Separación temática entre grupos relacionados.' } },
  },
  args: {},
} satisfies Meta<typeof Divider>
export default meta
type Story = StoryObj<typeof meta>
export const Base: Story = {}
