'use client'

import type { RefObject } from 'react'
import { inputAmount, money, parseCents } from '../utils/money'

export type RangeFieldProps = {
  id: string
  legend: string
  lowLabel: string
  highLabel: string
  low: string
  high: string
  onLowChange: (value: string) => void
  onHighChange: (value: string) => void
  exampleMaxCents: number
  invalid?: boolean
  errorId?: string
  lowInputRef?: RefObject<HTMLInputElement | null>
}

function centsOrNull(value: string): number | null {
  try {
    return value.trim() ? parseCents(value.trim()) : null
  } catch {
    return null
  }
}

export function RangeField({
  id,
  legend,
  lowLabel,
  highLabel,
  low,
  high,
  onLowChange,
  onHighChange,
  exampleMaxCents,
  invalid = false,
  errorId,
  lowInputRef,
}: RangeFieldProps) {
  const lowCents = centsOrNull(low)
  const highCents = centsOrNull(high)
  const max = Math.max(1, exampleMaxCents, lowCents ?? 0, highCents ?? 0)
  const lowPosition = lowCents ?? 0
  const highPosition = highCents ?? max
  const from = (Math.min(lowPosition, highPosition) / max) * 100
  const to = (Math.max(lowPosition, highPosition) / max) * 100
  const valueText = (raw: string, value: number | null, empty: string) =>
    value === null ? (raw.trim() ? 'Importe no válido' : empty) : money(value)

  return (
    <fieldset className="bh-range-field">
      <legend>{legend}</legend>
      <div className="bh-range-values">
        <label htmlFor={`${id}-min`}>
          {lowLabel}
          <input
            ref={lowInputRef}
            id={`${id}-min`}
            inputMode="decimal"
            value={low}
            onChange={(event) => onLowChange(event.target.value)}
            aria-invalid={invalid || undefined}
            aria-describedby={invalid ? errorId : undefined}
          />
        </label>
        <label htmlFor={`${id}-max`}>
          {highLabel}
          <input
            id={`${id}-max`}
            inputMode="decimal"
            value={high}
            onChange={(event) => onHighChange(event.target.value)}
            aria-invalid={invalid || undefined}
            aria-describedby={invalid ? errorId : undefined}
          />
        </label>
      </div>
      <div
        className="bh-range-track"
        style={{
          background: `linear-gradient(to right, var(--line) ${from}%, var(--link) ${from}%, var(--link) ${to}%, var(--line) ${to}%) center / 100% 0.25rem no-repeat`,
        }}
      >
        <input
          type="range"
          aria-label="Deslizar límite inferior"
          aria-valuetext={valueText(low, lowCents, 'Sin mínimo fijado')}
          min={0}
          max={max}
          step={1}
          value={lowPosition}
          style={{ zIndex: lowPosition >= highPosition ? 2 : 1 }}
          onChange={(event) => onLowChange(inputAmount(Number(event.target.value)))}
        />
        <input
          type="range"
          aria-label="Deslizar límite superior"
          aria-valuetext={valueText(high, highCents, 'Sin máximo fijado')}
          min={0}
          max={max}
          step={1}
          value={highPosition}
          onChange={(event) => onHighChange(inputAmount(Number(event.target.value)))}
        />
      </div>
      <small>Escribe o desliza para elegir los importes.</small>
    </fieldset>
  )
}
