import { useEffect, useRef, useState } from 'react'
import { Actions, usePrivate } from '../../../entities/session/flow'
import type { DemoProperty } from '../../../entities/property/demo'
import { DemoUnitRepository, type DemoUnit, type UnitDraft } from '../../../entities/unit/demo'
import {
  Button,
  Badge,
  ChoiceRow,
  Feedback,
  FormField,
  Icon,
  Image,
  Input,
  ListRow,
  Notice,
  Overlay,
  Switch,
} from '../../../shared/ui'
import { imageUpload } from '../../../shared/utils/upload'
import { useObjectUrl } from '../../../shared/utils/use-object-url'
import { money, parseCents } from '../../../shared/utils/money'

function PhotoThumbnail({ file }: { file: File }) {
  const src = useObjectUrl(file)
  return src ? <Image src={src} alt={file.name} /> : null
}

export function RegisterUnit({
  properties,
  units,
  initialPropertyId,
  openExisting,
  preparePublication,
}: {
  properties: DemoProperty[]
  units: DemoUnitRepository
  initialPropertyId: string
  openExisting: (unit: DemoUnit) => void
  preparePublication: (unit: DemoUnit) => void
}) {
  const { view, main, go, commit } = usePrivate()
  const [id] = useState(() => globalThis.crypto.randomUUID())
  const [propertyId, setProperty] = useState(initialPropertyId)
  const [type, setType] = useState('')
  const [typeDraft, setTypeDraft] = useState('')
  const [typeError, setTypeError] = useState('')
  const [number, setNumber] = useState('')
  const [floor, setFloor] = useState('')
  const [area, setArea] = useState('')
  const [bedrooms, setBedrooms] = useState('')
  const [bathrooms, setBathrooms] = useState('')
  const [bathroomKind, setBathroomKind] = useState<'' | 'privado' | 'compartido'>('')
  const [furnished, setFurnished] = useState(false)
  const [electricity, setElectricity] = useState(false)
  const [sharedWater, setSharedWater] = useState(false)
  const [rent, setRent] = useState('')
  const [deposit, setDeposit] = useState('')
  const [available, setAvailable] = useState(true)
  const [photos, setPhotos] = useState<File[]>([])
  const [photoError, setPhotoError] = useState('')
  const [photoLoading, setPhotoLoading] = useState(false)
  const [error, setError] = useState('')
  const [duplicate, setDuplicate] = useState<DemoUnit>()
  const [confirmOpen, setConfirmOpen] = useState(false)
  const [created, setCreated] = useState<DemoUnit>()
  const numberRef = useRef<HTMLInputElement>(null)
  const typeRef = useRef<HTMLButtonElement>(null)
  const photoRef = useRef<HTMLInputElement>(null)
  const photoGeneration = useRef(0)
  const previousView = useRef(view)
  useEffect(
    () => () => {
      photoGeneration.current++
    },
    [],
  )
  useEffect(() => {
    if (view === 'A406') setTypeDraft(type)
  }, [view])
  useEffect(() => {
    previousView.current = view
    if (view !== 'A407') return
    setConfirmOpen(false)
    const found = units
      .list()
      .find(
        (unit) =>
          unit.propertyId === propertyId &&
          unit.number.toLocaleLowerCase('es-PE') === number.trim().toLocaleLowerCase('es-PE'),
      )
    if (!found) go('A405', 'El número ya no está repetido.', true)
    else setDuplicate(found)
  }, [view])
  const sameDuplicate =
    !!duplicate &&
    duplicate.propertyId === propertyId &&
    duplicate.number.toLocaleLowerCase('es-PE') === number.trim().toLocaleLowerCase('es-PE')
  const openingDuplicate = view === 'A407' && previousView.current !== 'A407'
  const locationValid = !!(
    propertyId &&
    type &&
    number.trim() &&
    floor &&
    properties.some((p) => p.id === propertyId)
  )
  const featuresValid =
    area.trim() !== '' &&
    Number.isFinite(Number(area)) &&
    Number(area) > 0 &&
    bedrooms.trim() !== '' &&
    Number.isInteger(Number(bedrooms)) &&
    Number(bedrooms) >= 0 &&
    bathrooms.trim() !== '' &&
    Number.isInteger(Number(bathrooms)) &&
    Number(bathrooms) >= 0
  useEffect(() => {
    if (['A408', 'A409'].includes(view) && !locationValid)
      go('A405', 'Completa la ubicación del espacio.', true)
    else if (view === 'A409' && !featuresValid)
      go('A408', 'Completa las características del espacio.', true)
    if (view === 'A410' && !created) go('A301', 'El registro ya no está disponible.', true)
  }, [view])
  if (
    (['A408', 'A409'].includes(view) && !locationValid) ||
    (view === 'A409' && !featuresValid) ||
    (view === 'A410' && !created)
  )
    return null

  if (main === 'A405')
    return (
      <form
        className="p-flow"
        onSubmit={(event) => {
          event.preventDefault()
          if (!type) {
            setTypeError('Elige un tipo de espacio.')
            typeRef.current?.focus()
            return
          }
          if (units.hasNumber(propertyId, number)) {
            const found = units
              .list()
              .find(
                (unit) =>
                  unit.propertyId === propertyId &&
                  unit.number.toLocaleLowerCase('es-PE') ===
                    number.trim().toLocaleLowerCase('es-PE'),
              )
            setDuplicate(found)
            setConfirmOpen(false)
            go('A407')
            return
          }
          setError('')
          go('A408')
        }}
      >
        <p className="p2-step" data-progress="third">
          Paso 1 de 3 · Ubicación
        </p>
        <FormField label="Inmueble" required>
          {(props) => (
            <div className="bh-input pc-select">
              <Icon name="property" />
              <select
                {...props}
                name="property"
                value={propertyId}
                onChange={(e) => {
                  setProperty(e.target.value)
                  setError('')
                }}
              >
                <option value="">Selecciona un inmueble</option>
                {properties.map((property) => (
                  <option key={property.id} value={property.id}>
                    {property.name}
                  </option>
                ))}
              </select>
              <Icon name="chevronDown" />
            </div>
          )}
        </FormField>
        <FormField label="Tipo" required error={typeError}>
          {(props) => (
            <button
              {...props}
              ref={typeRef}
              type="button"
              className="bh-input p2-type-select"
              aria-label={'Elegir tipo de espacio' + (type ? ': ' + type : '')}
              aria-haspopup="dialog"
              aria-required="true"
              onClick={() => {
                setTypeDraft(type)
                go('A406')
              }}
            >
              <Icon name="home" />
              <span>{type || 'Selecciona un tipo'}</span>
              <Icon name="chevronDown" />
            </button>
          )}
        </FormField>
        {view === 'A406' && (
          <Overlay title="Tipo de espacio" open={view === 'A406'} onDismiss={() => history.back()}>
            <div className="p-flow">
              {(
                [
                  ['Departamento', 'property'],
                  ['Minidepartamento', 'home'],
                  ['Habitación', 'bed'],
                ] as const
              ).map(([value, icon]) => (
                <ChoiceRow
                  key={value}
                  name="spaceType"
                  label={value}
                  icon={icon}
                  checked={typeDraft === value}
                  onChange={() => setTypeDraft(value)}
                />
              ))}
              <Button
                full
                disabled={!typeDraft}
                onClick={() => {
                  setType(typeDraft)
                  setTypeError('')
                  history.back()
                }}
              >
                Usar selección
              </Button>
              <Button full variant="link" onClick={() => history.back()}>
                Cancelar
              </Button>
            </div>
          </Overlay>
        )}
        {view === 'A407' && duplicate && (!openingDuplicate || (sameDuplicate && !confirmOpen)) && (
          <Overlay title="Número repetido" open onDismiss={() => history.back()}>
            <div className="p-flow">
              {confirmOpen ? (
                <>
                  <p>Al abrir la ficha existente se descartará este registro sin guardar.</p>
                  <Button
                    full
                    onClick={() => {
                      if (
                        duplicate &&
                        sameDuplicate &&
                        units
                          .list()
                          .some(
                            (unit) => unit.id === duplicate.id && unit.propertyId === propertyId,
                          )
                      )
                        openExisting(duplicate)
                    }}
                  >
                    Descartar y abrir ficha
                  </Button>
                  <Button full variant="link" onClick={() => setConfirmOpen(false)}>
                    Conservar registro
                  </Button>
                </>
              ) : (
                <>
                  <Notice icon="property">
                    {properties.find((property) => property.id === propertyId)?.name} ·{' '}
                    {duplicate?.number}
                    <br />
                    {duplicate?.floor}
                  </Notice>
                  <FormField label="Número" required error={error}>
                    {(props) => (
                      <Input
                        {...props}
                        icon="hash"
                        aria-invalid={sameDuplicate || !!error}
                        value={number}
                        onChange={(event) => {
                          setNumber(event.target.value)
                          setError('')
                        }}
                      />
                    )}
                  </FormField>
                  <Notice icon="circleAlert" tone="danger">
                    Ya existe un espacio con ese número en este inmueble. Elige otro número o abre
                    su ficha.
                  </Notice>
                  <Button
                    full
                    onClick={() => {
                      if (!number.trim()) {
                        setError('Ingresa un número o nombre.')
                        return
                      }
                      setError('')
                      history.back()
                    }}
                  >
                    Corregir número
                  </Button>
                  <Button
                    full
                    variant="link"
                    disabled={!sameDuplicate}
                    onClick={() => setConfirmOpen(true)}
                  >
                    Abrir ficha existente
                  </Button>
                </>
              )}
            </div>
          </Overlay>
        )}
        <FormField label="Número o nombre" required error={error}>
          {(props) => (
            <Input
              {...props}
              icon="hash"
              ref={numberRef}
              name="number"
              pattern={String.raw`.*\S.*`}
              value={number}
              onChange={(e) => {
                setNumber(e.target.value)
                setError('')
              }}
            />
          )}
        </FormField>
        <FormField label="Piso" required>
          {(props) => (
            <div className="bh-input pc-select">
              <Icon name="floor" />
              <select
                {...props}
                name="floor"
                value={floor}
                onChange={(e) => setFloor(e.target.value)}
              >
                <option value="">Selecciona un piso</option>
                <option>Primer piso</option>
                <option>Segundo piso</option>
                <option>Tercer piso</option>
              </select>
              <Icon name="chevronDown" />
            </div>
          )}
        </FormField>
        <Actions primary="Continuar" secondary="Cancelar" cancel={() => go('A301')} />
      </form>
    )

  if (view === 'A408')
    return (
      <form
        className="p-flow"
        onSubmit={(event) => {
          event.preventDefault()
          go('A409')
        }}
      >
        <p className="p2-step" data-progress="two-thirds">
          Paso 2 de 3 · Datos del espacio
        </p>
        <FormField label="Área" required>
          {(props) => (
            <Input
              {...props}
              name="area"
              icon="maximize"
              type="number"
              min="0.01"
              step="0.01"
              value={area}
              onChange={(e) => setArea(e.target.value)}
            />
          )}
        </FormField>
        <FormField label="Dormitorios" required>
          {(props) => (
            <Input
              {...props}
              name="bedrooms"
              icon="bed"
              type="number"
              min="0"
              step="1"
              value={bedrooms}
              onChange={(e) => setBedrooms(e.target.value)}
            />
          )}
        </FormField>
        <FormField label="Baños" required>
          {(props) => (
            <Input
              {...props}
              name="bathrooms"
              icon="bath"
              type="number"
              min="0"
              step="1"
              value={bathrooms}
              onChange={(e) => setBathrooms(e.target.value)}
            />
          )}
        </FormField>
        {['Habitación', 'Minidepartamento'].includes(type) && (
          <FormField label="Tipo de baño">
            {(props) => (
              <select
                {...props}
                className="p2-select"
                value={bathroomKind}
                onChange={(event) => setBathroomKind(event.target.value as typeof bathroomKind)}
              >
                <option value="">Sin especificar</option>
                <option value="privado">Privado</option>
                <option value="compartido">Compartido</option>
              </select>
            )}
          </FormField>
        )}
        <Switch label="Amoblado" checked={furnished} onChange={setFurnished} />
        <Switch label="Medidor de luz propio" checked={electricity} onChange={setElectricity} />
        <Switch label="Agua compartida" checked={sharedWater} onChange={setSharedWater} />
        <Actions primary="Continuar" secondary="Volver" cancel={() => go('A405')} />
      </form>
    )

  if (view === 'A409')
    return (
      <form
        className="p-flow"
        onSubmit={(event) => {
          event.preventDefault()
          if (photoLoading || photoError) return
          if (!locationValid || !featuresValid) {
            go(locationValid ? 'A408' : 'A405', 'Completa los datos del espacio.')
            return
          }
          let rentCents: number
          let depositCents: number
          try {
            rentCents = parseCents(rent)
            depositCents = parseCents(deposit)
          } catch (error) {
            setError(error instanceof Error ? error.message : 'Ingresa importes válidos.')
            return
          }
          setError('')
          const draft: UnitDraft = {
            propertyId,
            type,
            number,
            floor,
            area: Number(area),
            bedrooms: Number(bedrooms),
            bathrooms: Number(bathrooms),
            bathroomKind: ['Habitación', 'Minidepartamento'].includes(type)
              ? bathroomKind || undefined
              : undefined,
            furnished,
            electricity,
            sharedWater,
            rentCents,
            depositCents,
            available,
            photos,
          }
          commit(() => {
            setCreated(units.register(id, draft))
            go('A410')
          })
        }}
      >
        <p className="p2-step" data-progress="full">
          Paso 3 de 3 · Información de alquiler
        </p>
        <FormField label="Alquiler mensual" required error={error}>
          {(props) => (
            <Input
              {...props}
              name="rent"
              icon="payments"
              inputMode="decimal"
              pattern={String.raw`\d+(?:[.,]\d{1,2})?`}
              value={rent}
              onChange={(e) => setRent(e.target.value)}
            />
          )}
        </FormField>
        <FormField label="Garantía sugerida" required>
          {(props) => (
            <Input
              {...props}
              name="deposit"
              icon="shieldCheck"
              inputMode="decimal"
              pattern={String.raw`\d+(?:[.,]\d{1,2})?`}
              value={deposit}
              onChange={(e) => setDeposit(e.target.value)}
            />
          )}
        </FormField>
        <FormField label="Fotos" error={photoError}>
          {(props) => (
            <input
              {...props}
              ref={photoRef}
              name="photos"
              type="file"
              accept="image/png,image/jpeg"
              multiple
              onChange={async (event) => {
                const selected = Array.from(event.target.files ?? [])
                if (selected.length === 0) return
                const current = ++photoGeneration.current
                setPhotoLoading(true)
                try {
                  for (const image of selected) await imageUpload(image)
                  if (current === photoGeneration.current) {
                    setPhotos(selected)
                    setPhotoError('')
                  }
                } catch (issue) {
                  if (current === photoGeneration.current)
                    setPhotoError(
                      issue instanceof Error ? issue.message : 'No se pudo abrir la imagen.',
                    )
                } finally {
                  if (current === photoGeneration.current) setPhotoLoading(false)
                }
              }}
            />
          )}
        </FormField>
        {(photos.length > 0 || photoError) && (
          <div>
            {photos.length > 0 && (
              <>
                <div className="p2-photo-strip">
                  {photos.map((photo, index) => (
                    <PhotoThumbnail key={`${photo.name}-${index}`} file={photo} />
                  ))}
                </div>
                <p>Fotos seleccionadas: {photos.map((photo) => photo.name).join(', ')}</p>
              </>
            )}
            <Button
              variant="link"
              onClick={() => {
                setPhotos([])
                photoGeneration.current++
                setPhotoError('')
                setPhotoLoading(false)
                if (photoRef.current) photoRef.current.value = ''
              }}
            >
              Quitar fotos
            </Button>
          </div>
        )}
        <Switch label="Disponible para alquilar" checked={available} onChange={setAvailable} />
        <Notice icon="eyeOff">El anuncio se publica por separado.</Notice>
        <Actions
          primary="Guardar espacio"
          secondary="Volver"
          disabled={photoLoading || !!photoError}
          cancel={() => go('A408')}
        />
      </form>
    )

  return (
    <div className="p-flow p2-property-step">
      <div className="p2-property-result">
        <Feedback icon="check" title={`${created?.type} ${created?.number} registrado`}>
          {properties.find((p) => p.id === created?.propertyId)?.name}. Ya puedes alquilarlo o
          preparar el anuncio.
        </Feedback>
        {created && (
          <ListRow
            leading="home"
            title={`${created.type} ${created.number}`}
            detail={`${created.area} m² · ${money(created.rentCents)}`}
            end={
              <Badge tone={created.available ? 'success' : 'neutral'}>
                {created.available ? 'Disponible' : 'No disponible'}
              </Badge>
            }
            onOpen={() => openExisting(created)}
          />
        )}
      </div>
      <Actions
        primary="Preparar anuncio"
        icon="publications"
        secondary="Volver a inmuebles"
        accept={() => created && preparePublication(created)}
        cancel={() => go('A301')}
      />
    </div>
  )
}
