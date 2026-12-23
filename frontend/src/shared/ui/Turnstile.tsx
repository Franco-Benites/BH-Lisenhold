import { useEffect, useRef, useState } from 'react'

type Widget = { ready: (callback: () => void) => void; render: (element: HTMLElement, options: Record<string, unknown>) => string; reset: (id: string) => void; remove: (id: string) => void }
declare global { interface Window { turnstile?: Widget } }
let load: Promise<Widget> | undefined
function widget(): Promise<Widget> {
  if (window.turnstile) return Promise.resolve(window.turnstile)
  if (!load) load = new Promise<Widget>((resolve, reject) => {
    const script = document.createElement('script')
    script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit'
    script.async = true
    script.onload = () => window.turnstile ? window.turnstile.ready(() => resolve(window.turnstile!)) : reject(new Error('Widget unavailable'))
    script.onerror = () => reject(new Error('Widget unavailable'))
    document.head.appendChild(script)
  }).catch(error => { load = undefined; throw error })
  return load!
}
export function Turnstile({ role, onToken, onFailure, resetKey }: { role: 'admin' | 'unit'; onToken: (token: string) => void; onFailure: () => void; resetKey: number }) {
  const element = useRef<HTMLDivElement>(null)
  const callbacks = useRef({ onToken, onFailure }); callbacks.current = { onToken, onFailure }
  const instance = useRef<{ api: Widget; id: string } | null>(null)
  const [loadAttempt, setLoadAttempt] = useState(0)
  useEffect(() => {
    let active = true
    void widget().then(api => { if (active && element.current) instance.current = { api, id: api.render(element.current, { sitekey: import.meta.env.VITE_TURNSTILE_SITE_KEY, action: `${role}_sign_in`, appearance: 'always', callback: (token: string) => callbacks.current.onToken(token), 'error-callback': () => callbacks.current.onFailure(), 'timeout-callback': () => callbacks.current.onFailure(), 'expired-callback': () => callbacks.current.onFailure() }) } }).catch(() => callbacks.current.onFailure())
    return () => { active = false; if (instance.current) instance.current.api.remove(instance.current.id); instance.current = null }
  }, [role, loadAttempt])
  useEffect(() => { if (!resetKey) return; if (instance.current) instance.current.api.reset(instance.current.id); else setLoadAttempt(value => value + 1) }, [resetKey])
  return <div ref={element} aria-label="Verification" />
}

