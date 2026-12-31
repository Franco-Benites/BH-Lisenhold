import { useState } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { FlowContext, type Flow, type View } from '../src/entities/session/flow'
import { BrowseLeases } from '../src/features/lease/browse-leases/BrowseLeases'
import { BrowseResidents } from '../src/features/resident/browse-residents/BrowseResidents'
import { SearchPortfolio } from '../src/features/portfolio/search-portfolio/SearchPortfolio'
import { demoResidents } from '../src/entities/resident/demo'
import { demoLeases } from '../src/entities/lease/demo'

function Directory({ initial }: { initial: View }) {
  const [main, setMain] = useState(initial)
  const [query, setQuery] = useState('')
  const [search, setSearch] = useState({
    query: initial === 'A204' ? 'ejemplo' : initial === 'A205' ? 'sin coincidencias' : '',
    category: 0,
  })
  const flow = {
    main,
    view: main,
    go: setMain,
    future: () => {},
    amountsHidden: false,
    api: { read: () => ({}) },
  } as unknown as Flow
  return (
    <FlowContext.Provider value={flow}>
      <div className="p-app p-card p-detail">
        {main.startsWith('A2') ? (
          <SearchPortfolio
            properties={[]}
            units={[]}
            residents={demoResidents}
            leases={demoLeases}
            search={search}
            setSearch={setSearch}
            openProperty={() => {}}
            openUnit={() => {}}
            openResident={() => {}}
            openContract={() => {}}
          />
        ) : main.startsWith('A5') ? (
          <BrowseLeases
            leases={demoLeases}
            openLease={() => {}}
            prepareRenewal={() => {}}
            openMessage={() => {}}
          />
        ) : (
          <BrowseResidents
            residents={demoResidents}
            openResident={() => {}}
            query={query}
            setQuery={setQuery}
          />
        )}
      </div>
    </FlowContext.Provider>
  )
}

const meta = {
  title: 'Funciones/Directorios de demostración',
  component: Directory,
} satisfies Meta<typeof Directory>
export default meta
type Story = StoryObj<typeof meta>
export const Alquileres: Story = { args: { initial: 'A501' } }
export const PorVencer: Story = { args: { initial: 'A512' } }
export const Inquilinos: Story = { args: { initial: 'A601' } }
export const SinAsignar: Story = { args: { initial: 'A604' } }
export const InquilinosAnteriores: Story = { args: { initial: 'A617' } }
export const BuscarPersonas: Story = { args: { initial: 'A204' } }
export const BusquedaSinResultados: Story = { args: { initial: 'A205' } }
