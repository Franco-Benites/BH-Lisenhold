import type { Meta, StoryObj } from '@storybook/react-vite'
import { fn } from 'storybook/test'

import { initialData, stay } from '../src/entities/session/model'
import { UnitIdentity } from '../src/entities/session/Summaries'
const meta = {
  title: 'Entidades/B02 UnitIdentity',
  component: UnitIdentity,
  tags: ['autodocs'],
  parameters: {
    docs: { description: { component: 'Identidad y estancia autorizadas por la sesión.' } },
  },
  args: {
    profile: initialData(false).profile,
    lease: stay(initialData(false).profile),
    edit: fn(),
  },
} satisfies Meta<typeof UnitIdentity>
export default meta
type Story = StoryObj<typeof meta>
export const Base: Story = {}
