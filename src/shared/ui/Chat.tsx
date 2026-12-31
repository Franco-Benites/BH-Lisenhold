import type { FormEvent, ReactNode } from 'react'
import { Button } from './Button'
import { TextArea } from './Controls'
import './message-thread.css'

export function ChatBubble({
  own = false,
  children,
  id,
}: {
  own?: boolean
  children: ReactNode
  id?: string
}) {
  return (
    <p id={id} tabIndex={id ? -1 : undefined} className={'p6-bubble' + (own ? ' is-own' : '')}>
      {children}
    </p>
  )
}

export function MessageComposer({
  value,
  update,
  error,
  onReview,
  onAttach,
}: {
  value: string
  update: (value: string) => void
  error?: string
  onReview: (event: FormEvent<HTMLFormElement>) => void
  onAttach: () => void
}) {
  return (
    <form className="p-flow" onSubmit={onReview} noValidate>
      <TextArea
        label="Mensaje"
        value={value}
        update={update}
        error={error}
        placeholder="Escribe un mensaje"
      />
      <div className="p6-composer-actions">
        <Button variant="soft" icon="paperclip" onClick={onAttach}>
          Adjuntar
        </Button>
        <Button type="submit" icon="send">
          Revisar mensaje
        </Button>
      </div>
    </form>
  )
}
