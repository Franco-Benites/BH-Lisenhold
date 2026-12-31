import type { Meta, StoryObj } from '@storybook/react-vite'
import { useArgs } from 'storybook/preview-api'
import { fn } from 'storybook/test'
import { RangeField } from '../src/shared/ui/RangeField'

const meta = {
  title: 'Componentes/U38 RangeField',
  component: RangeField,
  tags: ['autodocs'],
  args: {
    id: 'range-example',
    legend: 'Alquiler mensual',
    lowLabel: 'Alquiler mínimo en soles',
    highLabel: 'Alquiler máximo en soles',
    low: '500',
    high: '1300',
    exampleMaxCents: 180000,
    errorId: 'range-example-error',
    onLowChange: fn(),
    onHighChange: fn(),
  },
  render: function Interactive(args) {
    const [, update] = useArgs()
    return (
      <>
        <RangeField
          {...args}
          onLowChange={(low) => update({ low })}
          onHighChange={(high) => update({ high })}
        />
        {args.invalid && <p id={args.errorId}>El mínimo debe ser menor o igual al máximo.</p>}
      </>
    )
  },
} satisfies Meta<typeof RangeField>
export default meta
type Story = StoryObj<typeof meta>
export const Presupuesto: Story = {}
export const Invertido: Story = { args: { low: '1500', high: '1300', invalid: true } }
