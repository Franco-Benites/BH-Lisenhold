import type { Meta, StoryObj } from '@storybook/react-vite'
import { fn } from 'storybook/test'
import { OccupancyHistory } from '../src/features/unit/occupancy-history/OccupancyHistory'

const meta = {
  title: 'Funciones/Historial de ocupación',
  component: OccupancyHistory,
  args: {
    property: { name: 'Los Olivos', district: 'Surco' },
    unit: { type: 'Departamento', number: '302', floor: 'Tercer piso' },
    stays: [
      { id: 'current', tenantName: 'Lucía Torres', startsOn: '2026-07-01', current: true },
      {
        id: 'past',
        tenantName: 'Ana Soto',
        startsOn: '2025-01-01',
        endsOn: '2026-06-30',
        current: false,
        balanceCents: 0,
        depositStatus: 'Devuelta',
        accessStatus: 'Revocado',
        document: { name: 'Contrato-Ana.pdf', detail: 'Archivo histórico' },
      },
    ],
    onSelectStay: fn(),
    onBack: fn(),
    onOpenCurrent: fn(),
    onOpenDocument: fn(),
  },
} satisfies Meta<typeof OccupancyHistory>
export default meta
type Story = StoryObj<typeof meta>
export const Historial: Story = {}
export const EstanciaAnterior: Story = { args: { selectedStayId: 'past' } }
export const Vacio: Story = { args: { stays: [] } }
