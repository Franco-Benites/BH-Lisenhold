import { useState } from 'react'
import { ApiError, factor, guidance, type Challenge, type Session } from '../api/authentication'
export function SecondFactor({ challenge, csrf, onSession, onRejected }: { challenge: Challenge; csrf: string; onSession: (s: Session) => void; onRejected: (notice: string, retryAt: number) => void }) {
  const [method, setMethod] = useState('totp'), [code, setCode] = useState(''), [busy, setBusy] = useState(false)
  return <form onSubmit={event => { event.preventDefault(); if (busy) return; setBusy(true); void factor(challenge.attempt_id, method, code, csrf).then(onSession).catch(error => onRejected(guidance(error), error instanceof ApiError && error.status === 429 ? Date.now() + error.retryAfter * 1000 : 0)).finally(() => { setCode(''); setBusy(false) }) }}><label>Method<select name="method" value={method} onChange={e => setMethod(e.target.value)}><option value="totp">Authenticator code</option><option value="recovery">Recovery code</option></select></label><label>Code<input name="code" value={code} onChange={e => setCode(e.target.value)} autoComplete="one-time-code" required /></label><button type="submit" disabled={busy}>Verify</button></form>
}
