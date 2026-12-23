import { requestIdentity } from './identity'

export type UnitAccess = { unit_id: string; username: string; has_password: boolean; credential_version: number; occupancy_status: 'vacant' | 'occupied'; active_stay_id: string | null; today: string }
export type StayHistory = { stay_id: string; move_out_date: string | null }[]
const prefix = (unit: string) => `/admin/units/${encodeURIComponent(unit)}`
export async function readUnitAccess(unit: string): Promise<UnitAccess> {
  const value = await requestIdentity<UnitAccess>(`${prefix(unit)}/access`)
  if (!value || value.unit_id !== unit || !Number.isSafeInteger(value.credential_version) || value.credential_version < 0 ||
      (value.occupancy_status !== 'vacant' && value.occupancy_status !== 'occupied') ||
      (value.occupancy_status === 'vacant' ? value.active_stay_id !== null : !value.active_stay_id)) throw new Error('Invalid access state')
  return value
}
export async function assignUnitPassword(unit: string, csrf: string, body: { expected_version: number; new_password: string; occupant_name?: string; move_in_date?: string }): Promise<void> {
  await requestIdentity(`${prefix(unit)}/password`, { method: 'POST', csrfToken: csrf, body })
}
export async function closeUnitStay(unit: string, stay: string, csrf: string, body: { expected_version: number; new_password: string; confirm_end: true; move_out_date?: string }): Promise<void> {
  await requestIdentity(`${prefix(unit)}/stays/${encodeURIComponent(stay)}/close`, { method: 'POST', csrfToken: csrf, body })
}
export function historyAgrees(access: UnitAccess, history: StayHistory): boolean {
  const open = history.filter(stay => stay.move_out_date === null)
  return access.occupancy_status === 'vacant' ? open.length === 0 : open.length === 1 && open[0].stay_id === access.active_stay_id
}
