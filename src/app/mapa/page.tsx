import { MapPage } from '@/areas/visitor/pages/MapPage'
import { demoListings } from '@/entities/listing/demo'

export const metadata = { title: 'Mapa de ejemplo · BH-Lisenhold' }
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ espacio?: string | string[] }>
}) {
  const { espacio } = await searchParams
  const initialListingId = demoListings.find((item) => item.id === espacio)?.id ?? ''
  return <MapPage initialListingId={initialListingId} />
}
