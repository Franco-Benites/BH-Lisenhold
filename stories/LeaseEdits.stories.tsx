import type { Meta, StoryObj } from '@storybook/react-vite'
import { FlowContext, type Flow } from '../src/entities/session/flow'
import { demoLeases } from '../src/entities/lease/demo'
import { EditLease } from '../src/features/lease/edit-lease/EditLease'
import { AttachAddendum } from '../src/features/lease/attach-addendum/AttachAddendum'

const flow = {
  api: { read: () => ({}) },
  view: 'A511',
  main: 'A510',
  go: () => {},
  back: () => {},
  busy: false,
} as unknown as Flow
const meta = {
  title: 'Funciones/Condiciones y adenda de demostración',
  component: EditLease,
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
} satisfies Meta<typeof EditLease>
export default meta
type Story = StoryObj<typeof meta>
export const Condiciones: Story = {}
export const Adenda: Story = { render: (args) => <AttachAddendum {...args} /> }
