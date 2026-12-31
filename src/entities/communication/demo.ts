import type { DemoLease } from '../lease/demo'

export type DemoContact = { id: string; name: string; detail: string; leaseId?: string }

// These records are an isolated demonstration, not a directory of real people.
export const demoContacts: DemoContact[] = [
  { id: 'chat-lucia', name: 'Lucía Torres', detail: 'Los Olivos · 302' },
  {
    id: 'chat-andres',
    name: 'Andrés Soto',
    detail: 'Casa Grau · 101',
    leaseId: 'chat-andres-lease',
  },
  { id: 'chat-elena', name: 'Elena Cruz', detail: 'Inmueble de ejemplo' },
]
export const demoContactLeases: DemoLease[] = [
  {
    id: 'chat-andres-lease',
    name: 'Andrés Soto · ejemplo',
    detail: 'Casa Grau · 101 · ejemplo',
    rent: 95000,
    status: 1,
  },
]
