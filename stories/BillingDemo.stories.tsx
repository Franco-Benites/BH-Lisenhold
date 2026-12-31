import { useState } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { demoDebts, demoProofs } from '../src/entities/billing/demo'
import { FlowContext, type Flow, type View } from '../src/entities/session/flow'
import { BrowseCollections } from '../src/features/billing/browse-collections/BrowseCollections'
import { ReviewPayment } from '../src/features/billing/review-payment/ReviewPayment'
import { RegisterPayment } from '../src/features/billing/register-payment/RegisterPayment'
import { SendReminder } from '../src/features/billing/send-reminder/SendReminder'
import { ProofStatus } from '../src/features/billing/submit-proof/ProofStatus'
import { PaymentConfirmation } from '../src/features/billing/payment-confirmation/PaymentConfirmation'
import { ViewReceipt } from '../src/features/billing/view-receipt/ViewReceipt'
import { AdjustPayment } from '../src/features/billing/adjust-payment/AdjustPayment'
import { TenantInbox } from '../src/features/notification/notification-inbox/TenantInbox'
import { TenantHome } from '../src/areas/tenant/pages/TenantHome'
import { TenantBalance } from '../src/features/billing/tenant-balance/TenantBalance'
import { PaymentInstructions } from '../src/features/billing/payment-instructions/PaymentInstructions'
import '../src/features/billing/tenant-balance/tenant-balance.css'

const bases: Partial<Record<View, View>> = {
  A704: 'A702',
  A709: 'A707',
  A712: 'A707',
  A715: 'A714',
  A718: 'A717',
  A719: 'A714',
  A720: 'A703',
  A724: 'A723',
  A725: 'A723',
  A728: 'A711',
}

function BillingScene({ initial }: { initial: View }) {
  const [view, setView] = useState(initial)
  const [proof, setProof] = useState(
    demoProofs[initial === 'A723' || initial === 'A724' || initial === 'A725' ? 1 : 0],
  )
  const [debt, setDebt] = useState(demoDebts[0])
  const [query, setQuery] = useState('')
  const [method, setMethod] = useState('Todos')
  const [filters, setFilters] = useState({ building: 'Todos', period: 'Todos', partial: false })
  const main = bases[view] ?? view
  const flow = {
    view,
    main,
    go: setView,
    back: () => setView('A701'),
    future: () => {},
    api: { read: () => ({ session: { lease: { building: 'Los Olivos', unit: 'Dpto. 302' } } }) },
  } as unknown as Flow
  const browse = ['A701', 'A702', 'A703', 'A706', 'A717', 'A722'].includes(main)
  return (
    <FlowContext.Provider value={flow}>
      <div className="p-app p-card p-detail">
        {browse && (
          <>
            <BrowseCollections
              debt={debt}
              onDebt={setDebt}
              query={query}
              setQuery={setQuery}
              method={method}
              setMethod={setMethod}
              filters={filters}
              setFilters={setFilters}
              onReview={(item) => {
                setProof(item)
                setView(item.id === 'andres' ? 'A723' : 'A707')
              }}
              onReceipt={(item) => {
                setProof(item)
                setView('A711')
              }}
            />
            <SendReminder debt={debt} />
          </>
        )}
        {['A705', 'A721'].includes(main) && <SendReminder debt={debt} />}
        {['A707', 'A708', 'A710', 'A713', 'A723'].includes(main) && <ReviewPayment proof={proof} />}
        {['A714', 'A716', 'A726', 'A727'].includes(main) && (
          <RegisterPayment debt={debt} onDuplicate={() => setView('A710')} />
        )}
        {main === 'A711' && (
          <>
            <ViewReceipt
              person={proof.person}
              amount="S/ 1,310"
              onBack={() => setView('A717')}
              onAdjust={() => setView('A728')}
            />
            <AdjustPayment />
          </>
        )}
        {['I409', 'I410', 'I416'].includes(main) && <ProofStatus onCorrect={() => {}} />}
        {main === 'I412' && <PaymentConfirmation />}
        {main === 'I413' && (
          <ViewReceipt
            person="Titular de ejemplo"
            amount="S/ 1,310"
            onBack={() => setView('I414')}
          />
        )}
        {['I401', 'I414', 'I415', 'I417'].includes(main) && (
          <TenantBalance onSubmitProof={() => {}} />
        )}
        {['I402', 'I403'].includes(main) && <PaymentInstructions onSubmitProof={() => {}} />}
        {['I201', 'I204'].includes(main) && <TenantHome onSubmitProof={() => {}} />}
        {['I202', 'I203'].includes(main) && <TenantInbox initialRead={initial === 'I203'} />}
      </div>
    </FlowContext.Provider>
  )
}

