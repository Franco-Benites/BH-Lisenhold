export type ProblemKind =
  'invalid' | 'offline' | 'unauthorized' | 'forbidden' | 'conflict' | 'unavailable' | 'unknown'
export type Problem = {
  kind: ProblemKind
  message: string
  fields?: Record<string, string>
  outcome?: 'rejected' | 'uncertain'
}
export type Result<T> = { ok: true; data: T } | { ok: false; problem: Problem }
export function problemFor(status: number | null, write = false): Problem {
  if (status === null)
    return {
      kind: 'offline',
      message: 'Se perdió la conexión. Revisa tu red.',
      outcome: write ? 'uncertain' : undefined,
    }
  if (status === 400 || status === 422)
    return { kind: 'invalid', message: 'Revisa los datos e inténtalo de nuevo.' }
  if (status === 401) return { kind: 'unauthorized', message: 'Vuelve a iniciar sesión.' }
  if (status === 403)
    return { kind: 'forbidden', message: 'Este contenido ya no está disponible para tu cuenta.' }
  if (status === 409)
    return { kind: 'conflict', message: 'Los datos cambiaron. Revisa la versión actual.' }
  return {
    kind: status >= 500 ? 'unavailable' : 'unknown',
    message: 'No se pudo completar la operación.',
    outcome: write && status >= 500 ? 'uncertain' : undefined,
  }
}
