export type ResidentDraft = { name: string; document: string; phone: string; email: string }
export type DemoResident = ResidentDraft & {
  id: string
  status: 'active' | 'unassigned' | 'previous'
  detail: string
}

export const demoResidents: DemoResident[] = [
  {
    id: 'active-example',
    name: 'Inquilino de ejemplo',
    document: '',
    phone: '',
    email: '',
    status: 'active',
    detail: 'Inmueble de ejemplo · 101',
  },
  {
    id: 'unassigned-example',
    name: 'Persona de ejemplo',
    document: '',
    phone: '',
    email: '',
    status: 'unassigned',
    detail: 'Sin asignar',
  },
  {
    id: 'previous-example',
    name: 'Estancia de ejemplo',
    document: '',
    phone: '',
    email: '',
    status: 'previous',
    detail: 'Inmueble de ejemplo · 103',
  },
  {
    id: 'active-example-2',
    name: 'Persona de ejemplo 2',
    document: '',
    phone: '',
    email: '',
    status: 'active',
    detail: 'Inmueble de ejemplo · 201',
  },
  {
    id: 'active-example-3',
    name: 'Persona de ejemplo 3',
    document: '',
    phone: '',
    email: '',
    status: 'active',
    detail: 'Inmueble de ejemplo · 301',
  },
  {
    id: 'active-example-4',
    name: 'Persona de ejemplo 4',
    document: '',
    phone: '',
    email: '',
    status: 'active',
    detail: 'Inmueble de ejemplo · 401',
  },
]
