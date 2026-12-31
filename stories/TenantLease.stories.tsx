import type { Meta, StoryObj } from '@storybook/react-vite'
import { FlowContext, type Flow, type View } from '../src/entities/session/flow'
import { TenantLease } from '../src/features/stay/tenant-lease/TenantLease'

function Example({ view }: { view: View }) {
  const flow = {
    main: view,
    go: () => {},
    future: () => {},
    api: {
      read: () => ({
        session: {
          lease: {
            stayId: 'example',
            building: 'Inmueble de ejemplo',
            unit: 'Espacio 101',
            end: 'Fecha de ejemplo',
          },
        },
      }),
    },
  } as unknown as Flow
  return (
    <FlowContext.Provider value={flow}>
      <div className="p-app p-card p-detail">
        <TenantLease />
      </div>
    </FlowContext.Provider>
  )
}
const meta = { title: 'Funciones/Mi alquiler de demostración', component: Example } satisfies Meta<
  typeof Example
>
export default meta
type Story = StoryObj<typeof meta>
export const Alquiler: Story = { args: { view: 'I301' } }
export const ContratoSinArchivo: Story = { args: { view: 'I302' } }
export const EjemploDeDescarga: Story = { args: { view: 'I303' } }
export const Administrador: Story = { args: { view: 'I304' } }
export const Cobro: Story = { args: { view: 'I305' } }
