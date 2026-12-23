import { requestIdentity } from './identity'
export type UnitDevice = { device_id: string; label: string; linked_at: string }
const base = (unit: string) => `/admin/units/${encodeURIComponent(unit)}/devices`
export async function listUnitDevices(unit: string, signal?: AbortSignal) {
  const result = await requestIdentity<{ devices: UnitDevice[] }>(base(unit), { signal })
  if (!result) throw new Error('Missing device response')
  return result.devices
}
export async function signOutUnitDevice(unit: string, stay: string, device: string, csrf: string) {
  await requestIdentity(`${base(unit)}/${encodeURIComponent(device)}/sign-out`, { method: 'POST', csrfToken: csrf, body: { expected_stay_id: stay } })
}
export async function signOutAllUnitDevices(unit: string, stay: string, csrf: string) {
  await requestIdentity(`${base(unit)}/sign-out`, { method: 'POST', csrfToken: csrf, body: { expected_stay_id: stay, scope: 'all' } })
}