const meta = {
  title: 'Funcionalidades/P4 Cobros de ejemplo',
  component: BillingScene,
} satisfies Meta<typeof BillingScene>
export default meta
type Story = StoryObj<typeof meta>
export const Resumen: Story = { args: { initial: 'A701' } }
export const Vencidos: Story = { args: { initial: 'A702' } }
export const Deuda: Story = { args: { initial: 'A703' } }
export const Recordatorios: Story = { args: { initial: 'A704' } }
export const RecordatorioResultado: Story = { args: { initial: 'A705' } }
export const PorRevisar: Story = { args: { initial: 'A706' } }
export const Revision: Story = { args: { initial: 'A707' } }
export const Archivo: Story = { args: { initial: 'A708' } }
export const Confirmacion: Story = { args: { initial: 'A709' } }
export const ConfirmacionResultado: Story = { args: { initial: 'A710' } }
export const Observacion: Story = { args: { initial: 'A712' } }
export const ObservacionResultado: Story = { args: { initial: 'A713' } }
export const Registro: Story = { args: { initial: 'A714' } }
export const Parcial: Story = { args: { initial: 'A715' } }
export const ParcialResultado: Story = { args: { initial: 'A716' } }
export const Pagados: Story = { args: { initial: 'A717' } }
export const Filtros: Story = { args: { initial: 'A718' } }
export const Duplicado: Story = { args: { initial: 'A719' } }
export const RecordatorioIndividual: Story = { args: { initial: 'A720' } }
export const Busqueda: Story = { args: { initial: 'A722' } }
export const RevisionYape: Story = { args: { initial: 'A723' } }
export const ConfirmacionYape: Story = { args: { initial: 'A724' } }
export const ObservacionYape: Story = { args: { initial: 'A725' } }
export const PagoCompleto: Story = { args: { initial: 'A726' } }
export const PagoCompletoResultado: Story = { args: { initial: 'A727' } }
export const Constancia: Story = { args: { initial: 'A711' } }
export const Ajuste: Story = { args: { initial: 'A728' } }
export const Inicio: Story = { args: { initial: 'I201' } }
export const Avisos: Story = { args: { initial: 'I202' } }
export const AvisosSinLeer: Story = { args: { initial: 'I203' } }
export const Actividad: Story = { args: { initial: 'I204' } }
export const Saldo: Story = { args: { initial: 'I401' } }
export const Transferencia: Story = { args: { initial: 'I402' } }
export const Billeteras: Story = { args: { initial: 'I403' } }
export const Seguimiento: Story = { args: { initial: 'I409' } }
export const Observado: Story = { args: { initial: 'I410' } }
export const Confirmado: Story = { args: { initial: 'I412' } }
export const ConstanciaInquilino: Story = { args: { initial: 'I413' } }
export const HistorialPagos: Story = { args: { initial: 'I414' } }
export const SinDeuda: Story = { args: { initial: 'I415' } }
export const ArchivoInquilino: Story = { args: { initial: 'I416' } }
export const PagoVencido: Story = { args: { initial: 'I417' } }
