import { requestIdentity } from './identity'
export type SignInEvent = { event_id: string; stay_id: string | null; occurred_at: string; source_ip: string; outcome: string }
export type SignInEventPage = { events: SignInEvent[]; next_cursor: string | null }
export async function listSignInEvents(unit: string, stay?: string, cursor?: string, signal?: AbortSignal) {
  const query = new URLSearchParams()
  if (stay) query.set('stay_id', stay)
  if (cursor) query.set('cursor', cursor)
  const result = await requestIdentity<SignInEventPage>(`/admin/units/${encodeURIComponent(unit)}/sign-in-events${query.size ? `?${query}` : ''}`, { signal })
  if (!result) throw new Error('Missing event response')
  return result
}
