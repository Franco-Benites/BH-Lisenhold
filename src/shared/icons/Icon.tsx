import { HugeiconsIcon } from '@hugeicons/react'
import { registry, type IconName } from './registry'
export type { IconName }
export type IconProps = {
  name: IconName
  size?: 16 | 20 | 24 | 32
  tone?: 'inherit' | 'sub' | 'link' | 'danger' | 'warning' | 'success'
  label?: string
  filled?: boolean
}
export function Icon({ name, size = 20, tone = 'inherit', label, filled = false }: IconProps) {
  return (
    <HugeiconsIcon
      data-icon={name}
      icon={registry[name]}
      size={size}
      color={tone === 'inherit' ? 'currentColor' : 'var(--' + tone + ')'}
      fill={filled ? 'currentColor' : 'none'}
      strokeWidth={1.75}
      role={label ? 'img' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      focusable="false"
    />
  )
}
