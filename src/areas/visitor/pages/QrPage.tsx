'use client'

import { useRouter } from 'next/navigation'
import { queueCatalogSearch } from '../../../entities/listing/search-handoff'
import { OpenQr } from '../../../features/listing/open-qr/OpenQr'

export function QrPage({ code }: { code: string }) {
  const router = useRouter()
  return (
    <OpenQr
      code={code}
      onSearch={(query) => {
        queueCatalogSearch(query)
        router.push('/catalogo')
      }}
    />
  )
}
