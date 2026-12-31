import { QrPage } from '@/areas/visitor/pages/QrPage'

export default async function Page({ params }: { params: Promise<{ codigo: string }> }) {
  const { codigo } = await params
  return <QrPage code={codigo} />
}
