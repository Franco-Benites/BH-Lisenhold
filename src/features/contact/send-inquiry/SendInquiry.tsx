'use client'

import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Button, DiscardPrompt, Icon, Image } from '../../../shared/ui'
import '../../../shared/ui/example-form.css'

type Step = 'form' | 'error' | 'done' | 'response' | 'reply'

export function SendInquiry({ onClose }: { onClose: () => void }) {
  const [step, setStep] = useState<Step>('form')
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [question, setQuestion] = useState('')
  const [consent, setConsent] = useState(false)
  const [errors, setErrors] = useState<string[]>([])
  const [confirmDiscard, setConfirmDiscard] = useState(false)
  const [reply, setReply] = useState('')
  const [replyError, setReplyError] = useState(false)
  const heading = useRef<HTMLHeadingElement>(null)
  const emailInput = useRef<HTMLInputElement>(null)
  useEffect(() => {
    if (step !== 'error') {
      heading.current?.focus()
    }
  }, [step])

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const next: string[] = []
    if (!name.trim()) next.push('name')
    if (!emailInput.current?.validity.valid) next.push('email')
    if (!question.trim()) next.push('question')
    if (!consent) next.push('consent')
    setErrors(next)
    if (next.length) {
      setStep('error')
      requestAnimationFrame(() => document.getElementById(`inquiry-${next[0]}`)?.focus())
      return
    }
    setName('')
    setEmail('')
    setQuestion('')
    setConsent(false)
    setStep('done')
  }

  function cancel() {
    if (name || email || question || consent) setConfirmDiscard(true)
    else onClose()
  }

  return (
    <section className="inquiry-panel" aria-labelledby="inquiry-title">
      <h1 id="inquiry-title" ref={heading} tabIndex={-1}>
        {step === 'response'
          ? 'Respuesta de ejemplo'
          : step === 'reply'
            ? 'Responder al ejemplo'
            : step === 'done'
              ? 'Consulta simulada'
              : step === 'error'
                ? 'Revisa tus datos'
                : 'Nueva consulta'}
      </h1>
      {step === 'done' ? (
        <div className="inquiry-result" role="status">
          <Icon name="check" size={32} />
          <h2>Demostración terminada</h2>
          <p>No se envió ninguna consulta ni se guardaron tus datos.</p>
          <Button full variant="soft" onClick={() => setStep('response')}>
            Ver una respuesta de ejemplo
          </Button>
          <a href="/espacios/casa-grau">Volver a Casa Grau</a>
          <a href="/ayuda">Ver preguntas frecuentes</a>
        </div>
      ) : step === 'response' || step === 'reply' ? (
        <>
          <div className="inquiry-summary">
            <Image src="/casa-grau/sala.webp" alt="" ratio="1 / 1" />
            <div>
              <strong>Casa Grau</strong>
              <p>Barranco · S/ 1,800 al mes</p>
            </div>
          </div>
          <p>Esta conversación es ficticia y no está vinculada a tu consulta.</p>
          {step === 'response' && (
            <p className="alert-summary">¿El precio incluye el agua y la luz?</p>
          )}
          <p className="alert-summary">
            Ejemplo de respuesta: el agua se reparte entre los departamentos y la luz se paga según
            el medidor.
          </p>
          {step === 'response' ? (
            <>
              <a href="/espacios/casa-grau">Ver precio y gastos de ejemplo</a>
              <Button full onClick={() => setStep('reply')}>
                Responder al ejemplo
              </Button>
              <a href="/espacios/casa-grau/visita">Explorar visita de ejemplo</a>
            </>
          ) : (
            <form
              onSubmit={(event) => {
                event.preventDefault()
                if (!reply.trim()) {
                  setReplyError(true)
                  document.getElementById('inquiry-reply')?.focus()
                  return
                }
                setReply('')
                setReplyError(false)
                setStep('done')
              }}
            >
              <label htmlFor="inquiry-reply">Respuesta de ejemplo (obligatoria)</label>
              <textarea
                id="inquiry-reply"
                rows={4}
                value={reply}
                aria-invalid={replyError || undefined}
                aria-describedby={replyError ? 'inquiry-reply-error' : undefined}
                onChange={(event) => {
                  setReply(event.target.value)
                  if (event.target.value.trim()) setReplyError(false)
                }}
              />
              {replyError && (
                <p id="inquiry-reply-error" className="inquiry-error">
                  Escribe una respuesta para continuar con el ejemplo.
                </p>
              )}
              <p>El texto no se enviará ni se guardará.</p>
              <Button full type="submit">
                Simular respuesta
              </Button>
              <Button full variant="link" onClick={() => setStep('response')}>
                Volver a la respuesta de ejemplo
              </Button>
            </form>
          )}
        </>
      ) : (
        <>
          <div className="inquiry-summary">
            <Image src="/casa-grau/sala.webp" alt="" ratio="1 / 1" />
            <div>
              <strong>Casa Grau</strong>
              <p>Barranco · S/ 1,800 al mes</p>
            </div>
          </div>
          <p>Demostración: no se enviará ningún mensaje ni se guardarán tus datos.</p>
          <form noValidate onSubmit={submit}>
            <label htmlFor="inquiry-name">Tu nombre (obligatorio)</label>
            <input
              id="inquiry-name"
              autoComplete="name"
              required
              value={name}
              aria-invalid={errors.includes('name') || undefined}
              aria-describedby={errors.includes('name') ? 'inquiry-name-error' : undefined}
              onChange={(e) => {
                setName(e.target.value)
                if (e.target.value.trim()) setErrors((old) => old.filter((item) => item !== 'name'))
              }}
            />
            {errors.includes('name') && (
              <p id="inquiry-name-error" className="inquiry-error">
                Escribe tu nombre.
              </p>
            )}
            <label htmlFor="inquiry-email">Correo de respuesta (obligatorio)</label>
            <input
              ref={emailInput}
              id="inquiry-email"
              type="email"
              autoComplete="email"
              required
              value={email}
              aria-invalid={errors.includes('email') || undefined}
              aria-describedby={errors.includes('email') ? 'inquiry-email-error' : undefined}
              onChange={(e) => {
                setEmail(e.target.value)
                if (e.target.validity.valid)
                  setErrors((old) => old.filter((item) => item !== 'email'))
              }}
            />
            {errors.includes('email') && (
              <p id="inquiry-email-error" className="inquiry-error">
                Escribe un correo completo, con dominio.
              </p>
            )}
            <label htmlFor="inquiry-question">Pregunta (obligatoria)</label>
            <textarea
              id="inquiry-question"
              rows={4}
              required
              value={question}
              aria-invalid={errors.includes('question') || undefined}
              aria-describedby={errors.includes('question') ? 'inquiry-question-error' : undefined}
              onChange={(e) => {
                setQuestion(e.target.value)
                if (e.target.value.trim())
                  setErrors((old) => old.filter((item) => item !== 'question'))
              }}
            />
            {errors.includes('question') && (
              <p id="inquiry-question-error" className="inquiry-error">
                Escribe una pregunta.
              </p>
            )}
            <div className="inquiry-consent">
              <input
                id="inquiry-consent"
                type="checkbox"
                required
                checked={consent}
                aria-invalid={errors.includes('consent') || undefined}
                aria-describedby={errors.includes('consent') ? 'inquiry-consent-error' : undefined}
                onChange={(e) => {
                  setConsent(e.target.checked)
                  if (e.target.checked) setErrors((old) => old.filter((item) => item !== 'consent'))
                }}
              />
              <label htmlFor="inquiry-consent">Acepto recibir respuesta a esta consulta.</label>
            </div>
            {errors.includes('consent') && (
              <p id="inquiry-consent-error" className="inquiry-error">
                Confirma esta opción para continuar con el ejemplo.
              </p>
            )}
            <Button type="submit" full>
              Simular envío
            </Button>
            <Button full variant="link" onClick={cancel}>
              Cancelar
            </Button>
          </form>
          {confirmDiscard && (
            <DiscardPrompt
              title="Descartar consulta"
              description="Si sales, perderás los datos escritos en esta pantalla."
              discardLabel="Descartar datos"
              keepLabel="Seguir editando"
              onDiscard={onClose}
              onKeep={() => setConfirmDiscard(false)}
            />
          )}
        </>
      )}
    </section>
  )
}
