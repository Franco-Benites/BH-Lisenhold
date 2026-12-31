import { useId, useRef, useState } from 'react'
import { Icon } from '../icons/Icon'
import { Button } from './Button'
import './demo-file-picker.css'

/** Selects metadata for an in-memory demonstration without reading the file. */
export function DemoFilePicker({
  label,
  onSelect,
  imagesOnly = false,
  triggerLabel,
}: {
  label: string
  onSelect: (name: string) => void
  imagesOnly?: boolean
  triggerLabel?: string
}) {
  const input = useRef<HTMLInputElement>(null)
  const trigger = useRef<HTMLButtonElement>(null)
  const groupId = useId()
  const [expanded, setExpanded] = useState(!triggerLabel)
  const [error, setError] = useState('')
  function choose(source: 'camera' | 'photos' | 'files') {
    if (!input.current) return
    if (source === 'camera') input.current.setAttribute('capture', 'environment')
    else input.current.removeAttribute('capture')
    input.current.accept =
      source === 'files' && !imagesOnly
        ? 'image/jpeg,image/png,application/pdf'
        : 'image/jpeg,image/png'
    input.current.click()
  }
  return (
    <>
      {triggerLabel && (
        <Button
          ref={trigger}
          full
          variant="soft"
          icon={imagesOnly ? 'camera' : 'paperclip'}
          aria-expanded={expanded}
          aria-controls={groupId}
          onClick={() => setExpanded(!expanded)}
        >
          {triggerLabel}
        </Button>
      )}
      <div id={groupId} hidden={!expanded}>
        <div
          className="bh-demo-file-sources"
          role="group"
          aria-label="Origen del archivo de ejemplo"
        >
          <button type="button" onClick={() => choose('camera')}>
            <Icon name="camera" />
            <span>Cámara</span>
          </button>
          <button type="button" onClick={() => choose('photos')}>
            <Icon name="images" />
            <span>Fotos</span>
          </button>
          <button type="button" onClick={() => choose('files')}>
            <Icon name="folderOpen" />
            <span>Archivos</span>
          </button>
        </div>
      </div>
      <input
        ref={input}
        type="file"
        hidden
        aria-label={label}
        accept={imagesOnly ? 'image/jpeg,image/png' : 'image/jpeg,image/png,application/pdf'}
        onChange={(event) => {
          const chosen = event.target.files?.[0]
          event.target.value = ''
          if (!chosen) return
          if (
            !(
              imagesOnly
                ? ['image/jpeg', 'image/png']
                : ['image/jpeg', 'image/png', 'application/pdf']
            ).includes(chosen.type) ||
            chosen.size > 10 * 1024 * 1024
          ) {
            setError(
              imagesOnly
                ? 'Elige una imagen JPG o PNG de hasta 10 MB.'
                : 'Elige una imagen JPG, PNG o PDF de hasta 10 MB.',
            )
            return
          }
          setError('')
          if (triggerLabel) {
            setExpanded(false)
            trigger.current?.focus()
          }
          onSelect(chosen.name)
        }}
      />
      {error && <p role="alert">{error}</p>}
    </>
  )
}
