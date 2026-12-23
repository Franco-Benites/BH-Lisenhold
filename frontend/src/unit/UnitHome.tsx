import { useEffect, useState } from 'react'
import { request } from '../api/authentication'
export function UnitHome({ onDenied }: { onDenied: () => void }) {
  const [unit, setUnit] = useState<{ username: string; greeting?: string } | null>(null)
  useEffect(() => { let active = true; void request<{ username: string; greeting?: string }>('/unit/me').then(value => { if (active) setUnit(value) }).catch(() => { if (active) { setUnit(null); onDenied() } }); return () => { active = false } }, [onDenied])
  return <section>{unit && <><h2>{unit.username}</h2>{unit.greeting && <p>Welcome, {unit.greeting}</p>}</>}</section>
}
