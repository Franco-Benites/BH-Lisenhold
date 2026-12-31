import type { Meta, StoryObj } from '@storybook/react-vite'
import { useState } from 'react'
import { userEvent, within, waitFor, expect } from 'storybook/test'
import { Button } from '../src/shared/ui'
import { SubmitProof } from '../src/features/billing/submit-proof/SubmitProof'
import '../src/features/billing/tenant-balance/tenant-balance.css'

const meta = {
  title: 'Funcionalidades/F084 Comprobante de ejemplo',
  component: SubmitProof,
} satisfies Meta<typeof SubmitProof>
export default meta
type Story = StoryObj<typeof meta>

export const Recorrido: Story = {
  args: { open: false, onClose: () => {} },
  render: function Demo() {
    const [open, setOpen] = useState(false)
    return (
      <>
        <Button onClick={() => setOpen(true)}>Abrir comprobante</Button>
        <SubmitProof open={open} onClose={() => setOpen(false)} />
      </>
    )
  },
}

function ProofStage({ correction = false }: { correction?: boolean }) {
  const [open, setOpen] = useState(true)
  return (
    <>
      <Button onClick={() => setOpen(true)}>Abrir comprobante</Button>
      <SubmitProof open={open} correction={correction} onClose={() => setOpen(false)} />
    </>
  )
}

const openArgs = { open: true, onClose: () => {} }
const bodyFor = (canvas: HTMLElement) => within(canvas.ownerDocument.body)
async function openFileStep(canvas: HTMLElement) {
  const body = bodyFor(canvas)
  await userEvent.click(await body.findByRole('button', { name: 'Seleccionar archivo' }))
  await body.findByRole('button', { name: 'Archivos' })
}
async function chooseExample(canvas: HTMLElement, valid: boolean) {
  const body = bodyFor(canvas)
  const input = body.getByLabelText('Archivo de comprobante') as HTMLInputElement
  const data = new DataTransfer()
  data.items.add(
    new File(['ejemplo'], valid ? 'ejemplo.pdf' : 'incorrecto.txt', {
      type: valid ? 'application/pdf' : 'text/plain',
    }),
  )
  input.files = data.files
  input.dispatchEvent(new Event('change', { bubbles: true }))
  if (valid) await body.findByText('ejemplo.pdf')
  else await body.findByRole('alert')
}

export const Datos: Story = { args: openArgs, render: () => <ProofStage /> }
export const Metodo: Story = {
  args: openArgs,
  render: () => <ProofStage />,
  play: async ({ canvasElement }) => {
    const body = bodyFor(canvasElement)
    await userEvent.click(await body.findByRole('button', { name: /Método de pago/ }))
    await body.findByRole('group', { name: 'Elige el método de pago' })
  },
}
export const Adjuntar: Story = {
  args: openArgs,
  render: () => <ProofStage />,
  play: async ({ canvasElement }) => openFileStep(canvasElement),
}
export const FormatoInvalido: Story = {
  args: openArgs,
  render: () => <ProofStage />,
  play: async ({ canvasElement }) => {
    await openFileStep(canvasElement)
    await chooseExample(canvasElement, false)
  },
}
export const Revisar: Story = {
  args: openArgs,
  render: () => <ProofStage />,
  play: async ({ canvasElement }) => {
    await openFileStep(canvasElement)
    await chooseExample(canvasElement, true)
  },
}
export const Corregir: Story = {
  args: openArgs,
  render: () => <ProofStage correction />,
  play: async ({ canvasElement }) => {
    const body = bodyFor(canvasElement)
    await body.findByRole('button', { name: 'Archivos' })
    await chooseExample(canvasElement, true)
    await body.findByRole('button', { name: 'Ver reenvío de ejemplo' })
  },
}
export const Fallo: Story = {
  args: openArgs,
  render: () => <ProofStage />,
  play: async ({ canvasElement }) => {
    const body = bodyFor(canvasElement)
    await openFileStep(canvasElement)
    await chooseExample(canvasElement, true)
    await userEvent.click(await body.findByRole('button', { name: 'Simular fallo de envío' }))
    await body.findByRole('button', { name: 'Reintentar demostración' })
  },
}
export const Resultado: Story = {
  args: openArgs,
  render: () => <ProofStage />,
  play: async ({ canvasElement }) => {
    const body = bodyFor(canvasElement)
    await openFileStep(canvasElement)
    await chooseExample(canvasElement, true)
    await userEvent.click(await body.findByRole('button', { name: 'Ver estado de ejemplo' }))
    await waitFor(() => expect(body.getByRole('status').textContent).toMatch(/No se envió/))
  },
}
