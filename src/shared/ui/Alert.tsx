import type { ReactNode } from 'react'
import { Icon } from '../icons/Icon'
const glyph = {
  info: 'info',
  success: 'circleCheck',
  warning: 'triangleAlert',
  danger: 'circleAlert',
} as const
export type AlertProps = { tone?: keyof typeof glyph; children: ReactNode; urgent?: boolean }
export function Alert({ tone = 'info', children, urgent = false }: AlertProps) {
  return (
    <div className="bh-alert" role={urgent ? 'alert' : 'status'} data-tone={tone}>
      <Icon name={glyph[tone]} />
      <div>{children}</div>
    </div>
  )
}
