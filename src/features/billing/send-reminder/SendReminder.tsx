import { useRef, useState, type FormEvent } from 'react'
import { demoDebts, type DemoDebt } from '../../../entities/billing/demo'
import { usePrivate } from '../../../entities/session/flow'
import { Button, ListRow, Notice, Overlay, ResultState } from '../../../shared/ui'

export function SendReminder({ debt }: { debt: DemoDebt }) {
  const { main, view, go } = usePrivate()
  const [selected, setSelected] = useState<string[]>(demoDebts.map((item) => item.name))
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const firstRecipient = useRef<HTMLInputElement>(null)
  const batch = view === 'A704'
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (batch && selected.length === 0) {
      setError('Selecciona al menos un destinatario de ejemplo.')
      firstRecipient.current?.focus()
      return
    }
    setError('')
    go(batch ? 'A705' : 'A721')
  }
  if (main === 'A705' || main === 'A721')
    return (
      <div className="p-flow p4-balance">
        <ResultState
          headingLevel={2}
          variant="success"
          title="Recordatorio de ejemplo"
          body="No se envió ningún mensaje ni correo."
        />
        <Button full onClick={() => go('A701')}>
          Volver a cobros
        </Button>
        <Button full variant="soft" onClick={() => go('A901')}>
          Ver mensajes de ejemplo
        </Button>
      </div>
    )
  return (
    <Overlay
      title={batch ? 'Recordatorios de ejemplo' : 'Recordatorio de ejemplo'}
      open={batch || view === 'A720'}
      onDismiss={() => go(batch ? 'A702' : 'A703')}
    >
      <form className="p-flow p4-proof" onSubmit={submit} noValidate>
        {batch ? (
          <fieldset
            className="p4-methods"
            aria-describedby={error ? 'reminder-recipients-error' : undefined}
          >
            <legend>Destinatarios de ejemplo</legend>
            {demoDebts.map((item, index) => (
              <label key={item.name}>
                <input
                  ref={index === 0 ? firstRecipient : undefined}
                  type="checkbox"
                  checked={selected.includes(item.name)}
                  onChange={(event) => {
                    setSelected(
                      event.target.checked
                        ? [...selected, item.name]
                        : selected.filter((name) => name !== item.name),
                    )
                    setError('')
                  }}
                />{' '}
                {item.name}
              </label>
            ))}
          </fieldset>
        ) : (
          <ListRow leading="user" title={debt.name} detail={debt.place} />
        )}
        {error && (
          <p id="reminder-recipients-error" role="alert">
            {error}
          </p>
        )}
        <label htmlFor="reminder-message">Mensaje de ejemplo</label>
        <textarea
          id="reminder-message"
          value={message}
          onChange={(event) => setMessage(event.target.value)}
        />
        <Notice icon="info">Esta demostración no envía mensajes ni correos.</Notice>
        <Button type="submit" full>
          Ver resultado de ejemplo
        </Button>
        <Button full variant="link" onClick={() => go(batch ? 'A702' : 'A703')}>
          Cancelar
        </Button>
      </form>
    </Overlay>
  )
}
