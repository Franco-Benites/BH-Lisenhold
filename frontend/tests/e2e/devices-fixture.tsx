import { createRoot } from 'react-dom/client'
import { UnitDevices } from '../../src/admin/UnitDevices'
import { SignInEvents } from '../../src/admin/SignInEvents'

createRoot(document.getElementById('root')!).render(<>
  <UnitDevices unitId="unit-101" stayId="stay-101" csrf="synthetic-csrf" onRefresh={() => {}} />
  <SignInEvents unitId="unit-101" />
</>)
