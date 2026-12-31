import { CatalogPage } from '@/areas/visitor/pages/CatalogPage'

export const metadata = { title: 'Buscar espacios de ejemplo · BH-Lisenhold' }
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ sinHistorial?: string; elegirDistrito?: string }>
}) {
  const { sinHistorial, elegirDistrito } = await searchParams
  return (
    <CatalogPage
      startSearching
      initialSearchCleared={sinHistorial === '1'}
      initialDistrictPicker={elegirDistrito === '1'}
    />
  )
}
