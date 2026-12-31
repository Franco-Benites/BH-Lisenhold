import { useState } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { FlowContext, titles, type Flow, type View } from '../src/entities/session/flow'
import { AdminUtilities } from '../src/features/utility/browse-utilities/AdminUtilities'
import { AdminUtilityDetails } from '../src/features/utility/browse-utilities/AdminUtilityDetails'
import { BrowseUtilities } from '../src/features/utility/browse-utilities/BrowseUtilities'
import { DistributeWater } from '../src/features/utility/distribute-water/DistributeWater'
import { RecordElectricity } from '../src/features/utility/record-electricity/RecordElectricity'
import { DistributeExpense } from '../src/features/utility/distribute-expense/DistributeExpense'
import { AdjustDistribution } from '../src/features/utility/adjust-distribution/AdjustDistribution'
import { ChargeBreakdown } from '../src/features/utility/charge-breakdown/ChargeBreakdown'
import { ViewUtilityBill } from '../src/features/utility/view-utility-bill/ViewUtilityBill'
import { ConsumptionHistory } from '../src/features/utility/consumption-history/ConsumptionHistory'

function UtilityScene({ initial }: { initial: View }) {
  const [view, setView] = useState(initial)
  const [preferences, setPreferences] = useState([true, true, true, true])
  const [method, setMethod] = useState('Por igual')
  const flow = {
    view,
    main: view,
    go: setView,
    future: () => {},
    api: { read: () => ({ session: { lease: { building: 'Los Olivos', unit: 'Dpto. 302' } } }) },
  } as unknown as Flow
  return (
    <FlowContext.Provider value={flow}>
      <div className="p-app p-card p-detail">
        <h2>{titles[view]}</h2>
        {['A801', 'A816', 'A823'].includes(view) && <AdminUtilities />}
        {[
          'A802',
          'A803',
          'A804',
          'A805',
          'A806',
          'A807',
          'A808',
          'A809',
          'A821',
          'A827',
          'A828',
          'A829',
        ].includes(view) && <DistributeWater />}
        {['A810', 'A811', 'A812', 'A813', 'A822'].includes(view) && <RecordElectricity />}
        {['A814', 'A815'].includes(view) && <DistributeExpense />}
        {['A817', 'A818'].includes(view) && <AdjustDistribution />}
        {['A819', 'A820', 'A824', 'A825', 'A826', 'A830'].includes(view) && (
          <AdminUtilityDetails
            preferences={preferences}
            setPreferences={setPreferences}
            method={method}
            setMethod={setMethod}
          />
        )}
        {view === 'I501' && <BrowseUtilities />}
        {['I502', 'I504'].includes(view) && <ChargeBreakdown />}
        {['I503', 'I505', 'I508'].includes(view) && <ViewUtilityBill />}
        {['I506', 'I507'].includes(view) && <ConsumptionHistory />}
      </div>
    </FlowContext.Provider>
  )
}

const meta = {
  title: 'Funcionalidades/P5 Servicios de ejemplo',
  component: UtilityScene,
} satisfies Meta<typeof UtilityScene>
export default meta
type Story = StoryObj<typeof meta>
export const A801: Story = { args: { initial: 'A801' } }
export const A802: Story = { args: { initial: 'A802' } }
export const A803: Story = { args: { initial: 'A803' } }
export const A804: Story = { args: { initial: 'A804' } }
export const A805: Story = { args: { initial: 'A805' } }
export const A806: Story = { args: { initial: 'A806' } }
export const A807: Story = { args: { initial: 'A807' } }
export const A808: Story = { args: { initial: 'A808' } }
export const A809: Story = { args: { initial: 'A809' } }
export const A810: Story = { args: { initial: 'A810' } }
export const A811: Story = { args: { initial: 'A811' } }
export const A812: Story = { args: { initial: 'A812' } }
export const A813: Story = { args: { initial: 'A813' } }
export const A814: Story = { args: { initial: 'A814' } }
export const A815: Story = { args: { initial: 'A815' } }
export const A816: Story = { args: { initial: 'A816' } }
export const A817: Story = { args: { initial: 'A817' } }
export const A818: Story = { args: { initial: 'A818' } }
export const A819: Story = { args: { initial: 'A819' } }
export const A820: Story = { args: { initial: 'A820' } }
export const A821: Story = { args: { initial: 'A821' } }
export const A822: Story = { args: { initial: 'A822' } }
export const A823: Story = { args: { initial: 'A823' } }
export const A824: Story = { args: { initial: 'A824' } }
export const A825: Story = { args: { initial: 'A825' } }
export const A826: Story = { args: { initial: 'A826' } }
export const A827: Story = { args: { initial: 'A827' } }
export const A828: Story = { args: { initial: 'A828' } }
export const A829: Story = { args: { initial: 'A829' } }
export const A830: Story = { args: { initial: 'A830' } }
export const I501: Story = { args: { initial: 'I501' } }
export const I502: Story = { args: { initial: 'I502' } }
export const I503: Story = { args: { initial: 'I503' } }
export const I504: Story = { args: { initial: 'I504' } }
export const I505: Story = { args: { initial: 'I505' } }
export const I506: Story = { args: { initial: 'I506' } }
export const I507: Story = { args: { initial: 'I507' } }
export const I508: Story = { args: { initial: 'I508' } }
