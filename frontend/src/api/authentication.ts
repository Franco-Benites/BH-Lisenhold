export type Session = { role: 'admin' | 'unit'; csrf_token: string; username?: string; greeting?: string; idle_expires_at?: string; server_time?: string }
export type Challenge = { attempt_id: string; expires_at: string; next: 'second_factor' }
export type Enrollment = { enrollment_id: string; expires_at: string; qr_image: string }
export type Issuance = { generation: number; recovery_codes: string[] }
export type FactorStatus = { generation: number; remaining_codes: number }

export class ApiError extends Error {
  constructor(public status: number, public code: string, public retryAfter: number) { super(code) }
}
export async function request<T>(path: string, method = 'GET', body?: unknown, csrf?: string, extra?: Record<string, string>): Promise<T> {
  const response = await fetch(`/api/v1${path}`, { method, credentials: 'same-origin', cache: 'no-store', headers: { ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}), ...(csrf ? { 'X-CSRF-Token': csrf } : {}), ...extra }, ...(body !== undefined ? { body: JSON.stringify(body) } : {}) })
  if (!response.ok) {
    const data = await response.json().catch(() => ({})) as { code?: string }
    throw new ApiError(response.status, data.code ?? 'unavailable', Number(response.headers.get('Retry-After')) || 0)
  }
  return response.status === 204 ? undefined as T : response.json() as Promise<T>
}
export const context = () => request<{ csrf_token: string }>('/auth/context')
export const currentSession = () => request<Session>('/auth/session')
export const signIn = (role: 'admin' | 'unit', identifier: string, password: string, token: string, csrf: string) => request<Session | Challenge>(`/auth/${role}/sign-in`, 'POST', { [role === 'admin' ? 'email' : 'username']: identifier, password, turnstile_token: token }, csrf)
export const factor = (attempt_id: string, method: string, code: string, csrf: string) => request<Session>('/auth/admin/factor', 'POST', { attempt_id, method, code }, csrf)
export function guidance(error: unknown): string {
  if (error instanceof ApiError) {
    if (error.status === 429) return `Please try again in ${error.retryAfter} seconds.`
    if (error.status === 503) return 'The service is temporarily unavailable. Please try again.'
    if (error.code === 'unit_vacant') return 'Ves al inquilino? No? ok, chau'
  }
  return 'Unable to complete the request. Please try again.'
}
