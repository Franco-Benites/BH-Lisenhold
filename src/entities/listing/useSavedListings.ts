'use client'

import { useCallback, useEffect, useState } from 'react'
import { demoListings } from './demo'

const key = 'bh.visitor.saved-examples'
const eventName = 'bh-saved-examples'
const allowed = new Set(demoListings.map((item) => item.id))

function read(): string[] {
  const raw: unknown = JSON.parse(localStorage.getItem(key) ?? '[]')
  return Array.isArray(raw)
    ? raw.filter((id): id is string => typeof id === 'string' && allowed.has(id))
    : []
}

export function useSavedListings(enabled = true) {
  const [ids, setIds] = useState<string[]>([])
  const [error, setError] = useState('')
  useEffect(() => {
    if (!enabled) return
    const refresh = () => {
      try {
        setIds(read())
        setError('')
      } catch {
        setError('No se pudieron leer los guardados en este dispositivo.')
      }
    }
    refresh()
    window.addEventListener('storage', refresh)
    window.addEventListener(eventName, refresh)
    return () => {
      window.removeEventListener('storage', refresh)
      window.removeEventListener(eventName, refresh)
    }
  }, [enabled])
  const update = useCallback(
    (next: string[]) => {
      if (!enabled) return false
      try {
        localStorage.setItem(key, JSON.stringify(next.filter((id) => allowed.has(id))))
        window.dispatchEvent(new Event(eventName))
        return true
      } catch {
        setError('No se pudieron actualizar los guardados en este dispositivo.')
        return false
      }
    },
    [enabled],
  )
  const toggle = (id: string) =>
    update(ids.includes(id) ? ids.filter((item) => item !== id) : [...ids, id])
  return { ids, error, toggle, update }
}
