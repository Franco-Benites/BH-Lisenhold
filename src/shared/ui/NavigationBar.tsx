'use client'
import { Icon, type IconName } from '../icons/Icon'
export type NavItem = { id: string; label: string; icon: IconName }
export type NavigationBarProps = {
  items: readonly NavItem[]
  current: string
  onOpen: (id: string) => void
  variant?: 'bottom' | 'top' | 'side'
  label?: string
}
export function NavigationBar({
  items,
  current,
  onOpen,
  variant = 'bottom',
  label = 'Destinos principales',
}: NavigationBarProps) {
  return (
    <nav className="bh-nav" aria-label={label} data-position={variant}>
      {items.map(({ id, icon, label }) => (
        <button
          key={id}
          type="button"
          onClick={() => onOpen(id)}
          aria-current={current === id ? 'page' : undefined}
        >
          <Icon name={icon} />
          {label}
        </button>
      ))}
    </nav>
  )
}
