import { useEffect, useRef, useState } from 'react'
import { listSignInEvents, type SignInEvent } from '../api/signInEvents'

export function SignInEvents({ unitId, stayId }: { unitId: string; stayId?: string }) {
  const [events, setEvents] = useState<SignInEvent[]>([])
  const [cursor, setCursor] = useState<string | null>(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [version, setVersion] = useState(0)
  const selection = useRef(0)
  useEffect(() => {
    const controller = new AbortController()
    selection.current += 1
    setEvents([]); setCursor(null); setError(''); setBusy(true)
    listSignInEvents(unitId, stayId, undefined, controller.signal).then(page => { setEvents(page.events); setCursor(page.next_cursor) }).catch(() => { if (!controller.signal.aborted) setError('Could not load sign-in history.') }).finally(() => { if (!controller.signal.aborted) setBusy(false) })
    return () => { selection.current += 1; controller.abort() }
  }, [unitId, stayId, version])
  async function more() {
    if (!cursor || busy) return
    setBusy(true)
    const selected = selection.current
    try { const page = await listSignInEvents(unitId, stayId, cursor); if (selected === selection.current) { setEvents(old => [...old, ...page.events]); setCursor(page.next_cursor) } }
    catch { if (selected === selection.current) setError('Could not load more events.') }
    finally { if (selected === selection.current) setBusy(false) }
  }
  return <section><h3>Sign-in history</h3><p>IP addresses describe connections, not individuals.</p>
    {error && <><p role="alert">{error}</p><button type="button" onClick={() => setVersion(value => value + 1)}>Retry sign-in history</button></>}
    {busy && <p role="status">{events.length === 0 ? 'Loading sign-in history…' : 'Loading more sign-in events…'}</p>}
    {events.length === 0 && !busy && !error && <p>No sign-in events.</p>}
    <ul>{events.map(event => <li key={event.event_id}>{new Date(event.occurred_at).toLocaleString()} — {event.outcome} — {event.source_ip} — {event.stay_id ? `Stay ${event.stay_id}` : 'No stay'}</li>)}</ul>
    {cursor && <button type="button" disabled={busy} onClick={more}>Load more</button>}
  </section>
}

