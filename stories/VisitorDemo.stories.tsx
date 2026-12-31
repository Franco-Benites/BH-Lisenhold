import type { Meta, StoryObj } from '@storybook/react-vite'
import { useEffect, type ReactNode } from 'react'
import { demoListings } from '../src/entities/listing/demo'
import { useVisitorPreferences } from '../src/entities/visitor/preferences'
import { BrowseCatalog } from '../src/features/listing/browse-catalog/BrowseCatalog'
import { ExploreMap } from '../src/features/listing/explore-map/ExploreMap'
import { PhotoGallery } from '../src/features/listing/photo-gallery/PhotoGallery'
import { SavedListings } from '../src/features/listing/saved-listings/SavedListings'
import { OpenQr } from '../src/features/listing/open-qr/OpenQr'
import { ReportListing } from '../src/features/listing/report-listing/ReportListing'
import { AccessibilityPreferences } from '../src/features/visitor-preferences/AccessibilityPreferences'
import type { Theme } from '../src/shared/tokens/semantic'

function VisitorStoryTheme({ theme, children }: { theme: Theme; children: ReactNode }) {
  const { preferences, ready, save } = useVisitorPreferences()
  useEffect(() => {
    if (ready && preferences.theme !== theme) save({ ...preferences, theme })
  }, [preferences, ready, save, theme])
  return children
}

function VisitorScene({
  scene,
}: {
  scene:
    | 'catalog'
    | 'search'
    | 'search-cleared'
    | 'map'
    | 'map-focused'
    | 'gallery'
    | 'gallery-empty'
    | 'saved'
    | 'qr'
    | 'invalid'
    | 'paused'
    | 'offline'
    | 'reserved'
    | 'preferences'
    | 'report'
}) {
  if (scene === 'catalog') return <BrowseCatalog />
  if (scene === 'search') return <BrowseCatalog startSearching />
  if (scene === 'search-cleared') return <BrowseCatalog startSearching initialSearchCleared />
  if (scene === 'map') return <ExploreMap />
  if (scene === 'map-focused') return <ExploreMap initialListingId="casa-grau" />
  if (scene === 'gallery') return <PhotoGallery listing={demoListings[0]} />
  if (scene === 'gallery-empty') return <PhotoGallery listing={demoListings[1]} />
  if (scene === 'saved') return <SavedListings />
  if (scene === 'qr' || scene === 'invalid')
    return <OpenQr code={scene === 'qr' ? 'catalogo-ejemplo' : 'invalido'} />
  if (scene === 'paused') return <OpenQr code="pausado-ejemplo" />
  if (scene === 'offline') return <OpenQr code="sin-conexion-ejemplo" />
  if (scene === 'reserved') return <OpenQr code="reservado-ejemplo" />
  if (scene === 'preferences') return <AccessibilityPreferences />
  return <ReportListing />
}
const meta = {
  title: 'Funcionalidades/P7 Visitante de ejemplo',
  component: VisitorScene,
  decorators: [
    (Story, context) => (
      <VisitorStoryTheme theme={context.globals.theme === 'dark' ? 'dark' : 'light'}>
        <Story />
      </VisitorStoryTheme>
    ),
  ],
} satisfies Meta<typeof VisitorScene>
export default meta
type Story = StoryObj<typeof meta>
export const Catalogo: Story = { args: { scene: 'catalog' } }
export const Busqueda: Story = { args: { scene: 'search' } }
export const BusquedaSinHistorial: Story = { args: { scene: 'search-cleared' } }
export const Mapa: Story = { args: { scene: 'map' } }
export const MapaCentrado: Story = { args: { scene: 'map-focused' } }
export const Galeria: Story = { args: { scene: 'gallery' } }
export const GaleriaSinFotos: Story = { args: { scene: 'gallery-empty' } }
export const Guardados: Story = { args: { scene: 'saved' } }
export const CodigoEjemplo: Story = { args: { scene: 'qr' } }
export const CodigoInvalido: Story = { args: { scene: 'invalid' } }
export const PublicacionPausada: Story = { args: { scene: 'paused' } }
export const SinConexion: Story = { args: { scene: 'offline' } }
export const Reservado: Story = { args: { scene: 'reserved' } }
export const Preferencias: Story = { args: { scene: 'preferences' } }
export const Reportar: Story = { args: { scene: 'report' } }
