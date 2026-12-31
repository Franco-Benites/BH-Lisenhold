export type DemoLease = {
  id: string
  name: string
  detail: string
  rent: number
  status: 0 | 1 | 2
}
export const demoLeases: DemoLease[] = [
  {
    id: 'active-example',
    name: 'Inquilino de ejemplo',
    detail: 'Inmueble de ejemplo · 101',
    rent: 120000,
    status: 0,
  },
  {
    id: 'expiring-example',
    name: 'Alquiler de ejemplo',
    detail: 'Inmueble de ejemplo · 102',
    rent: 95000,
    status: 1,
  },
  {
    id: 'closed-example',
    name: 'Estancia de ejemplo',
    detail: 'Inmueble de ejemplo · 103',
    rent: 110000,
    status: 2,
  },
  {
    id: 'active-example-2',
    name: 'Persona de ejemplo 2',
    detail: 'Inmueble de ejemplo · 201',
    rent: 95000,
    status: 0,
  },
  {
    id: 'active-example-3',
    name: 'Persona de ejemplo 3',
    detail: 'Inmueble de ejemplo · 301',
    rent: 110000,
    status: 0,
  },
  {
    id: 'active-example-4',
    name: 'Persona de ejemplo 4',
    detail: 'Inmueble de ejemplo · 401',
    rent: 130000,
    status: 0,
  },
]
