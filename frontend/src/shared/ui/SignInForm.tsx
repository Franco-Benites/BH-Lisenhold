import { useEffect, useRef, useState } from 'react'
import { ApiError, context, guidance, signIn, type Challenge, type Session } from '../../api/authentication'
import { Turnstile } from './Turnstile'
import { SignInHelp } from '../../unit/SignInHelp'

export function SignInForm({ role, onSession, onChallenge, notice, retryAt = 0 }: { role: 'admin' | 'unit'; onSession: (s: Session) => void; onChallenge: (c: Challenge, csrf: string) => void; notice?: string; retryAt?: number }) {
  const [identifier, setIdentifier] = useState(''), [password, setPassword] = useState(''), [token, setToken] = useState(''), [csrf, setCsrf] = useState(''), [error, setError] = useState(notice ?? ''), [reset, setReset] = useState(0), [blockedUntil, setBlockedUntil] = useState(retryAt), [busy, setBusy] = useState(false)
  const retryPending = useRef(false)
  useEffect(() => { void context().then(v => setCsrf(v.csrf_token)).catch(() => setError('The service is temporarily unavailable. Please try again.')) }, [])
  async function submit() {
    if (busy || Date.now() < blockedUntil) return
    if (!token) { setError('Verification is temporarily unavailable. Please try again.'); return }
    setBusy(true)
    try {
      const result = await signIn(role, identifier, password, token, csrf)
      setPassword(''); setToken('')
      if ('attempt_id' in result) onChallenge(result, csrf); else onSession(result)
    } catch (e) {
      setError(guidance(e)); if (e instanceof ApiError && e.status === 429) setBlockedUntil(Date.now() + e.retryAfter * 1000)
      if (!(e instanceof ApiError) || (e.status !== 503 && e.status !== 429 && e.code !== 'verification_failed')) setPassword('')
      setToken(''); setReset(v => v + 1)
    } finally { setBusy(false) }
  }
  useEffect(() => { if (token && retryPending.current) { retryPending.current = false; void submit() } }, [token])
  return <form onSubmit={event => { event.preventDefault(); void submit() }}><label>{role === 'admin' ? 'Email' : 'Username'}<input name={role === 'admin' ? 'email' : 'username'} value={identifier} onChange={e => setIdentifier(e.target.value)} autoComplete="username" required /></label><label>Password<input name="password" type="password" value={password} onChange={e => setPassword(e.target.value)} autoComplete="current-password" required /></label><Turnstile role={role} onToken={setToken} onFailure={() => { retryPending.current = false; setToken(''); setError('Verification is temporarily unavailable. Please try again.') }} resetKey={reset} />{error && <p role="alert">{error}</p>}<button type="submit" disabled={busy}>Sign in</button>{error && <button type="button" onClick={() => { if (!token) { retryPending.current = true; setReset(v => v + 1); return } void submit() }}>Try again</button>}{role === 'unit' && <SignInHelp />}</form>
}

