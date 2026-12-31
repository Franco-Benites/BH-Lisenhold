import type { Meta, StoryObj } from '@storybook/react-vite'
import { useState } from 'react'
import { VisitorThemeScope } from '../src/entities/visitor/preferences'
import { demoListings } from '../src/entities/listing/demo'
import { AvailabilityAlert } from '../src/features/contact/availability-alert/AvailabilityAlert'
import { ContactOwner } from '../src/features/contact/contact-owner/ContactOwner'
import { ScheduleVisit } from '../src/features/visit/schedule-visit/ScheduleVisit'
import { TrackVisit } from '../src/features/visit/track-visit/TrackVisit'
import { RecoverVisits } from '../src/features/visit/recover-visits/RecoverVisits'
import { JoinVideoVisit } from '../src/features/visit/join-video-visit/JoinVideoVisit'
import { OtherInquiry } from '../src/features/contact/send-inquiry/OtherInquiry'
import { ExpressInterest } from '../src/features/visit/express-interest/ExpressInterest'
import {
  VisitLogistics,
  type LogisticsView,
} from '../src/features/visit/visit-logistics/VisitLogistics'
import { Button } from '../src/shared/ui'

function InterestScene() {
  const [open, setOpen] = useState(false)
  return (
    <>
      <Button onClick={() => setOpen(true)}>Abrir interés de ejemplo</Button>
      <ExpressInterest open={open} onDismiss={() => setOpen(false)} />
    </>
  )
}
function LogisticsScene({ view }: { view: Exclude<LogisticsView, null> }) {
  const [open, setOpen] = useState(false)
  return (
    <>
      <Button onClick={() => setOpen(true)}>Abrir opciones de ejemplo</Button>
      <VisitLogistics
        view={open ? view : null}
        timeLabel="10 de julio de 2027 · 10:00 a. m. · Hora de Lima"
        onDismiss={() => setOpen(false)}
      />
    </>
  )
}

const meta = {
  title: 'Visitante/Consultas y visitas',
  component: AvailabilityAlert,
  decorators: [
    (Story, context) => (
      <VisitorThemeScope
        enabled={false}
        overrideTheme={context.globals.theme === 'light' ? 'light' : 'dark'}
      >
        <Story />
      </VisitorThemeScope>
    ),
  ],
} satisfies Meta<typeof AvailabilityAlert>
export default meta
type Story = StoryObj<typeof meta>
export const Alerta: Story = {}
export const Contacto: Story = { render: () => <ContactOwner onInquiry={() => {}} /> }
export const Solicitud: Story = { render: () => <ScheduleVisit listing={demoListings[0]} /> }
export const Seguimiento: Story = { render: () => <TrackVisit /> }
export const Recuperacion: Story = { render: () => <RecoverVisits /> }
export const Videollamada: Story = { render: () => <JoinVideoVisit onBack={() => {}} /> }
export const OtrosEspacios: Story = { render: () => <OtherInquiry /> }
export const Interes: Story = { render: () => <InterestScene /> }
export const Calendario: Story = {
  render: () => <LogisticsScene view="calendar" />,
}
export const Recordatorio: Story = {
  render: () => <LogisticsScene view="reminder" />,
}
export const Ubicacion: Story = {
  render: () => <LogisticsScene view="location" />,
}
