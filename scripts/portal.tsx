import { createRoot } from 'react-dom/client'
import '../src/shared/styles/base.css'
import '../src/shared/styles/controls.css'
import '../src/areas/portal.css'
import { TokenStyles } from '../src/shared/tokens/TokenStyles'
import { Application } from '../src/areas/Portal'
createRoot(document.getElementById('root')!).render(
  <>
    <TokenStyles />
    <Application initial={location.hash.startsWith('#I') ? 'tenant' : 'admin'} />
  </>,
)
