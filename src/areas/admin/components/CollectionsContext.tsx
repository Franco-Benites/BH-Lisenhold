import { usePrivate } from '../../../entities/session/flow'
import {
  demoDebts,
  demoProofs,
  formatDemoMoney,
  type DemoDebt,
  type DemoProof,
} from '../../../entities/billing/demo'
import { Avatar, Button, ListRow, Notice } from '../../../shared/ui'

export function CollectionsContext({
  selectedProof,
  onReview,
  onDebt,
}: {
  selectedProof: DemoProof
  onReview: (proof: DemoProof) => void
  onDebt: (debt: DemoDebt) => void
}) {
  const { main, go } = usePrivate()
  if (['A706', 'A707', 'A708', 'A710', 'A713', 'A723'].includes(main)) {
    return (
      <aside className="p-context p-card p-flow p4-context" aria-label="Cobros de ejemplo">
        <Notice icon="info">Comprobantes y deudas de ejemplo.</Notice>
        <h2>Por revisar · ejemplos</h2>
        {demoProofs.map((proof) => (
          <ListRow
            key={proof.id}
            leadingMedia={<Avatar name={proof.person} />}
            title={proof.person}
            detail={proof.place}
            end={formatDemoMoney(proof.amountCents)}
            selected={main !== 'A706' && proof.id === selectedProof.id}
            onOpen={() => onReview(proof)}
          />
        ))}
        <h2>Vencidos · ejemplos</h2>
        {demoDebts.map((debt) => (
          <ListRow
            key={debt.name}
            leading="user"
            title={debt.name}
            detail={debt.place}
            end={formatDemoMoney(debt.amountCents)}
            onOpen={() => onDebt(debt)}
          />
        ))}
        <Button full variant="soft" onClick={() => go('A701')}>
          Ver todos los cobros
        </Button>
      </aside>
    )
  }
  return (
    <aside className="p-context p-card p-flow p4-context" aria-label="Cobros de ejemplo">
      <div className="p2-dashboard-hero">
        <span>Julio de 2026 · ejemplo</span>
        <strong>Cobros del mes</strong>
        <span>3 inmuebles · 12 alquileres de ejemplo</span>
      </div>
      <ListRow
        leading="payments"
        title="Resumen del mes"
        selected={main === 'A701'}
        onOpen={() => go('A701')}
      />
      <ListRow
        leading="file"
        title="Por revisar"
        selected={['A706', 'A707', 'A708', 'A723', 'A713'].includes(main)}
        onOpen={() => go('A706')}
      />
      <ListRow
        leading="clock"
        title="Vencidos"
        selected={main === 'A702' || main === 'A703'}
        onOpen={() => go('A702')}
      />
      <ListRow
        leading="circleCheck"
        title="Pagados"
        selected={main === 'A717'}
        onOpen={() => go('A717')}
      />
      <Button full variant="soft" onClick={() => go('A706')}>
        Ver comprobantes
      </Button>
    </aside>
  )
}
