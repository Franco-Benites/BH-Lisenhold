'use client'
import type { ReactNode } from 'react'
import { IconButton } from './IconButton'
export type PageHeaderProps = {
  title: string
  onBack?: () => void
  actions?: ReactNode
  variant?: 'inner' | 'cover' | 'top'
  level?: 1 | 2 | 3
}
export function PageHeader({
  title,
  onBack,
  actions,
  variant = 'inner',
  level = 1,
}: PageHeaderProps) {
  const Title = level === 1 ? 'h1' : level === 2 ? 'h2' : 'h3'
  return (
    <div className="bh-header" data-variant={variant}>
      {onBack && <IconButton icon="chevronLeft" variant="disc" label="Volver" onClick={onBack} />}
      <Title>{title}</Title>
      {actions && <div>{actions}</div>}
    </div>
  )
}
