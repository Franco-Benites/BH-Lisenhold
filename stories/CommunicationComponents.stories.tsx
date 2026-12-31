import type { Meta, StoryObj } from '@storybook/react-vite'
import { useState } from 'react'
import { ChatBubble, DemoFilePicker, MessageComposer } from '../src/shared/ui'
import { MessageThread } from '../src/entities/communication/MessageThread'
import { MaintenanceSummary } from '../src/entities/maintenance/MaintenanceSummary'

function CommunicationComponents({
  variant,
}: {
  variant: 'received' | 'sent' | 'composer' | 'error' | 'maintenance' | 'attachment'
}) {
  const [value, setValue] = useState('')
  return (
    <div className="p-app p-card p-flow">
      {variant === 'received' && (
        <MessageThread>
          <ChatBubble>Mensaje de ejemplo recibido.</ChatBubble>
        </MessageThread>
      )}
      {variant === 'sent' && (
        <MessageThread>
          <ChatBubble own>Mensaje local de ejemplo.</ChatBubble>
        </MessageThread>
      )}
      {(variant === 'composer' || variant === 'error') && (
        <MessageComposer
          value={value}
          update={setValue}
          error={variant === 'error' ? 'Escribe un mensaje de ejemplo.' : undefined}
          onReview={(event) => event.preventDefault()}
          onAttach={() => {}}
        />
      )}
      {variant === 'maintenance' && (
        <MaintenanceSummary title="Caño de cocina · ejemplo" detail="En proceso · ejemplo" />
      )}
      {variant === 'attachment' && (
        <DemoFilePicker
          label="Foto de ejemplo"
          triggerLabel="Adjuntar foto de ejemplo"
          imagesOnly
          onSelect={setValue}
        />
      )}
    </div>
  )
}
const meta = {
  title: 'Componentes/Comunicación de ejemplo',
  component: CommunicationComponents,
} satisfies Meta<typeof CommunicationComponents>
export default meta
type Story = StoryObj<typeof meta>
export const Received: Story = { args: { variant: 'received' } }
export const Sent: Story = { args: { variant: 'sent' } }
export const Composer: Story = { args: { variant: 'composer' } }
export const ComposerError: Story = { args: { variant: 'error' } }
export const Maintenance: Story = { args: { variant: 'maintenance' } }
export const Attachment: Story = { args: { variant: 'attachment' } }
