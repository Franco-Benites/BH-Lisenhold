import type { Meta, StoryObj } from '@storybook/react-vite'
import { fn } from 'storybook/test'

import { navigation } from '../src/app/studio/catalog'
import { NavigationBar } from '../src/shared/ui'
const meta = {
  title: 'Componentes/U44 NavigationBar',
  component: NavigationBar,
  tags: ['autodocs'],
  parameters: {
    docs: {
      description: { component: 'La orientación de los destinos cambia sin perder la selección.' },
    },
  },
  args: { items: navigation, current: 'properties', onOpen: fn() },
} satisfies Meta<typeof NavigationBar>
export default meta
type Story = StoryObj<typeof meta>
export const Base: Story = {}
export const Lateral: Story = { args: { variant: 'side' } }
export const Superior: Story = { args: { variant: 'top' } }
