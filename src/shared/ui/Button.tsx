'use client'
import type { ComponentPropsWithRef } from 'react'
import { Icon, type IconName } from '../icons/Icon'
export type ButtonProps = ComponentPropsWithRef<'button'> & {
  variant?: 'primary' | 'soft' | 'neutral' | 'link' | 'destructive'
  size?: 'sm' | 'md' | 'lg'
  icon?: IconName
  busy?: boolean
  full?: boolean
}
export function Button({
  type = 'button',
  variant = 'primary',
  size = 'lg',
  icon,
  busy = false,
  full = false,
  children,
  disabled,
  className = '',
  onClick,
  ...props
}: ButtonProps) {
  return (
    <button
      {...props}
      type={type}
      className={'bh-button ' + className}
      data-variant={variant}
      data-size={size}
      data-full={full}
      aria-busy={busy}
      disabled={disabled}
      aria-disabled={busy || disabled || undefined}
      onClick={(e) => {
        if (busy) {
          e.preventDefault()
          return
        }
        onClick?.(e)
      }}
    >
      {busy ? <span className="bh-spin" aria-hidden="true" /> : icon ? <Icon name={icon} /> : null}
      {children}
    </button>
  )
}
