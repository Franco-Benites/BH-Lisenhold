export type DemoProof = {
  id: 'lucia' | 'andres'
  person: string
  place: string
  amountCents: number
  method: string
  reference: string
  period: string
  partial: boolean
}

export const demoProofs: DemoProof[] = [
  {
    id: 'lucia',
    person: 'Lucía Torres',
    place: 'Los Olivos · Dpto. 302',
    amountCents: 131000,
    method: 'Transferencia',
    reference: 'Comprobante de ejemplo',
    period: 'Julio 2026',
    partial: false,
  },
  {
    id: 'andres',
    person: 'Andrés Soto',
    place: 'Casa Grau · 101',
    amountCents: 95000,
    method: 'Yape',
    reference: 'Comprobante de ejemplo',
    period: 'Julio 2026',
    partial: true,
  },
]

export const formatDemoMoney = (cents: number) => `S/ ${(cents / 100).toLocaleString('es-PE')}`

export type DemoDebt = {
  name: string
  place: string
  amountCents: number
  rentCents: number
  partialCents: number
  remainingCents: number
}
export const demoDebts: DemoDebt[] = [
  {
    name: 'Elena Cruz',
    place: 'Los Olivos · 201',
    amountCents: 110000,
    rentCents: 100000,
    partialCents: 60000,
    remainingCents: 50000,
  },
  {
    name: 'Mateo Díaz',
    place: 'Las Palmeras · 202',
    amountCents: 130000,
    rentCents: 120000,
    partialCents: 70000,
    remainingCents: 60000,
  },
]
