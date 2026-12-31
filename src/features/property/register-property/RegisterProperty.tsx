import { useEffect, useRef, useState } from 'react'
import { Button, Feedback, FormField, Icon, Image, Input, Notice } from '../../../shared/ui'
import { imageUpload } from '../../../shared/utils/upload'
import { useObjectUrl } from '../../../shared/utils/use-object-url'
import { Actions, usePrivate } from '../../../entities/session/flow'
import type { DemoProperty, PropertyDraft } from '../../../entities/property/demo'

type Props = {
  save: (id: string, draft: PropertyDraft) => DemoProperty
  addUnit: (id: string) => void
}
const empty: PropertyDraft = { name: '', type: '', district: '', address: '' }

export function RegisterProperty({ save, addUnit }: Props) {
  const { view, go, commit, busy } = usePrivate()
  const [draft, setDraft] = useState(empty)
  const [created, setCreated] = useState<DemoProperty>()
  const [operationId] = useState(() => globalThis.crypto.randomUUID())
  const [photo, setPhoto] = useState<File | null>(null)
  const [photoError, setPhotoError] = useState('')
  const [photoLoading, setPhotoLoading] = useState(false)
  const file = useRef<HTMLInputElement>(null)
  const generation = useRef(0)
  const preview = useObjectUrl(photo ?? undefined)
  useEffect(
    () => () => {
      generation.current++
    },
    [],
  )
  useEffect(() => {
    if (
      view === 'A306' &&
      (!draft.name.trim() || !draft.type || !draft.district.trim() || !draft.address.trim())
    )
      go('A305', 'Completa los datos del inmueble.', true)
    if (view === 'A307' && !created) go('A301', 'El registro ya no está disponible.', true)
  }, [view])
  const change = (key: 'name' | 'type' | 'district' | 'address', value: string) =>
    setDraft((old) => ({ ...old, [key]: value }))

  if (
    (view === 'A306' &&
      (!draft.name.trim() || !draft.type || !draft.district.trim() || !draft.address.trim())) ||
    (view === 'A307' && !created)
  )
    return null

  if (view === 'A305')
    return (
      <form
        className="p-flow"
        onSubmit={(event) => {
          event.preventDefault()
          go('A306')
        }}
      >
        <p className="p2-step" data-progress="half">
          Paso 1 de 2 · Datos del inmueble
        </p>
        <FormField label="Nombre" required>
          {(props) => (
            <Input
              {...props}
              icon="property"
              name="name"
              pattern={String.raw`.*\S.*`}
              title="Escribe el nombre del inmueble."
              value={draft.name}
              onChange={(e) => change('name', e.target.value)}
            />
          )}
        </FormField>
        <FormField label="Tipo de inmueble" required>
          {(props) => (
            <span className="bh-input pc-select">
              <Icon name="home" />
              <select
                {...props}
                name="type"
                value={draft.type}
                onChange={(e) => change('type', e.target.value)}
              >
                <option value="">Selecciona un tipo</option>
                <option>Casa</option>
                <option>Edificio</option>
                <option>Otro</option>
              </select>
              <Icon name="chevronDown" />
            </span>
          )}
        </FormField>
        <FormField label="Distrito" required>
          {(props) => (
            <Input
              {...props}
              icon="location"
              name="district"
              pattern={String.raw`.*\S.*`}
              title="Escribe el distrito."
              value={draft.district}
              onChange={(e) => change('district', e.target.value)}
            />
          )}
        </FormField>
        <FormField label="Dirección privada" required>
          {(props) => (
            <Input
              {...props}
              icon="location"
              name="address"
              pattern={String.raw`.*\S.*`}
              title="Escribe la dirección privada."
              autoComplete="street-address"
              value={draft.address}
              onChange={(e) => change('address', e.target.value)}
            />
          )}
        </FormField>
        <Notice icon="eyeOff">La dirección exacta solo se mostrará si decides publicarla.</Notice>
        <Actions primary="Continuar" secondary="Cancelar" />
      </form>
    )

  if (view === 'A306')
    return (
      <div className="p-flow p2-property-step">
        <p className="p2-step" data-progress="full">
          Paso 2 de 2 · Portada
        </p>
        <Notice icon="home">
          <strong>{draft.name}</strong>
          <br />
          {draft.district} · Lima
        </Notice>
        {preview && <Image src={preview} alt={`Portada de ${draft.name}`} />}
        <div className="p2-photo-actions">
          {(
            [
              ['camera', 'Cámara'],
              ['images', 'Fotos'],
              ['folderOpen', 'Archivos'],
            ] as const
          ).map(([icon, label]) => (
            <button
              key={label}
              type="button"
              onClick={() => {
                if (!file.current) return
                if (label === 'Cámara') file.current.setAttribute('capture', 'environment')
                else file.current.removeAttribute('capture')
                file.current.click()
              }}
            >
              <Icon name={icon} />
              <strong>{label}</strong>
            </button>
          ))}
        </div>
        <input
          ref={file}
          type="file"
          accept="image/png,image/jpeg"
          hidden
          onChange={async (event) => {
            const selected = event.target.files?.[0]
            if (!selected) return
            const current = ++generation.current
            setPhotoLoading(true)
            try {
              await imageUpload(selected)
              if (current === generation.current) {
                setPhoto(selected)
                setPhotoError('')
              }
            } catch (issue) {
              if (current === generation.current)
                setPhotoError(
                  issue instanceof Error ? issue.message : 'No se pudo abrir la imagen.',
                )
            } finally {
              if (current === generation.current) setPhotoLoading(false)
            }
          }}
        />
        <Notice icon="images" tone="info">
          {photo ? photo.name : 'Puedes guardar el inmueble sin foto y agregar una después.'}
        </Notice>
        {photoError && <Notice tone="danger">{photoError}</Notice>}
        {(photo || photoError) && (
          <Button
            variant="link"
            onClick={() => {
              generation.current++
              setPhoto(null)
              setPhotoError('')
              setPhotoLoading(false)
              if (file.current) file.current.value = ''
            }}
          >
            Quitar foto
          </Button>
        )}
        <Actions
          primary={photo ? 'Guardar inmueble' : 'Guardar sin foto'}
          secondary="Volver a los datos"
          accept={() =>
            commit(() => {
              setCreated(save(operationId, { ...draft, photo: photo ?? undefined }))
              go('A307')
            })
          }
          cancel={() => go('A305')}
          disabled={busy || photoLoading || !!photoError}
        />
      </div>
    )

  return (
    <div className="p-flow p2-property-step">
      <div className="p2-property-result">
        <Feedback icon="property" title={`${created?.name} registrada`}>
          Aún no tiene espacios registrados. Añade el primero cuando estés listo.
        </Feedback>
        <Notice icon="location">
          <strong>{created?.district}</strong>
          <br />
          {created?.address}
        </Notice>
      </div>
      <Actions
        primary="Añadir primer espacio"
        icon="plus"
        secondary="Ver inmuebles"
        accept={() => {
          if (created) addUnit(created.id)
        }}
        cancel={() => go('A301')}
      />
    </div>
  )
}
