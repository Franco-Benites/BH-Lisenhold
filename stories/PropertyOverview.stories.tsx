import { useState } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { FlowContext, type Flow, type View } from '../src/entities/session/flow'
import type { DemoProperty } from '../src/entities/property/demo'
import type { DemoUnit } from '../src/entities/unit/demo'
import {
  BrowseProperties,
  type PropertyFilters,
} from '../src/features/property/browse-properties/BrowseProperties'
import { PropertyDetail } from '../src/features/property/browse-properties/PropertyDetail'

const property: DemoProperty = {
  id: 'example',
  name: 'Inmueble de ejemplo',
  type: 'Casa',
  district: 'Lima',
  address: 'Dirección de ejemplo',
  archived: false,
}
const unit: DemoUnit = {
  id: 'example-unit',
  propertyId: property.id,
  number: '101',
  type: 'Habitación',
  floor: '1',
  area: 20,
  bedrooms: 1,
  bathrooms: 1,
  furnished: false,
  electricity: false,
  sharedWater: false,
  rentCents: 0,
  depositCents: 0,
  available: true,
  blocked: false,
  availableBeforeBlock: true,
  photos: [],
}
function PropertyExample({ initial, withCover = false }: { initial: View; withCover?: boolean }) {
  const [view, setView] = useState(initial)
  const [exampleProperty] = useState<DemoProperty>(() => {
    if (!withCover) return property
    const bytes = Uint8Array.from(
      atob(
        'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+a7xkAAAAASUVORK5CYII=',
      ),
      (character) => character.charCodeAt(0),
    )
    return { ...property, photo: new File([bytes], 'portada-ejemplo.png', { type: 'image/png' }) }
  })
  const [filters, setFilters] = useState<PropertyFilters>({
    query: '',
    district: '',
    availability: initial === 'A302' ? 'available' : 'all',
  })
  const flow = {
    view,
    go: setView,
    back: () => {},
    future: () => {},
    api: { read: () => ({}) },
  } as unknown as Flow
  return (
    <FlowContext.Provider value={flow}>
      <div className="p-app p-card p-detail">
        {view === 'A304' ? (
          <PropertyDetail
            property={exampleProperty}
            units={[unit]}
            addUnit={() => {}}
            openArchive={() => {}}
            openUnit={() => {}}
            openHistory={() => {}}
          />
        ) : (
          <BrowseProperties
            properties={[exampleProperty]}
            archivedProperties={[
              { ...property, id: 'archived-example', name: 'Inmueble archivado', archived: true },
            ]}
            units={[unit]}
            filters={filters}
            setFilters={setFilters}
            openProperty={() => setView('A304')}
          />
        )}
      </div>
    </FlowContext.Provider>
  )
}
const meta = { title: 'Funciones/Cartera de inmuebles', component: PropertyExample } satisfies Meta<
  typeof PropertyExample
>
export default meta
type Story = StoryObj<typeof meta>
export const Directorio: Story = { args: { initial: 'A301' } }
export const ConPortada: Story = { args: { initial: 'A301', withCover: true } }
export const ConVacantes: Story = { args: { initial: 'A302' } }
export const Filtro: Story = { args: { initial: 'A303' } }
export const Ficha: Story = { args: { initial: 'A304' } }
export const FichaConPortada: Story = { args: { initial: 'A304', withCover: true } }
