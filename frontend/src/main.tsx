import { createRoot } from 'react-dom/client'
import { AppShell } from './shell/AppShell'
import './shared/theme/tokens.css'

const root = document.getElementById('root')
if (!root) throw new Error('Missing application root')
createRoot(root).render(<AppShell path={window.location.pathname} />)

// The production build emits the worker at the origin root.
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    void navigator.serviceWorker.register('/service-worker.js').catch(() => {
      // The browser can continue to use the online application.
    })
  })
}
