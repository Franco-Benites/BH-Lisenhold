import type { Meta, StoryObj } from '@storybook/react-vite'
import { fn } from 'storybook/test'
import { useArgs } from 'storybook/preview-api'

import { ChoiceRow } from '../src/shared/ui/Controls'
const meta = {
  title: 'Componentes/U22 ChoiceRow',
  component: ChoiceRow,
  tags: ['autodocs'],
  parameters: {
    docs: { description: { component: 'Alternativa de un grupo de selección única.' } },
  },
  args: {
    label: 'Transferencia bancaria',
    name: 'medio',
    checked: true,
    icon: 'landmark',
    onChange: fn(),
  },
  render: function Interactive(args) {
    const [, update] = useArgs()
    return <ChoiceRow {...args} onChange={() => update({ checked: true })} />
  },
} satisfies Meta<typeof ChoiceRow>
export default meta
type Story = StoryObj<typeof meta>
export const Base: Story = {}
export const Yape: Story = { args: { checked: false, icon: 'smartphone', label: 'Yape' } }
