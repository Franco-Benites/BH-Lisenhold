'use client'

import { useEffect, useRef } from 'react'
import { Button } from './Button'
import './discard-prompt.css'

export function DiscardPrompt({
  title,
  description,
  discardLabel,
  keepLabel,
  onDiscard,
  onKeep,
}: {
  title: string
  description: string
  discardLabel: string
  keepLabel: string
  onDiscard: () => void
  onKeep: () => void
}) {
  const heading = useRef<HTMLHeadingElement>(null)
  const previous = useRef<HTMLElement | null>(null)
  useEffect(() => {
    previous.current = document.activeElement instanceof HTMLElement ? document.activeElement : null
    heading.current?.focus()
  }, [])
  return (
    <div className="discard-prompt" role="group" aria-label={title}>
      <h2 ref={heading} tabIndex={-1}>
        {title}
      </h2>
      <p>{description}</p>
      <Button variant="destructive" onClick={onDiscard}>
        {discardLabel}
      </Button>
      <Button
        variant="link"
        onClick={() => {
          onKeep()
          requestAnimationFrame(() => {
            if (previous.current?.isConnected) previous.current.focus()
          })
        }}
      >
        {keepLabel}
      </Button>
    </div>
  )
}
