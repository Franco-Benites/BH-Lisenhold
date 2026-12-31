import type { ComponentPropsWithRef } from 'react'
import { Icon, type IconName } from '../icons/Icon'
export type InputProps = Omit<ComponentPropsWithRef<'input'>, 'size'> & {
  icon?: IconName
  size?: 'md' | 'lg'
}
export function Input({ icon, size = 'lg', className = '', ...props }: InputProps) {
  return (
    <span className={'bh-input ' + className} data-size={size}>
      {icon && <Icon name={icon} tone="sub" />}
      <input {...props} />
    </span>
  )
}
