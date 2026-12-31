export type DemoListing = {
  id: string
  name: string
  kind: string
  district: string
  rentCents: number
  entryCents: number
  area: number
  bedrooms: number
  bathrooms?: number
  bathroom: string
  amenities: string[]
  photo?: string
  exampleCosts?: {
    firstMonthCents: number
    guaranteeCents: number
    services: string[]
  }
  exampleTerms?: { label: string; value: string }[]
}

export type PublicationSource = Pick<
  DemoListing,
  'id' | 'name' | 'kind' | 'district' | 'rentCents' | 'area' | 'bedrooms' | 'bathroom'
> & { number: string; bathrooms: number }

export const demoListings: DemoListing[] = [
  {
    id: 'casa-grau',
    name: 'Casa Grau',
    kind: 'Departamento',
    district: 'Barranco',
    rentCents: 180000,
    entryCents: 360000,
    area: 68,
    bedrooms: 2,
    bathroom: 'Privado',
    amenities: ['Amoblado', 'Cocina propia', 'Balcón', 'Ascensor'],
    photo: '/casa-grau/sala.webp',
    exampleCosts: {
      firstMonthCents: 180000,
      guaranteeCents: 180000,
      services: ['Agua compartida', 'Luz individual'],
    },
    exampleTerms: [
      { label: 'Plazo inicial', value: '12 meses' },
      { label: 'Adelanto', value: '1 mes' },
      { label: 'Garantía', value: '1 mes' },
      { label: 'Pago mensual', value: 'Día 5' },
    ],
  },
  {
    id: 'minidepa',
    name: 'Minidepa de ejemplo',
    kind: 'Minidepa',
    district: 'San Miguel',
    rentCents: 125000,
    entryCents: 250000,
    area: 38,
    bedrooms: 1,
    bathroom: 'Privado',
    amenities: ['Amoblado', 'Internet incluido', 'Cocina propia'],
    exampleCosts: {
      firstMonthCents: 125000,
      guaranteeCents: 125000,
      services: ['Luz por consumo', 'Agua compartida'],
    },
  },
  {
    id: 'habitacion',
    name: 'Habitación de ejemplo',
    kind: 'Habitación',
    district: 'San Miguel',
    rentCents: 75000,
    entryCents: 150000,
    area: 16,
    bedrooms: 1,
    bathroom: 'Compartido',
    amenities: ['Amoblado', 'Internet incluido'],
    exampleCosts: {
      firstMonthCents: 75000,
      guaranteeCents: 75000,
      services: ['Internet incluido', 'Baño compartido'],
    },
  },
]
