import { useEffect, useRef, useState } from 'react'
import { Actions, usePrivate } from '../../../entities/session/flow'
import type { DemoProperty, PropertyDraft } from '../../../entities/property/demo'
import { Icon, Image, Notice, Overlay } from '../../../shared/ui'
import { imageUpload } from '../../../shared/utils/upload'
import { useObjectUrl } from '../../../shared/utils/use-object-url'

export function ChangeCover({
  property,
  save,
}: {
  property?: DemoProperty
  save: (id: string, draft: PropertyDraft) => DemoProperty
}) {
  const { view, go, commit } = usePrivate()
  const [file, setFile] = useState<File>()
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const input = useRef<HTMLInputElement>(null)
  const generation = useRef(0)
  const preview = useObjectUrl(file)
  useEffect(() => {
    if (view === 'A310') {
      generation.current++
      setFile(property?.photo)
      setError('')
      setLoading(false)
    }
    return () => {
      generation.current++
    }
  }, [view, property?.id])
  function choose(camera: boolean) {
    if (!input.current) return
    if (camera) input.current.setAttribute('capture', 'environment')
    else input.current.removeAttribute('capture')
    input.current.value = ''
    input.current.click()
  }
  return (
    <Overlay
      title="Cambiar portada"
      open={view === 'A310' && !!property}
      onDismiss={() => go('A304', undefined, true)}
      busy={loading}
    >
      <div className="p-flow">
        {preview && property && <Image src={preview} alt={`Portada de ${property.name}`} />}
        <div className="p2-photo-actions">
          {(
            [
              ['camera', 'Cámara', true],
              ['images', 'Fotos', false],
              ['folderOpen', 'Archivos', false],
            ] as const
          ).map(([icon, label, camera]) => (
            <button type="button" key={label} disabled={loading} onClick={() => choose(camera)}>
              <Icon name={icon} />
              <strong>{label}</strong>
            </button>
          ))}
        </div>
        <input
          ref={input}
          type="file"
          accept="image/png,image/jpeg"
          hidden
          onChange={async (event) => {
            const selected = event.target.files?.[0]
            if (!selected) return
            const current = ++generation.current
            setLoading(true)
            try {
              await imageUpload(selected)
              if (current === generation.current) {
                setFile(selected)
                setError('')
              }
            } catch (issue) {
              if (current === generation.current)
                setError(issue instanceof Error ? issue.message : 'No se pudo abrir la imagen.')
            } finally {
              if (current === generation.current) setLoading(false)
            }
          }}
        />
        <Notice icon="images">{file?.name ?? 'Elige un JPG o PNG de hasta 5 MB.'}</Notice>
        {error && <Notice tone="danger">{error}</Notice>}
        <Actions
          primary="Guardar portada"
          secondary="Cancelar"
          disabled={!file || loading}
          accept={() => {
            if (property && file)
              commit(() => {
                save(property.id, { ...property, photo: file })
                go('A304', 'Portada actualizada.')
              })
          }}
          cancel={() => go('A304', undefined, true)}
        />
      </div>
    </Overlay>
  )
}
