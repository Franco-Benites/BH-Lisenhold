import type { Meta, StoryObj } from '@storybook/react-vite'
import { FlowContext, type Flow } from '../src/entities/session/flow'
import { demoLeases } from '../src/entities/lease/demo'
import { LeaseDetail } from '../src/features/lease/browse-leases/LeaseDetail'
import { ContractPreview } from '../src/features/lease/view-contract/ContractPreview'

const flow = {
  api: { read: () => ({}) },
  go: () => {},
  future: () => {},
  back: () => {},
  amountsHidden: false,
} as unknown as Flow
const meta = {
  title: 'Funciones/Alquiler de demostración',
  component: LeaseDetail,
  args: { lease: demoLeases[0] },
  decorators: [
    (Story) => (
      <FlowContext.Provider value={flow}>
        <div className="p-app p-card p-detail">
          <Story />
        </div>
      </FlowContext.Provider>
    ),
  ],
} satisfies Meta<typeof LeaseDetail>
export default meta
type Story = StoryObj<typeof meta>
export const Detalle: Story = {}
export const Contrato: Story = { render: (args) => <ContractPreview {...args} /> }
