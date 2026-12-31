import { useState } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { FlowContext, titles, type Flow, type View } from '../src/entities/session/flow'
import { PublicationDemo } from '../src/features/publication/manage-listings/PublicationDemo'
import { ListingDetail } from '../src/features/listing/listing-detail/ListingDetail'
import { ManageSlots } from '../src/features/visit/manage-slots/ManageSlots'
import { demoListings, type PublicationSource } from '../src/entities/listing/demo'

function PublicationScene({ initial, source }: { initial: View; source?: PublicationSource }) {
  const [view, setView] = useState(initial)
  const flow = { view, main: view, go: setView, api: { read: () => ({}) } } as unknown as Flow
  return (
    <FlowContext.Provider value={flow}>
      <div className="p-app p-card p-detail">
        <h2>{titles[view]}</h2>
        <PublicationDemo
          initialSource={source}
          renderSchedule={(onClose) => <ManageSlots onFinish={onClose} />}
          renderPreview={(projection, onBack) => (
            <ListingDetail preview projection={projection} onBack={onBack} />
          )}
        />
      </div>
    </FlowContext.Provider>
  )
}

const meta = {
  title: 'Funcionalidades/P7 Publicaciones de ejemplo',
  component: PublicationScene,
} satisfies Meta<typeof PublicationScene>
export default meta
type Story = StoryObj<typeof meta>
export const A1001: Story = { args: { initial: 'A1001' } }
export const A1002: Story = { args: { initial: 'A1002' } }
export const A1003: Story = { args: { initial: 'A1003' } }
export const A1004: Story = { args: { initial: 'A1004' } }
export const A1005: Story = { args: { initial: 'A1005' } }
export const A1006: Story = { args: { initial: 'A1006' } }
export const A1007: Story = { args: { initial: 'A1007' } }
export const A1008: Story = { args: { initial: 'A1008' } }
export const A1009: Story = { args: { initial: 'A1009' } }
export const A1010: Story = { args: { initial: 'A1010' } }
export const A1011: Story = { args: { initial: 'A1011' } }
export const A1012: Story = { args: { initial: 'A1012' } }
export const A1013: Story = { args: { initial: 'A1013' } }
export const A1014: Story = { args: { initial: 'A1014' } }
export const A1015: Story = { args: { initial: 'A1015' } }
export const A1016: Story = { args: { initial: 'A1016' } }
export const A1017: Story = { args: { initial: 'A1017' } }
export const A1017SinFoto: Story = {
  args: { initial: 'A1017', source: { ...demoListings[1], number: '102', bathrooms: 1 } },
}
export const A1018: Story = { args: { initial: 'A1018' } }
export const A1019: Story = { args: { initial: 'A1019' } }
export const A1020: Story = { args: { initial: 'A1020' } }
export const A1021: Story = { args: { initial: 'A1021' } }
export const A1022: Story = { args: { initial: 'A1022' } }
export const A1023: Story = { args: { initial: 'A1023' } }
