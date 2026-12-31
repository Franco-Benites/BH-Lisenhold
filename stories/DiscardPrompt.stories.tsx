import type { Meta, StoryObj } from '@storybook/react-vite'
import { useState } from 'react'
import { Button, DiscardPrompt } from '../src/shared/ui'

const meta = { title: 'Componentes/Confirmar descarte', component: DiscardPrompt } satisfies Meta<
  typeof DiscardPrompt
>
export default meta
type Story = StoryObj<typeof meta>
export const Borrador: Story = {
  args: {
    title: 'Descartar borrador',
    description: 'Si sales perderás el texto de ejemplo.',
    discardLabel: 'Descartar',
    keepLabel: 'Seguir editando',
    onDiscard: () => {},
    onKeep: () => {},
  },
  render: function Demo(args) {
    const [open, setOpen] = useState(false)
    return (
      <>
        <Button onClick={() => setOpen(true)}>Cancelar edición</Button>
        {open && (
          <DiscardPrompt {...args} onDiscard={() => setOpen(false)} onKeep={() => setOpen(false)} />
        )}
      </>
    )
  },
}
