import { useCallback, useEffect, useRef, useState } from 'react'
import { currentSession, request, type Session } from '../api/authentication'

export function useSession(role: 'admin' | 'unit') {
  const [session, setSession] = useState<Session | null>(null), [checking, setChecking] = useState(true), [visible, setVisible] = useState(true)
  const ref = useRef<Session | null>(null), revision = useRef(0)
  const commit = useCallback((value: Session | null) => { ref.current = value; setSession(value) }, [])
  const accept = useCallback((value: Session | null) => { revision.current++; commit(value); setChecking(false); setVisible(document.visibilityState !== 'hidden') }, [commit])
  const revalidate = useCallback(async () => {
    const current = ++revision.current; setVisible(false)
    try { const value = await currentSession(); if (current === revision.current) commit(value.role === role ? value : null) } catch { if (current === revision.current) commit(null) }
    finally { if (current === revision.current) { setChecking(false); setVisible(true) } }
  }, [commit, role])
  useEffect(() => { void revalidate(); const visibility = () => { if (document.visibilityState === 'hidden') { revision.current++; setVisible(false) } else void revalidate() }; const online = () => void revalidate(); document.addEventListener('visibilitychange', visibility); window.addEventListener('online', online); window.addEventListener('pageshow', online); return () => { revision.current++; document.removeEventListener('visibilitychange', visibility); window.removeEventListener('online', online); window.removeEventListener('pageshow', online) } }, [revalidate])
  useEffect(() => { if (!session || session.role !== 'admin' || !session.idle_expires_at) return; const remaining = Date.parse(session.idle_expires_at) - Date.parse(session.server_time ?? new Date().toISOString()); const timer = window.setTimeout(() => { accept(null) }, Math.max(0, remaining)); return () => clearTimeout(timer) }, [session, accept])
  useEffect(() => { if (typeof BroadcastChannel === 'undefined') return; const channel = new BroadcastChannel('identity-session'); channel.onmessage = event => { const data = event.data as { csrf: string; session?: Session; signedOut?: boolean }; if (data.csrf && data.csrf === ref.current?.csrf_token) { if (data.signedOut) accept(null); else if (data.session) accept(data.session) } }; return () => channel.close() }, [accept])
  const activity = useCallback(async () => { const current = ref.current; if (!current || current.role !== 'admin') return; try { const deadline = await request<Pick<Session, 'idle_expires_at' | 'server_time'>>('/admin/session/activity', 'POST', {}, current.csrf_token); if (ref.current !== current) return; const updated = { ...current, ...deadline }; accept(updated); if (typeof BroadcastChannel !== 'undefined') { const channel = new BroadcastChannel('identity-session'); channel.postMessage({ csrf: current.csrf_token, session: updated }); channel.close() } } catch { accept(null) } }, [accept])
  const logout = useCallback(async () => { const current = ref.current; accept(null); if (!current) return; if (typeof BroadcastChannel !== 'undefined') { const channel = new BroadcastChannel('identity-session'); channel.postMessage({ csrf: current.csrf_token, signedOut: true }); channel.close() } try { await request('/auth/sign-out', 'POST', {}, current.csrf_token) } catch { /* Keep private content concealed. */ } }, [accept])
  return { session: visible ? session : null, checking: checking || !visible, accept, logout, activity }
}
