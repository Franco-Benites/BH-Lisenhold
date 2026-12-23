import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react'
import { IdentityError } from '../api/identity'
import { assignUnitPassword, closeUnitStay, historyAgrees, readUnitAccess, type StayHistory, type UnitAccess } from '../api/unitAccess'

type Props = { unitId: string; csrf: string; readHistory: (unitId: string) => Promise<StayHistory>; onDefer?: () => void; onChanged?: () => void; onPending?: (pending: boolean) => void }
export function PasswordStep({ unitId, csrf, readHistory, onDefer, onChanged, onPending }: Props) {
  const [access, setAccess] = useState<UnitAccess | null>(null)
  const [password, setPassword] = useState('')
  const [name, setName] = useState('')
  const [date, setDate] = useState('')
  const [close, setClose] = useState(false)
  const [busy, setBusy] = useState(false)
  const [locked, setLocked] = useState(true)
  const [error, setError] = useState('')
  const generation = useRef(0)
  const refresh = useCallback(async () => {
    const current = generation.current
    setBusy(true); setLocked(true)
    try {
      const [state, history] = await Promise.all([readUnitAccess(unitId), readHistory(unitId)])
      if (!historyAgrees(state, history)) throw new Error('inconsistent history')
      if (current !== generation.current) return false
      setAccess(state); setPassword(''); setName(''); setDate(''); setClose(false); setError(''); setLocked(false)
      return true
    } catch { if (current === generation.current) setError('Unable to confirm the current state. Retry the reads.'); return false }
    finally { if (current === generation.current) setBusy(false) }
  }, [unitId, readHistory])
  useEffect(() => { generation.current++; setAccess(null); void refresh(); return () => { generation.current++ } }, [refresh])
  async function submit(event: FormEvent) {
    event.preventDefault(); if (!access || locked || busy) return
    const current = generation.current
    setBusy(true); setError(''); onPending?.(true)
    try {
      if (access.occupancy_status === 'occupied') {
        if (!close || !access.active_stay_id) { setError('Select end of stay.'); onPending?.(false); return }
        await closeUnitStay(unitId, access.active_stay_id, csrf, { expected_version: access.credential_version, new_password: password, confirm_end: true, ...(date ? { move_out_date: date } : {}) })
      } else {
        await assignUnitPassword(unitId, csrf, { expected_version: access.credential_version, new_password: password, ...(name.trim() ? { occupant_name: name.trim(), ...(date ? { move_in_date: date } : {}) } : {}) })
      }
      if (current === generation.current && await refresh()) onChanged?.()
    } catch (cause) {
      if (current !== generation.current) return
      if (cause instanceof IdentityError && (cause.code === 'password_reused' || cause.code === 'password_unchanged')) { setError('Choose a password that has not been used for this unit.'); onPending?.(false) }
      else if (cause instanceof IdentityError && cause.status === 422) { setError('Check the password and date.'); onPending?.(false) }
      else if (await refresh()) onChanged?.()
    } finally { if (current === generation.current) setBusy(false) }
  }
  if (!access || locked) return <section><p role="status">{error || 'Checking unit access…'}</p><button type="button" disabled={busy} onClick={() => void refresh().then(ok => { if (ok) onChanged?.() })}>Retry reads</button>{onDefer && <button type="button" disabled={busy} onClick={onDefer}>Later</button>}</section>
  return <section><h3>Unit access</h3><p>{access.username} — {access.occupancy_status === 'vacant' ? 'Vacant' : 'Occupied'}</p>
    <form onSubmit={event => void submit(event)}>
      {access.occupancy_status === 'occupied' ? <label><input type="checkbox" checked={close} onChange={event => { setClose(event.target.checked); setDate(event.target.checked ? access.today : '') }} />End stay</label> : <label>Occupant name <input value={name} onChange={event => { const value = event.target.value; setName(value); setDate(value.trim() ? (date || access.today) : '') }} /></label>}
      {(name.trim() || close) && <label>{close ? 'Departure' : 'Arrival'} <input type="date" value={date} onChange={event => setDate(event.target.value)} max={access.today} /></label>}
      <label>New password <input type="password" value={password} onChange={event => setPassword(event.target.value)} required /></label>
      <p>After confirmation: {close || !name.trim() ? 'vacant' : 'occupied'}</p>{busy && <p role="status">Saving unit access…</p>}<button disabled={busy || !password || (access.occupancy_status === 'occupied' && !close)}>Confirm</button>
      {onDefer && <button type="button" disabled={busy} onClick={onDefer}>Cancel</button>}
    </form>{error && <p role="alert">{error}</p>}</section>
}
