import type { Meta, StoryObj } from '@storybook/react-vite'
import { useState } from 'react'
import { expect, userEvent, within, waitFor } from 'storybook/test'
import { Overlay, Button, Input, FormField } from '../src/shared/ui'
const meta = {
  title: 'Componentes/U14 Overlay',
  component: Overlay,
  tags: ['autodocs'],
  argTypes: {
    open: { control: false },
    children: { control: false },
    onDismiss: { control: false },
  },
  parameters: {
    docs: {
      description: {
        component:
          'Un mismo formulario dentro de una hoja inferior o un diálogo centrado. Escape cierra y devuelve el foco.',
      },
    },
  },
} satisfies Meta<typeof Overlay>
export default meta
type Story = StoryObj<typeof Overlay>
export const Adaptable: Story = {
  args: { title: 'Nombre del inmueble', description: 'Solo para esta demostración.' },
  render: function Demo(args) {
    const [open, set] = useState(false)
    return (
      <>
        <Button onClick={() => set(true)}>Abrir diálogo</Button>
        <Overlay
          {...args}
          open={open}
          onDismiss={() => set(false)}
          footer={<Button onClick={() => set(false)}>Listo</Button>}
        >
          <FormField label="Nombre">
            {(binding) => <Input {...binding} defaultValue="Casa Prado" />}
          </FormField>
        </Overlay>
      </>
    )
  },
  play: async ({ canvasElement }) => {
    const opener = within(canvasElement).getByRole('button', { name: 'Abrir diálogo' })
    await userEvent.click(opener)
    const body = within(canvasElement.ownerDocument.body)
    const dialog = await body.findByRole('dialog')
    await waitFor(() => expect(dialog).toBeVisible())
    await userEvent.keyboard('{Escape}')
    await waitFor(() => expect(opener).toHaveFocus())
  },
}
