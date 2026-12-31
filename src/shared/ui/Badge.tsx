import type { ReactNode } from 'react'
import { Icon, type IconName } from '../icons/Icon'
export type BadgeProps = {
  tone?: 'neutral' | 'success' | 'warning' | 'danger' | 'info'
  children: ReactNode
  icon?: IconName
  size?: 'sm' | 'md'
}
export function Badge({ tone = 'neutral', children, icon, size = 'sm' }: BadgeProps) {
  return (
    <span className="bh-badge" data-tone={tone} data-size={size}>
      {icon ? <Icon name={icon} size={16} /> : null}
      {children}
    </span>
  )
}
