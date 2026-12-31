import type { Meta, StoryObj } from '@storybook/react-vite'
import { fn } from 'storybook/test'
import { OccupiedDetail } from '../src/features/unit/occupied-detail/OccupiedDetail'
import { ThemeScope } from '../src/shared/ui'

const meta = {
  title: 'Funciones/Espacio ocupado',
  component: OccupiedDetail,
  args: {
    property: { name: 'Inmueble de ejemplo', district: 'Surco' },
    unit: { type: 'Departamento', number: '302', floor: 'Tercer piso', photos: [] },
    stay: {
      tenantName: 'Inquilino de ejemplo',
      rentCents: 120000,
      contractEndLabel: 'Hasta el 30 jun 2027',
    },
    onHistory: fn(),
    onEdit: fn(),
    onLease: fn(),
    onAccess: fn(),
    onServices: fn(),
    onPayments: fn(),
    onBack: fn(),
  },
} satisfies Meta<typeof OccupiedDetail>
export default meta
type Story = StoryObj<typeof meta>
export const Claro: Story = {}
export const Oscuro: Story = {
  decorators: [
    (Story) => (
      <ThemeScope theme="dark">
        <Story />
      </ThemeScope>
    ),
  ],
}
export const MontosOcultos: Story = { args: { amountsHidden: true } }
