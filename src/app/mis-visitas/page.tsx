import { VisitsPage } from '@/areas/visitor/pages/VisitsPage'

export const metadata = { title: 'Visitas de ejemplo · BH-Lisenhold' }
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ vista?: string }>
}) {
  const { vista } = await searchParams
  const initialView =
    vista === 'solicitud' ? 'pending' : vista === 'videollamada' ? 'video' : 'list'
  return <VisitsPage initialView={initialView} />
}
