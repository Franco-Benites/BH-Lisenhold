import { useCallback, useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { AppShell } from './shell/AppShell'
import { context, type Challenge } from './api/authentication'
import { SignInForm } from './shared/ui/SignInForm'
import { SecondFactor } from './admin/SecondFactor'
import { Authenticator } from './admin/Authenticator'
import { IdentityPanel } from './admin/IdentityPanel'
import { UnitHome } from './unit/UnitHome'
import { PublicListingPage } from './catalog/Listing'
import { useSession } from './pwa/session'
import './shared/theme/tokens.css'

function PrivateArea({ role }: { role: 'admin' | 'unit' }) {
  const { session, checking, accept, logout, activity } = useSession(role)
  const deny = useCallback(() => accept(null), [accept])
  const [challenge, setChallenge] = useState<{ challenge: Challenge; csrf: string } | null>(null), [notice, setNotice] = useState(''), [retryAt, setRetryAt] = useState(0)
  if (checking) return <p>Checking session…</p>
  if (session) return <><button onClick={() => void logout()}>Sign out</button>{role === 'admin' ? <IdentityPanel csrf={session.csrf_token} onUnitSelected={() => { void activity() }} /> : <UnitHome onDenied={deny} />}</>
  if (challenge) return <SecondFactor challenge={challenge.challenge} csrf={challenge.csrf} onSession={value => { setChallenge(null); accept(value) }} onRejected={(value, until) => { setChallenge(null); setNotice(value); setRetryAt(until) }} />
  return <SignInForm role={role} onSession={accept} onChallenge={(value, csrf) => setChallenge({ challenge: value, csrf })} notice={notice} retryAt={retryAt} />
}
function Setup() {
  const [csrf, setCsrf] = useState('')
  useEffect(() => { void context().then(value => setCsrf(value.csrf_token)).catch(() => {}) }, [])
  return csrf ? <Authenticator csrf={csrf} initial onClose={() => { window.location.href = '/admin' }} /> : <p>Checking setup context…</p>
}
const path = window.location.pathname
const listingPath = path.match(/^\/l\/([^/]+)\/?$/)
let listingPublicId = ''
if (listingPath) {
  try { listingPublicId = decodeURIComponent(listingPath[1]) } catch { listingPublicId = '' }
}
const root = document.getElementById('root')
if (!root) throw new Error('Missing application root')
createRoot(root).render(<>{path === '/admin/setup' ? <header><h1>Administrator setup</h1></header> : <AppShell path={path} />}<main className="mx-auto max-w-4xl px-5">{path === '/admin/setup' ? <Setup /> : /^\/admin\/?$/.test(path) ? <PrivateArea role="admin" /> : /^\/unit\/?$/.test(path) ? <PrivateArea role="unit" /> : listingPublicId ? <PublicListingPage key={listingPublicId} publicId={listingPublicId} /> : null}</main></>)
if (import.meta.env.PROD && 'serviceWorker' in navigator) window.addEventListener('load', () => { void navigator.serviceWorker.register('/service-worker.js').catch(() => {}) })
