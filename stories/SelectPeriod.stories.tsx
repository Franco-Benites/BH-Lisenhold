import type { Meta, StoryObj } from '@storybook/react-vite'
import { useState } from 'react'
import { SelectPeriod, currentPeriod } from '../src/features/portfolio/select-period/SelectPeriod'
import { Button } from '../src/shared/ui'

const meta = {
  title: 'Funciones/Seleccionar periodo',
  component: SelectPeriod,
  args: { value: currentPeriod(), apply: () => {}, close: () => {} },
  decorators: [
    (Story) => (
      <div>
        <p>Selección de ejemplo</p>
        <Story />
      </div>
    ),
  ],
  render: function Interactive(args) {
    const [open, setOpen] = useState(true)
    const [value, setValue] = useState(args.value)
    return (
      <>
        <Button onClick={() => setOpen(true)}>Cambiar periodo</Button>
        {open && (
          <SelectPeriod
            value={value}
            apply={(period) => {
              setValue(period)
              setOpen(false)
            }}
            close={() => setOpen(false)}
          />
        )}
      </>
    )
  },
} satisfies Meta<typeof SelectPeriod>
export default meta
type Story = StoryObj<typeof meta>
export const Predeterminado: Story = {}
