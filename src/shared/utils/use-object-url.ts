import { useEffect, useState } from 'react'

/** Object URLs are scoped to the supplied blob and revoked when it changes. */
export function useObjectUrl(blob?: Blob): string | undefined {
  const [current, setCurrent] = useState<{ blob: Blob; url: string }>()
  useEffect(() => {
    if (!blob) {
      setCurrent(undefined)
      return
    }
    const url = URL.createObjectURL(blob)
    setCurrent({ blob, url })
    return () => URL.revokeObjectURL(url)
  }, [blob])
  return current && current.blob === blob ? current.url : undefined
}
