'use client'
import { useRef, useEffect, type ReactNode } from 'react'
import { Icon } from '../icons/Icon'
const glyph = {
  empty: 'inboxTray',
  error: 'circleAlert',
  success: 'circleCheck',
  waiting: 'clock',
} as const
const tones = { empty: 'neutral', error: 'danger', success: 'success', waiting: 'info' }
export type ResultStateProps = {
  variant?: keyof typeof glyph
  title: string
  body?: string
  action?: ReactNode
  focusOnMount?: boolean
  headingLevel?: 2 | 3
}
export function ResultState({
  variant = 'empty',
  title,
  body,
  action,
  focusOnMount,
  headingLevel = 3,
}: ResultStateProps) {
  const ref = useRef<HTMLHeadingElement>(null)
  const Heading = headingLevel === 2 ? 'h2' : 'h3'
  useEffect(() => {
    if (focusOnMount) ref.current?.focus()
  }, [focusOnMount, variant])
  return (
    <div className="bh-result">
      <span data-tone={tones[variant]}>
        <Icon name={glyph[variant]} size={32} />
      </span>
      <Heading tabIndex={-1} ref={ref}>
        {title}
      </Heading>
      {body && <p>{body}</p>}
      {action}
    </div>
  )
}
