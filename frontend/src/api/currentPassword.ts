import { requestIdentity } from './identity'
export async function revealCurrentPassword(unitId: string, version: number, csrf: string, signal?: AbortSignal): Promise<string> {
 const value = await requestIdentity<{unit_id:string; password:string}>(`/admin/units/${encodeURIComponent(unitId)}/password/reveal`, {method:'POST', csrfToken:csrf, body:{expected_version:version}, signal})
 if (!value || value.unit_id !== unitId || typeof value.password !== 'string' || !value.password) throw new Error('Invalid response')
 return value.password
}
