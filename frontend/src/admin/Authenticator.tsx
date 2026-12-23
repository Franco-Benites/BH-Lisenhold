import { useEffect, useState } from 'react'
import { ApiError, guidance, request, type Enrollment, type FactorStatus, type Issuance } from '../api/authentication'

export function Authenticator({ csrf, initial = false, onClose }: { csrf: string; initial?: boolean; onClose?: () => void }) {
  const [status, setStatus] = useState<FactorStatus | null>(null), [pending, setPending] = useState<Enrollment | null>(null), [codes, setCodes] = useState<string[]>([]), [code, setCode] = useState(''), [authorization, setAuthorization] = useState(''), [error, setError] = useState(''), [busy, setBusy] = useState(false)
  const base = initial ? '/auth/setup/enrollments' : '/admin/authenticator/enrollments'
  async function refresh() { if (!initial) setStatus(await request<FactorStatus>('/admin/authenticator')) }
  useEffect(() => { void refresh().catch(() => setError('Unable to load authenticator status.')) }, [initial])
  async function begin() {
    setBusy(true); setError('')
    try { setPending(await request<Enrollment>(base, 'POST', {}, csrf, initial ? { Authorization: `Setup ${authorization}` } : undefined)); setAuthorization('') }
    catch (e) { setError(guidance(e)) } finally { setBusy(false) }
  }
  async function confirm() {
    if (!pending) return
    setBusy(true); setError('')
    try { const result = await request<Issuance>(`${base}/${encodeURIComponent(pending.enrollment_id)}/confirm`, 'POST', { code }, csrf); setPending(null); setCodes(result.recovery_codes); setCode(''); await refresh() }
    catch (e) { setCode(''); setError(guidance(e)); if (initial && (!(e instanceof ApiError) || e.status === 503 || e.status === 409)) { setPending(null); setError('Setup may have completed. Sign in using the new authenticator and check its status; do not repeat this confirmation.') } else if (!initial) { try { const latest = await request<FactorStatus>('/admin/authenticator'); if (status && latest.generation !== status.generation) { setPending(null); setStatus(latest); setError('The replacement was completed, but the codes were not received. Sign in with the new authenticator and start a new replacement.') } } catch { setPending(null); setError('Unable to determine whether replacement completed. Reload status before trying again.') } } }
    finally { setBusy(false) }
  }
  async function cancel() { if (!pending) return; try { await request(`${base}/${encodeURIComponent(pending.enrollment_id)}`, 'DELETE', {}, csrf); setPending(null); setCode('') } catch (e) { setError(guidance(e)) } }
  if (codes.length) return <section><p>Save these recovery codes offline. They will not be shown again.</p><ul aria-label="Recovery codes">{codes.map(value => <li key={value}>{value}</li>)}</ul><button onClick={() => { setCodes([]); onClose?.() }}>Close</button></section>
  if (pending) return <section><img src={pending.qr_image} alt="Authenticator setup QR code" /><form onSubmit={e => { e.preventDefault(); void confirm() }}><label>Authenticator code<input name="code" value={code} onChange={e => setCode(e.target.value)} autoComplete="one-time-code" required /></label><button type="submit" disabled={busy}>Confirm</button></form>{!initial && <button type="button" onClick={() => void cancel()}>Cancel</button>}{error && <p role="alert">{error}</p>}</section>
  return <section>{status && <p>Recovery codes remaining: {status.remaining_codes}</p>}{initial ? <form onSubmit={e => { e.preventDefault(); void begin() }}><label>Local setup authorization<input type="password" value={authorization} onChange={e => setAuthorization(e.target.value)} autoComplete="off" required /></label><button type="submit" disabled={busy}>Start setup</button></form> : <button type="button" onClick={() => void begin()} disabled={busy}>Replace authenticator</button>}{error && <p role="alert">{error}</p>}</section>
}
