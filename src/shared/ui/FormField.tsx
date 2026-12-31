'use client'
import { useId, type ReactNode } from 'react'
type ControlBinding = {
  id: string
  required?: boolean
  'aria-invalid'?: boolean
  'aria-describedby'?: string
}
export type FormFieldProps = {
  id?: string
  label: string
  required?: boolean
  hint?: string
  error?: string
  children: (binding: ControlBinding) => ReactNode
}
export function FormField({ id, label, required, hint, error, children }: FormFieldProps) {
  const fallback = useId()
  const controlId = id || fallback
  const helpId = controlId + '-hint',
    errorId = controlId + '-error'
  return (
    <div className="bh-field">
      <label htmlFor={controlId}>
        {label}
        {required && <span aria-hidden="true"> *</span>}
      </label>
      {children({
        id: controlId,
        required,
        'aria-invalid': error ? true : undefined,
        'aria-describedby':
          [hint && helpId, error && errorId].filter(Boolean).join(' ') || undefined,
      })}
      {hint && <span id={helpId}>{hint}</span>}
      {error && (
        <strong role="alert" id={errorId}>
          {error}
        </strong>
      )}
    </div>
  )
}
