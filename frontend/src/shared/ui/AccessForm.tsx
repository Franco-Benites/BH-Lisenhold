import { useId, useRef, type ButtonHTMLAttributes, type ReactNode } from 'react'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import { accessIcons } from '../icons'
import '../theme/tokens.css'

const focus = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-access-focus'
const buttonStyles = {
  primary: 'bg-access-primary text-white enabled:hover:bg-access-primary-hover',
  secondary: 'border border-access-border bg-white text-access-ink enabled:hover:bg-access-muted',
  danger: 'bg-access-danger text-white enabled:hover:bg-access-danger-hover',
}

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  intent?: keyof typeof buttonStyles
  size?: 'small' | 'medium'
  pending?: boolean
}

export function AccessButton({
  intent = 'primary', size = 'medium', type = 'button', pending = false,
  disabled, children, className = '', ...props
}: ButtonProps) {
  const dimensions = size === 'small' ? 'min-h-10 px-3 py-2 text-sm' : 'min-h-access-control px-4 py-2 text-base'
  return (
    <button
      {...props}
      type={type}
      disabled={disabled || pending}
      aria-busy={pending || undefined}
      className={`${focus} ${buttonStyles[intent]} ${dimensions} rounded-lg font-access font-semibold
        enabled:cursor-pointer disabled:cursor-not-allowed disabled:opacity-60 ${className}`}
    >
      {pending ? 'Please wait…' : children}
    </button>
  )
}

const feedbackStyles = {
  error: 'bg-access-error-bg text-access-danger',
  success: 'bg-access-success-bg text-access-success',
  info: 'bg-access-muted text-access-ink',
}

type FeedbackProps = { intent?: keyof typeof feedbackStyles; children: ReactNode }

export function AccessFeedback({ intent = 'error', children }: FeedbackProps) {
  return (
    <div
      role={intent === 'error' ? 'alert' : 'status'}
      className={`${feedbackStyles[intent]} flex items-start gap-2 rounded-lg p-3 font-access text-sm`}
    >
      <FontAwesomeIcon icon={accessIcons[intent]} aria-hidden="true" className="mt-0.5 shrink-0" />
      <span className="wrap-anywhere">{children}</span>
    </div>
  )
}

type DialogProps = { title: string; trigger: string; children: ReactNode }

export function AccessDialog({ title, trigger, children }: DialogProps) {
  const dialog = useRef<HTMLDialogElement>(null)
  const titleId = useId()
  return (
    <>
      <AccessButton onClick={() => dialog.current?.showModal()}>{trigger}</AccessButton>
      <dialog
        ref={dialog}
        aria-labelledby={titleId}
        className="m-auto w-[calc(100%-2rem)] max-w-lg overscroll-contain rounded-xl bg-white p-6
          font-access text-access-ink shadow-xl backdrop:bg-slate-950/55"
      >
        <h2 id={titleId} className="mb-3 text-xl font-semibold">{title}</h2>
        {children}
        <div className="mt-6 flex justify-end">
          <AccessButton intent="secondary" onClick={() => dialog.current?.close()}>Close</AccessButton>
        </div>
      </dialog>
    </>
  )
}

type FormProps = {
  label: string
  type: 'email' | 'password'
  error?: string
  pending?: boolean
  disabled?: boolean
  onRetry?: () => void
  onSubmit: (value: string) => void
}

export function AccessForm({ label, type, error, pending, disabled, onRetry, onSubmit }: FormProps) {
  const input = useRef<HTMLInputElement>(null)
  const id = useId()
  const errorId = useId()
  const blocked = disabled || pending
  return (
    <form
      className="grid w-full max-w-md gap-access-stack font-access text-access-ink"
      aria-busy={pending || undefined}
      onSubmit={event => {
        event.preventDefault()
        if (!blocked && input.current) onSubmit(input.current.value)
      }}
    >
      <div className="grid gap-1.5">
        <label htmlFor={id} className="text-sm font-semibold">{label}</label>
        <input
          ref={input}
          id={id}
          type={type}
          autoComplete={type === 'email' ? 'email' : 'current-password'}
          disabled={disabled}
          readOnly={pending}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? errorId : undefined}
          className={`${focus} min-h-access-control w-full rounded-lg border border-access-border bg-white
            px-3 py-2 text-base aria-invalid:border-access-danger read-only:bg-access-muted`}
        />
      </div>
      {error && <div id={errorId}><AccessFeedback>{error}</AccessFeedback></div>}
      {error && onRetry && (
        <AccessButton intent="secondary" disabled={blocked} onClick={() => {
          onRetry()
          input.current?.focus()
        }}>
          Retry
        </AccessButton>
      )}
      <AccessButton type="submit" disabled={disabled} pending={pending}>Continue</AccessButton>
    </form>
  )
}
