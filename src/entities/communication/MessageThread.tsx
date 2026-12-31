import type { ReactNode } from 'react'

export function MessageThread({ children }: { children: ReactNode }) {
  return (
    <div className="p6-thread" aria-label="Conversación de ejemplo">
      {children}
    </div>
  )
}
