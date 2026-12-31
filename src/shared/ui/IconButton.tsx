'use client'
import type { ComponentPropsWithRef } from 'react'
import { Icon, type IconName } from '../icons/Icon'
export type IconButtonProps = Omit<ComponentPropsWithRef<'button'>, 'children' | 'aria-label'> & {
  label: string
  icon: IconName
  variant?: 'plain' | 'disc' | 'photo'
  size?: 'sm' | 'md' | 'lg'
  pressed?: boolean
}
export function IconButton({
  label,
  icon,
  variant = 'plain',
  size = 'sm',
  pressed,
  className = '',
  type = 'button',
  ...props
}: IconButtonProps) {
  return (
    <button
      type={type}
      className={'bh-icon-button ' + className}
      data-variant={variant}
      data-size={size}
      aria-label={label}
      title={label}
      aria-pressed={pressed}
      {...props}
    >
      <Icon name={icon} size={size === 'lg' ? 24 : 20} filled={icon === 'favorite' && pressed} />
    </button>
  )
}
