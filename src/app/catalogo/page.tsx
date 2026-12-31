import { CatalogPage } from '@/areas/visitor/pages/CatalogPage'

export const metadata = { title: 'Catálogo de ejemplo · BH-Lisenhold' }

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ distrito?: string }>
}) {
  const { distrito } = await searchParams
  const initialDistrict =
    distrito === 'Barranco' || distrito === 'San Miguel' || distrito === 'Miraflores'
      ? distrito
      : ''
  return <CatalogPage initialDistrict={initialDistrict} />
}
