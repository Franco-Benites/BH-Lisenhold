import { createRoot } from 'react-dom/client'
import '../src/shared/styles/base.css'
import '../src/app/studio/studio.css'
import { TokenStyles } from '../src/shared/tokens/TokenStyles'
import { Studio } from '../src/app/studio/Studio'
createRoot(document.getElementById('root')!).render(
  <>
    <TokenStyles />
    <Studio />
  </>,
)
