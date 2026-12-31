import type { Meta, StoryObj } from '@storybook/react-vite'
import { fn } from 'storybook/test'
import { useArgs } from 'storybook/preview-api'

import { CodeInput } from '../src/shared/ui/Controls'
const meta = {
  title: 'Componentes/U20 CodeInput',
  component: CodeInput,
  tags: ['autodocs'],
  parameters: {
    docs: {
      description: {
        component: 'Un solo campo permite pegar los seis dígitos y conserva ceros iniciales.',
      },
    },
  },
  args: { value: '0123', update: fn() },
  render: function Interactive(args) {
    const [, update] = useArgs()
    return <CodeInput {...args} update={(value) => update({ value })} />
  },
} satisfies Meta<typeof CodeInput>
export default meta
type Story = StoryObj<typeof meta>
export const Base: Story = {}
export const Error: Story = { args: { value: '123450', error: 'Código incorrecto.' } }
