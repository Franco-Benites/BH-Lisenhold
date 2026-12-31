'use client'
import type { ReactNode } from 'react'
import { Icon, type IconName } from '../icons/Icon'
export type ListRowProps = {
  leading?: IconName
  leadingMedia?: ReactNode
  title: string
  detail?: string
  end?: ReactNode
  onOpen?: () => void
  selected?: boolean
  size?: 'sm' | 'md' | 'lg'
}
export function ListRow({
  leading,
  leadingMedia,
  title,
  detail,
  end,
  onOpen,
  selected,
  size = 'md',
}: ListRowProps) {
  const content = (
    <>
      {leadingMedia ?? (leading && <Icon name={leading} size={24} />)}
      <span className="bh-row-copy">
        <strong>{title}</strong>
        {detail && <span>{detail}</span>}
      </span>
      {end !== undefined && <span>{end}</span>}
      {onOpen && (
        <Icon name={selected ? 'check' : 'chevronRight'} tone={selected ? 'link' : 'sub'} />
      )}
    </>
  )
  return onOpen ? (
    <button
      type="button"
      className="bh-row"
      data-size={size}
      aria-pressed={selected}
      onClick={onOpen}
    >
      {content}
    </button>
  ) : (
    <div className="bh-row" data-size={size}>
      {content}
    </div>
  )
}
