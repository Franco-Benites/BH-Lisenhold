import type { Meta, StoryObj } from '@storybook/react-vite'

import { initialData, stay } from '../src/entities/session/model'
import { ContractSummary } from '../src/entities/session/Summaries'
const meta = {
  title: 'Entidades/B14 ContractSummary',
  component: ContractSummary,
  tags: ['autodocs'],
  parameters: {
    docs: { description: { component: 'Lectura inicial del cierre de la estancia para I907.' } },
  },
  args: { lease: stay(initialData(false).profile) },
} satisfies Meta<typeof ContractSummary>
export default meta
type Story = StoryObj<typeof meta>
export const Base: Story = {}
