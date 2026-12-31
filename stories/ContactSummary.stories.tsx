import type { Meta, StoryObj } from '@storybook/react-vite'
import { fn } from 'storybook/test'

import { initialData, stay } from '../src/entities/session/model'
import { ContactSummary } from '../src/entities/session/Summaries'
const meta = {
  title: 'Entidades/B05 ContactSummary',
  component: ContactSummary,
  tags: ['autodocs'],
  parameters: {
    docs: { description: { component: 'Identidad del contacto con acción opcional.' } },
  },
  args: { profile: initialData(true).profile, detail: 'Administrador', action: fn() },
} satisfies Meta<typeof ContactSummary>
export default meta
type Story = StoryObj<typeof meta>
export const Base: Story = {}
export const Foto: Story = { args: { icon: 'camera', label: 'Cambiar foto' } }
