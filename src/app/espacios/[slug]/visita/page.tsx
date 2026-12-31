import { VisitPage } from '@/areas/visitor/pages/VisitPage'

export const metadata = { title: 'Visita de ejemplo · BH-Lisenhold' }
export default async function Page({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  return <VisitPage id={slug} />
}
