import { createRoot } from 'react-dom/client'
import { PasswordStep } from '../../src/admin/PasswordStep'
import type { StayHistory } from '../../src/api/unitAccess'
const readHistory = async (): Promise<StayHistory> => {
  const response = await fetch('/fixture/history', { cache: 'no-store' })
  if (!response.ok) throw new Error('history unavailable')
  return response.json() as Promise<StayHistory>
}
createRoot(document.getElementById('root')!).render(<PasswordStep unitId="unit-101" csrf="synthetic-csrf" readHistory={readHistory} />)
