import { useEffect, useRef, useState } from 'react'
import { listUnitDevices, signOutAllUnitDevices, signOutUnitDevice, type UnitDevice } from '../api/unitDevices'

export function UnitDevices({ unitId, stayId, csrf, onRefresh }: { unitId: string; stayId: string | null; csrf: string; onRefresh: () => void }) {
  const [devices, setDevices] = useState<UnitDevice[]>([])
  const [target, setTarget] = useState<string | null>(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [loading, setLoading] = useState(true)
  const [version, setVersion] = useState(0)
  const selection = useRef(0)
  const trigger = useRef<HTMLButtonElement | null>(null)
  const confirmButton = useRef<HTMLButtonElement | null>(null)
  const heading = useRef<HTMLHeadingElement | null>(null)
  const returnFocus = useRef(false)
  useEffect(() => { if (target) confirmButton.current?.focus() }, [target])
  useEffect(() => { if (!target && returnFocus.current) { returnFocus.current = false; heading.current?.focus() } }, [target])
  function choose(value: string, button: HTMLButtonElement) { trigger.current = button; setTarget(value) }
  function cancel() { setTarget(null); trigger.current?.focus() }
  useEffect(() => {
    const controller = new AbortController()
    selection.current += 1
    setDevices([]); setTarget(null); setError(''); setBusy(false); setLoading(true)
    listUnitDevices(unitId, controller.signal).then(setDevices).catch(() => { if (!controller.signal.aborted) setError('Could not load devices.') }).finally(() => { if (!controller.signal.aborted) setLoading(false) })
    return () => { selection.current += 1; controller.abort() }
  }, [unitId, stayId, version])
  async function confirm() {
    if (!target || !stayId || busy) return
    setBusy(true); setError('')
    const selected = selection.current
    try {
      if (target === 'all') await signOutAllUnitDevices(unitId, stayId, csrf)
      else await signOutUnitDevice(unitId, stayId, target, csrf)
      if (selected === selection.current) { returnFocus.current = true; setTarget(null); setVersion(v => v + 1); onRefresh() }
    } catch { if (selected === selection.current) { setTarget(null); setError('Could not sign out devices. Refresh the unit and try again.'); onRefresh() } }
    finally { if (selected === selection.current) setBusy(false) }
  }
  return <section><h3 ref={heading} tabIndex={-1}>Signed-in devices</h3>{error && <><p role="alert">{error}</p><button type="button" onClick={() => setVersion(v => v + 1)}>Retry devices</button></>}
    {loading ? <p role="status">Loading devices…</p> : !error && devices.length === 0 ? <p>No signed-in devices.</p> : <ul>{devices.map(d => <li key={d.device_id}>
      {d.label} — {new Date(d.linked_at).toLocaleString()} — {d.device_id}
      <button type="button" disabled={busy || !stayId} onClick={event => choose(d.device_id, event.currentTarget)}>Sign out device</button>
    </li>)}</ul>}
    <button type="button" disabled={busy || !stayId || devices.length === 0} onClick={event => choose('all', event.currentTarget)}>Sign out all devices</button>
    {target && <div role="alert"><p>{target === 'all' ? 'Sign out all devices for this stay?' : 'Sign out this device?'}</p>
      {busy && <p role="status">{target === 'all' ? 'Signing out all devices…' : 'Signing out device…'}</p>}<button ref={confirmButton} type="button" disabled={busy} onClick={confirm}>Confirm</button><button type="button" disabled={busy} onClick={cancel}>Cancel</button></div>}
  </section>
}

