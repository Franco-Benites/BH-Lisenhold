const months = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'set', 'oct', 'nov', 'dic']

/** Dates from date inputs are calendar days, not timestamps. */
export function calendarDate(value: string) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value)
  if (!match) return 'Sin información'
  const month = months[Number(match[2]) - 1]
  const day = Number(match[3])
  return month && day >= 1 && day <= 31 ? `${day} ${month} ${match[1]}` : 'Sin información'
}
