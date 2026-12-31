import { useState } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { FlowContext, sheets, titles, type Flow, type View } from '../src/entities/session/flow'
import { AdminMessages } from '../src/features/messaging/admin-messages/AdminMessages'
import { AdminMaintenance } from '../src/features/maintenance/admin-maintenance/AdminMaintenance'
import { TenantMessages } from '../src/features/messaging/tenant-messages/TenantMessages'
import { TenantHelp } from '../src/features/support/tenant-help/TenantHelp'
import { demoContacts, type DemoContact } from '../src/entities/communication/demo'

function CommunicationScene({ initial }: { initial: View }) {
  const [view, setView] = useState(initial)
  const [contact, setContact] = useState<DemoContact>(demoContacts[0])
  const flow = {
    view,
    main: sheets[view] ?? view,
    go: setView,
    api: { read: () => ({ session: { id: 'example', lease: { stayId: 'example' } } }) },
  } as unknown as Flow
  return (
    <FlowContext.Provider value={flow}>
      <div className="p-app p-card p-detail">
        <h2>{titles[view]}</h2>
        {view.startsWith('I6') && <TenantMessages />}
        {view.startsWith('I7') && <TenantHelp />}
        {view.startsWith('A9') &&
          (['A910', 'A911', 'A912', 'A913', 'A914', 'A915', 'A916', 'A920'].includes(view) ? (
            <AdminMaintenance
              openLucia={() => {
                setContact(demoContacts[0])
                setView('A902')
              }}
            />
          ) : (
            <AdminMessages
              contact={contact}
              selectContact={setContact}
              renew={() => setView('A901')}
            />
          ))}
      </div>
    </FlowContext.Provider>
  )
}

const meta = {
  title: 'Funcionalidades/P6 Comunicación de ejemplo',
  component: CommunicationScene,
} satisfies Meta<typeof CommunicationScene>
export default meta
type Story = StoryObj<typeof meta>
export const A901: Story = { args: { initial: 'A901' } }
export const A902: Story = { args: { initial: 'A902' } }
export const A903: Story = { args: { initial: 'A903' } }
export const A904: Story = { args: { initial: 'A904' } }
export const A905: Story = { args: { initial: 'A905' } }
export const A906: Story = { args: { initial: 'A906' } }
export const A907: Story = { args: { initial: 'A907' } }
export const A908: Story = { args: { initial: 'A908' } }
export const A909: Story = { args: { initial: 'A909' } }
export const A910: Story = { args: { initial: 'A910' } }
export const A911: Story = { args: { initial: 'A911' } }
export const A912: Story = { args: { initial: 'A912' } }
export const A913: Story = { args: { initial: 'A913' } }
export const A914: Story = { args: { initial: 'A914' } }
export const A915: Story = { args: { initial: 'A915' } }
export const A916: Story = { args: { initial: 'A916' } }
export const A917: Story = { args: { initial: 'A917' } }
export const A918: Story = { args: { initial: 'A918' } }
export const A919: Story = { args: { initial: 'A919' } }
export const A920: Story = { args: { initial: 'A920' } }
export const A921: Story = { args: { initial: 'A921' } }
export const I601: Story = { args: { initial: 'I601' } }
export const I602: Story = { args: { initial: 'I602' } }
export const I603: Story = { args: { initial: 'I603' } }
export const I604: Story = { args: { initial: 'I604' } }
export const I605: Story = { args: { initial: 'I605' } }
export const I606: Story = { args: { initial: 'I606' } }
export const I607: Story = { args: { initial: 'I607' } }
export const I608: Story = { args: { initial: 'I608' } }
export const I609: Story = { args: { initial: 'I609' } }
export const I701: Story = { args: { initial: 'I701' } }
export const I702: Story = { args: { initial: 'I702' } }
export const I703: Story = { args: { initial: 'I703' } }
export const I704: Story = { args: { initial: 'I704' } }
export const I705: Story = { args: { initial: 'I705' } }
export const I706: Story = { args: { initial: 'I706' } }
export const I707: Story = { args: { initial: 'I707' } }
export const I708: Story = { args: { initial: 'I708' } }
export const I709: Story = { args: { initial: 'I709' } }
export const I710: Story = { args: { initial: 'I710' } }
export const I711: Story = { args: { initial: 'I711' } }
export const I712: Story = { args: { initial: 'I712' } }
