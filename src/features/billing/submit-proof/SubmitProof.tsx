import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Button, ChoiceRow, Icon, KeyValue, ListRow, Notice, Overlay } from '../../../shared/ui'

type Step = 'details' | 'method' | 'file' | 'invalid' | 'review' | 'failed' | 'result'

export function SubmitProof({
  open,
  onClose,
  correction = false,
  onStatus,
}: {
  open: boolean
  onClose: () => void
  correction?: boolean
  onStatus?: () => void
}) {
  const [step, setStep] = useState<Step>(correction ? 'file' : 'details')
  const [amount, setAmount] = useState('1310')
  const [method, setMethod] = useState('Transferencia')
  const [fileName, setFileName] = useState('')
  const [error, setError] = useState('')
  const amountRef = useRef<HTMLInputElement>(null)
  const stepRef = useRef<HTMLDivElement>(null)
  const fileRef = useRef<HTMLInputElement>(null)
  useEffect(() => {
    if (!open) return
    if (step === 'details') amountRef.current?.focus()
    else {
      const first = stepRef.current?.querySelector<HTMLElement>(
        'input:checked, button:not([disabled]), input:not([type="hidden"]), select, textarea',
      )
      ;(first ?? stepRef.current)?.focus()
    }
  }, [open, step])

  function chooseFile(source: 'camera' | 'photos' | 'files') {
    const input = fileRef.current
    if (!input) return
    if (source === 'camera') input.setAttribute('capture', 'environment')
    else input.removeAttribute('capture')
    input.accept =
      source === 'files' ? 'image/jpeg,image/png,application/pdf' : 'image/jpeg,image/png'
    input.click()
  }

  function continueToFile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!/^\d{1,8}(\.\d{1,2})?$/.test(amount) || Number(amount) <= 0) {
      setError('Ingresa un monto mayor que cero, con hasta dos decimales.')
      amountRef.current?.focus()
      return
    }
    setError('')
    setStep('file')
  }
  function close() {
    setStep(correction ? 'file' : 'details')
    setAmount('1310')
    setMethod('Transferencia')
    setFileName('')
    setError('')
    onClose()
  }
  const title =
    step === 'method'
      ? 'Método de pago'
      : step === 'failed'
        ? 'No se pudo enviar'
        : step === 'file'
          ? correction
            ? 'Corregir comprobante'
            : 'Añadir comprobante'
          : step === 'invalid'
            ? 'Revisa el archivo'
            : step === 'result'
              ? 'Estado de ejemplo'
              : correction
                ? 'Corregir comprobante'
                : 'Enviar comprobante'
  return (
    <Overlay title={title} open={open} onDismiss={close}>
      <div ref={stepRef} tabIndex={-1}>
        {step === 'details' && (
          <form className="p-flow p4-proof" onSubmit={continueToFile} noValidate>
            <p>Comprobante de ejemplo · Julio 2026</p>
            <label htmlFor="proof-amount">Monto pagado en soles (obligatorio)</label>
            <input
              ref={amountRef}
              id="proof-amount"
              name="amount"
              inputMode="decimal"
              value={amount}
              onChange={(event) => {
                setAmount(event.target.value)
                setError('')
              }}
              aria-invalid={!!error}
              aria-describedby={error ? 'proof-amount-error' : undefined}
              required
            />
            {error && (
              <p id="proof-amount-error" role="alert">
                {error}
              </p>
            )}
            <ListRow
              leading="payments"
              title="Método de pago"
              detail={method}
              onOpen={() => setStep('method')}
            />
            <h3>Comprobante</h3>
            <p>Puedes elegir una foto o un PDF. El archivo no se enviará ni se guardará.</p>
            <Notice icon="shieldCheck">Envía solo el comprobante de esta operación.</Notice>
            <Button type="submit" full>
              Seleccionar archivo
            </Button>
          </form>
        )}
        {step === 'method' && (
          <div className="p-flow p4-proof">
            <fieldset className="p4-methods">
              <legend>Elige el método de pago</legend>
              {(['Transferencia', 'Yape', 'Plin', 'Efectivo'] as const).map((item) => (
                <ChoiceRow
                  key={item}
                  name="proof-method"
                  label={item}
                  icon={
                    item === 'Transferencia'
                      ? 'landmark'
                      : item === 'Efectivo'
                        ? 'payments'
                        : 'smartphone'
                  }
                  checked={method === item}
                  onChange={() => setMethod(item)}
                />
              ))}
            </fieldset>
            <Button full onClick={() => setStep('details')}>
              Usar este método
            </Button>
          </div>
        )}
        {(step === 'file' || step === 'invalid') && (
          <div className="p-flow p4-proof">
            {step === 'invalid' && (
              <>
                <ListRow leading="file" title={fileName} detail="Formato no admitido" />
                <p role="alert">Este archivo no se puede abrir. Adjunta una imagen o un PDF.</p>
              </>
            )}
            <p>
              Elige una imagen o un PDF para revisar la interfaz. No se leerá ni enviará el
              contenido.
            </p>
            <div className="p4-file-sources" role="group" aria-label="Origen del archivo">
              <button type="button" onClick={() => chooseFile('camera')}>
                <Icon name="camera" />
                <span>Cámara</span>
              </button>
              <button type="button" onClick={() => chooseFile('photos')}>
                <Icon name="images" />
                <span>Fotos</span>
              </button>
              <button type="button" onClick={() => chooseFile('files')}>
                <Icon name="folderOpen" />
                <span>Archivos</span>
              </button>
            </div>
            <input
              ref={fileRef}
              aria-label="Archivo de comprobante"
              name="proof"
              type="file"
              accept="image/jpeg,image/png,application/pdf"
              hidden
              onChange={(event) => {
                const file = event.target.files?.[0]
                if (!file) return
                setFileName(file.name)
                setStep(
                  ['image/jpeg', 'image/png', 'application/pdf'].includes(file.type)
                    ? 'review'
                    : 'invalid',
                )
                event.target.value = ''
              }}
            />
            <Button
              full
              variant="neutral"
              onClick={() => (correction ? close() : setStep('details'))}
            >
              {correction ? 'Cancelar' : 'Volver al formulario'}
            </Button>
          </div>
        )}
        {step === 'review' && (
          <div className="p-flow p4-proof">
            <KeyValue label="Monto pagado" value={`S/ ${amount}`} />
            <KeyValue label="Método de pago" value={method} />
            <ListRow
              leading="file"
              title={fileName}
              detail="Archivo elegido para la demostración"
            />
            <Button full variant="soft" onClick={() => setStep('file')}>
              Elegir otro archivo
            </Button>
            <Notice icon="info">Esta demostración no envía archivos ni registra pagos.</Notice>
            <Button full onClick={() => setStep('result')}>
              {correction ? 'Ver reenvío de ejemplo' : 'Ver estado de ejemplo'}
            </Button>
            <Button full variant="soft" onClick={() => setStep('failed')}>
              Simular fallo de envío
            </Button>
            {!correction && (
              <Button full variant="link" onClick={() => setStep('details')}>
                Editar datos
              </Button>
            )}
          </div>
        )}
        {step === 'failed' && (
          <div className="p-flow p4-proof">
            <h3>Conexión interrumpida · ejemplo</h3>
            <Notice icon="info">
              No se realizó ningún envío. Para una integración real debe consultarse el resultado
              antes de reintentar.
            </Notice>
            <ListRow
              leading="file"
              title={fileName}
              detail="Selección conservada en esta demostración"
            />
            <Button full onClick={() => setStep('result')}>
              Reintentar demostración
            </Button>
            <Button full variant="link" onClick={() => setStep('review')}>
              Volver a la revisión
            </Button>
          </div>
        )}
        {step === 'result' && (
          <div className="p-flow p4-proof" role="status">
            <h3>En revisión · ejemplo</h3>
            <p>
              No se envió ningún comprobante y no se confirmó ningún pago. Este estado solo muestra
              cómo se vería la revisión.
            </p>
            <Button full onClick={close}>
              Volver a pagos
            </Button>
            {onStatus && (
              <Button
                full
                variant="soft"
                onClick={() => {
                  close()
                  onStatus()
                }}
              >
                Ver seguimiento de ejemplo
              </Button>
            )}
          </div>
        )}
      </div>
    </Overlay>
  )
}
