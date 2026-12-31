const soles = new Intl.NumberFormat('es-PE', {
  style: 'currency',
  currency: 'PEN',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
})
export function parseCents(value: string): number {
  const match = /^(\d+)(?:[.,](\d{1,2}))?$/.exec(value)
  if (!match) throw new RangeError('Ingresa un importe válido.')
  const amount = BigInt(match[1]) * 100n + BigInt((match[2] ?? '').padEnd(2, '0'))
  if (amount > BigInt(Number.MAX_SAFE_INTEGER))
    throw new RangeError('El importe es demasiado alto.')
  return Number(amount)
}
export function inputAmount(cents: number): string {
  if (!Number.isSafeInteger(cents) || cents < 0)
    throw new RangeError('Se esperan céntimos enteros.')
  return `${Math.floor(cents / 100)}.${String(cents % 100).padStart(2, '0')}`
}
/** Entrada en céntimos. Los importes ausentes conservan su significado. */
export function money(cents: number | null) {
  if (cents === null) return 'Sin información'
  if (!Number.isSafeInteger(cents)) throw new RangeError('Se esperan céntimos enteros.')
  const fraction = Math.abs(cents % 100)
  const digits = String(fraction).padStart(2, '0').replace(/0$/, '')
  return soles
    .formatToParts(Math.trunc(cents / 100))
    .filter((part) => fraction !== 0 || (part.type !== 'decimal' && part.type !== 'fraction'))
    .map((part) => (part.type === 'fraction' ? digits : part.value))
    .join('')
}
