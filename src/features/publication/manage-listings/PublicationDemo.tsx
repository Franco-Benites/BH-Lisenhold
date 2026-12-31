'use client'

import { useEffect, useRef, useState, type ReactNode } from 'react'
import { usePrivate } from '../../../entities/session/flow'
import { demoListings, type PublicationSource } from '../../../entities/listing/demo'
import {
  Badge,
  Button,
  ChoiceRow,
  Feedback,
  Icon,
  Image,
  KeyValue,
  ListRow,
  Notice,
  Overlay,
  SegmentedControl,
} from '../../../shared/ui'
import { inputAmount, money, parseCents } from '../../../shared/utils/money'
import './publication-demo.css'

type Projection = { title: string; rentCents: number; description: string; cover: string }
type DraftSnapshot = Projection & {
  id: string
  source: PublicationSource | null
  rent: string
  photoOrder: string[]
  origin: 'A1004' | 'A1017'
}
const photos = ['sala', 'cocina', 'dormitorio', 'balcon']
const photoName = (photo: string) => (photo === 'balcon' ? 'balcón' : photo)
const draftAmount = (rent: string) => {
  try {
    const cents = parseCents(rent.trim())
    return cents > 0 ? money(cents) : 'Importe por revisar'
  } catch {
    return 'Importe por revisar'
  }
}
const otherSpaces: PublicationSource[] = demoListings.slice(1).map((listing, index) => ({
  id: listing.id,
  name: listing.name,
  number: index === 0 ? '102' : '303',
  kind: listing.kind,
  district: listing.district,
  rentCents: listing.rentCents,
  area: listing.area,
  bedrooms: listing.bedrooms,
  bathrooms: 1,
  bathroom: listing.bathroom,
}))
const casaSpace: PublicationSource = {
  ...demoListings[0],
  number: '301',
  bathrooms: 1,
}

export function PublicationDemo({
  renderPreview,
  renderSchedule,
  initialSource = null,
  onSourceChange,
  newRequest = 0,
}: {
  renderPreview: (
    projection: Projection,
    onBack: () => void,
    source?: PublicationSource | null,
  ) => ReactNode
  renderSchedule?: (onClose: () => void) => ReactNode
  initialSource?: PublicationSource | null
  onSourceChange?: (source: PublicationSource | null) => void
  newRequest?: number
}) {
  const { main: requestedMain, go } = usePrivate()
  const [source, setSource] = useState(initialSource)
  const [publishedSource, setPublishedSource] = useState<PublicationSource | null>(
    requestedMain === 'A1014' ? initialSource : null,
  )
  const [title, setTitle] = useState(initialSource?.name ?? 'Casa Grau')
  const [rent, setRent] = useState(initialSource ? inputAmount(initialSource.rentCents) : '1800')
  const [description, setDescription] = useState(
    initialSource ? '' : 'Departamento amoblado de dos dormitorios con balcón.',
  )
  const [rentCents, setRentCents] = useState(initialSource?.rentCents ?? 180000)
  const [cover, setCover] = useState(initialSource ? '' : 'sala')
  const [photoOrder, setPhotoOrder] = useState(photos)
  const [photoBeforeOrganize, setPhotoBeforeOrganize] = useState<{
    cover: string
    order: string[]
  } | null>(null)
  const [error, setError] = useState('')
  const [paused, setPaused] = useState(requestedMain === 'A1014')
  const [tab, setTab] = useState(0)
  const [managementTab, setManagementTab] = useState(0)
  const [scheduleHelpOpen, setScheduleHelpOpen] = useState(false)
  const [drafts, setDrafts] = useState<DraftSnapshot[]>(() =>
    initialSource && requestedMain !== 'A1014'
      ? [
          {
            id: 'initial',
            source: initialSource,
            title: initialSource.name,
            rent: inputAmount(initialSource.rentCents),
            rentCents: initialSource.rentCents,
            description: '',
            cover: '',
            photoOrder: [...photos],
            origin: 'A1017',
          },
        ]
      : [],
  )
  const [activeDraftId, setActiveDraftId] = useState<string | null>(
    initialSource && requestedMain !== 'A1014' ? 'initial' : null,
  )
  const nextDraftId = useRef(0)
  const previousNewRequest = useRef(newRequest)
  const [previewOrigin, setPreviewOrigin] = useState<'A1002' | 'A1008' | 'A1012' | 'A1019'>('A1008')
  const [catalogPreviewSource, setCatalogPreviewSource] = useState<PublicationSource | null>(null)
  const [catalogKind, setCatalogKind] = useState('Todos')
  const [catalogQuery, setCatalogQuery] = useState('')
  const [catalogOrder, setCatalogOrder] = useState('relevancia')
  const [qrOrigin, setQrOrigin] = useState<'A1010' | 'A1011'>('A1011')
  const [listingQrReturn, setListingQrReturn] = useState<'A1002' | 'A1009'>('A1002')
  const [simulatedCopy, setSimulatedCopy] = useState(false)
  const [photoOrigin, setPhotoOrigin] = useState<'A1004' | 'A1012' | 'A1017'>('A1004')
  const [draftOrigin, setDraftOrigin] = useState<'A1004' | 'A1017'>('A1017')
  const [published, setPublished] = useState<Projection>({
    title: requestedMain === 'A1014' && initialSource ? initialSource.name : 'Casa Grau',
    rentCents: requestedMain === 'A1014' && initialSource ? initialSource.rentCents : 180000,
    description:
      requestedMain === 'A1014' && initialSource
        ? ''
        : 'Departamento amoblado de dos dormitorios con balcón.',
    cover: requestedMain === 'A1014' && initialSource ? '' : 'sala',
  })
  const qrSummary = useRef<HTMLDivElement>(null)
  const shareSummary = useRef<HTMLDivElement>(null)
  const organizeTrigger = useRef<HTMLButtonElement>(null)
  const removeDraftTrigger = useRef<HTMLButtonElement>(null)
  const addPhotoTrigger = useRef<HTMLButtonElement>(null)
  const pauseTrigger = useRef<HTMLButtonElement>(null)
  const previousView = useRef(requestedMain)
  const shareOpen = ['A1010', 'A1011', 'A1021'].includes(requestedMain)
  const main =
    requestedMain === 'A1018' || requestedMain === 'A1022'
      ? 'A1005'
      : requestedMain === 'A1020'
        ? draftOrigin
        : requestedMain === 'A1023'
          ? 'A1012'
          : requestedMain === 'A1010' || (requestedMain === 'A1021' && qrOrigin === 'A1010')
            ? listingQrReturn
            : requestedMain === 'A1013'
              ? 'A1002'
              : requestedMain === 'A1011' || requestedMain === 'A1021'
                ? 'A1001'
                : requestedMain
  const catalogItems = [
    {
      source: null,
      name: published.title,
      kind: publishedSource?.kind ?? 'Departamento',
      district: publishedSource?.district ?? 'Barranco',
      rentCents: published.rentCents,
      area: publishedSource?.area ?? 68,
      bedrooms: publishedSource?.bedrooms ?? 2,
      photo: publishedSource ? '' : `/casa-grau/${published.cover}.webp`,
    },
    ...[casaSpace, ...otherSpaces]
      .filter((item) => item.id !== (publishedSource?.id ?? 'casa-grau'))
      .map((item) => ({
        source: item,
        name: item.name,
        kind: item.kind,
        district: item.district,
        rentCents: item.rentCents,
        area: item.area,
        bedrooms: item.bedrooms,
        photo: item.id === 'casa-grau' ? '/casa-grau/sala.webp' : '',
      })),
  ]
  const catalogKinds = ['Todos', ...new Set(catalogItems.map((item) => item.kind))]
  const filteredCatalogItems = catalogItems.filter(
    (item) =>
      (catalogKind === 'Todos' || item.kind === catalogKind) &&
      `${item.name} ${item.kind} ${item.district}`
        .toLocaleLowerCase('es-PE')
        .includes(catalogQuery.trim().toLocaleLowerCase('es-PE')),
  )
  const shownCatalogItems =
    catalogOrder === 'precio'
      ? [...filteredCatalogItems].sort((a, b) => a.rentCents - b.rentCents)
      : filteredCatalogItems

  useEffect(() => {
    const previous = previousView.current
    previousView.current = requestedMain
    if (requestedMain === 'A1003' && previous !== 'A1003') setActiveDraftId(null)
    if (previous === 'A1018' && requestedMain !== 'A1018' && photoBeforeOrganize) {
      setCover(photoBeforeOrganize.cover)
      setPhotoOrder(photoBeforeOrganize.order)
      setPhotoBeforeOrganize(null)
    }
    if (requestedMain === 'A1021' && ['A1010', 'A1011'].includes(previous)) {
      shareSummary.current?.focus()
    } else if (previous === 'A1021' && ['A1010', 'A1011'].includes(requestedMain)) {
      qrSummary.current?.focus()
    }
  }, [requestedMain, photoBeforeOrganize])

  const changeSource = (next: PublicationSource | null) => {
    setSource(next)
    onSourceChange?.(next)
  }
  const chooseSpace = (next: PublicationSource | null) => {
    changeSource(next)
    setTitle(next?.name ?? 'Casa Grau')
    setRent(next ? inputAmount(next.rentCents) : '1800')
    setRentCents(next?.rentCents ?? 180000)
    setDescription(next ? '' : 'Departamento amoblado de dos dormitorios con balcón.')
    setCover(next ? '' : 'sala')
    setPhotoOrder(photos)
  }
  const saveDraft = () => {
    const id = activeDraftId ?? `local-${++nextDraftId.current}`
    const origin =
      main === 'A1017' || (main === 'A1005' && photoOrigin === 'A1017') ? 'A1017' : 'A1004'
    const snapshot: DraftSnapshot = {
      id,
      source,
      title,
      rent,
      rentCents,
      description,
      cover,
      photoOrder: [...photoOrder],
      origin,
    }
    setDrafts((current) =>
      current.some((item) => item.id === id)
        ? current.map((item) => (item.id === id ? snapshot : item))
        : [...current, snapshot],
    )
    setActiveDraftId(id)
    setTab(1)
    go('A1015')
  }
  const openDraft = (item: DraftSnapshot) => {
    changeSource(item.source)
    setTitle(item.title)
    setRent(item.rent)
    setRentCents(item.rentCents)
    setDescription(item.description)
    setCover(item.cover)
    setPhotoOrder([...item.photoOrder])
    setPhotoOrigin(item.origin)
    setActiveDraftId(item.id)
    setError('')
    go(item.origin)
  }
  useEffect(() => {
    if (previousNewRequest.current === newRequest) return
    previousNewRequest.current = newRequest
    setActiveDraftId(null)
    setError('')
    chooseSpace(null)
  }, [newRequest])
  const moveCover = (direction: -1 | 1) => {
    setPhotoOrder((current) => {
      const from = current.indexOf(cover)
      const to = from + direction
      if (from < 0 || to < 0 || to >= current.length) return current
      const reordered = [...current]
      ;[reordered[from], reordered[to]] = [reordered[to], reordered[from]]
      return reordered
    })
  }
  const cancelPhotoOrder = () => {
    if (photoBeforeOrganize) {
      setCover(photoBeforeOrganize.cover)
      setPhotoOrder(photoBeforeOrganize.order)
      setPhotoBeforeOrganize(null)
    }
    go('A1005')
  }
  useEffect(() => {
    if (initialSource === null && source !== null) {
      setSource(null)
      setActiveDraftId(null)
      setTitle('Casa Grau')
      setRent('1800')
      setRentCents(180000)
      setDescription('Departamento amoblado de dos dormitorios con balcón.')
      setCover('sala')
      setPhotoOrder(photos)
    }
  }, [initialSource])

  const openPreview = (origin: 'A1002' | 'A1008' | 'A1012' | 'A1019') => {
    setPreviewOrigin(origin)
    go('A1007')
  }
  const validate = (destination: 'photos' | 'save' | 'preview' = 'photos') => {
    try {
      const cents = parseCents(rent.trim())
      if (!title.trim() || cents <= 0) throw new Error()
      setRentCents(cents)
      setError('')
      if (destination === 'save') {
        setPublished({ title: title.trim(), rentCents: cents, description, cover })
        setPublishedSource(source)
        go('A1002')
      } else if (destination === 'preview') {
        openPreview('A1012')
      } else {
        setPhotoOrigin(main === 'A1017' ? 'A1017' : 'A1004')
        go('A1005')
      }
    } catch {
      setError('Escribe un nombre y un alquiler mayor que cero, con hasta dos decimales.')
    }
  }
  if (main === 'A1007')
    return (
      <>
        {renderPreview(
          previewOrigin === 'A1019' && catalogPreviewSource
            ? {
                title: catalogPreviewSource.name,
                rentCents: catalogPreviewSource.rentCents,
                description: '',
                cover: 'sala',
              }
            : previewOrigin === 'A1002' || previewOrigin === 'A1019'
              ? published
              : { title, rentCents, description, cover },
          () => go(previewOrigin),
          previewOrigin === 'A1019' && catalogPreviewSource
            ? catalogPreviewSource
            : previewOrigin === 'A1002' || previewOrigin === 'A1019'
              ? publishedSource
              : source,
        )}
      </>
    )

  return (
    <div className="p-flow publication-demo">
      <Notice icon="info">
        Demostración en memoria: no se publica, envía ni guarda información real.
      </Notice>
      {['A1003', 'A1004', 'A1005'].includes(main) && (
        <div
          className="publication-progress"
          role="progressbar"
          aria-label="Pasos del anuncio de ejemplo"
          aria-valuemin={1}
          aria-valuemax={3}
          aria-valuenow={main === 'A1003' ? 1 : main === 'A1004' ? 2 : 3}
        >
          {[1, 2, 3].map((step) => (
            <span
              key={step}
              data-complete={step <= (main === 'A1003' ? 1 : main === 'A1004' ? 2 : 3)}
            />
          ))}
        </div>
      )}
      {(main === 'A1001' || main === 'A1015') && (
        <>
          <SegmentedControl
            label="Estado del anuncio de ejemplo"
            items={['Publicados', 'Borradores', 'En pausa']}
            value={main === 'A1015' ? 1 : tab}
            onChange={(index) => {
              setTab(index)
              go(index === 1 ? 'A1015' : 'A1001')
            }}
          />
          {main === 'A1001' && ((tab === 0 && !paused) || (tab === 2 && paused)) && (
            <ListRow
              leading={publishedSource ? 'building' : undefined}
              leadingMedia={
                publishedSource ? undefined : (
                  <Image
                    src={`/casa-grau/${published.cover}.webp`}
                    alt=""
                    ratio="1 / 1"
                    className="publication-thumb"
                  />
                )
              }
              title={`${published.title} · ${publishedSource?.kind ?? 'Departamento'}`}
              detail={`${publishedSource?.district ?? 'Barranco'} · ${publishedSource?.number ?? '301'} · ${money(published.rentCents)} · ejemplo`}
              onOpen={() => go(paused ? 'A1014' : 'A1002')}
            />
          )}
          {main === 'A1015' &&
            drafts.map((item) => (
              <ListRow
                key={item.id}
                leading={item.source ? 'pencil' : undefined}
                leadingMedia={
                  item.source ? undefined : (
                    <Image
                      src={`/casa-grau/${item.cover}.webp`}
                      alt=""
                      ratio="1 / 1"
                      className="publication-thumb"
                    />
                  )
                }
                title={`Borrador de ejemplo · ${item.title} · ${item.source?.number ?? '301'}`}
                detail={
                  item.source
                    ? `${item.source.kind} ${item.source.number} · ${item.source.district} · ${draftAmount(item.rent)}`
                    : `Barranco · ${draftAmount(item.rent)} · Solo durante esta sesión`
                }
                onOpen={() => openDraft(item)}
              />
            ))}
          {main === 'A1015' && drafts.length > 0 && (
            <Notice icon="shieldCheck">
              Los borradores son temporales y no se envían ni se publican.
            </Notice>
          )}
          {((main === 'A1015' && drafts.length === 0) ||
            (main === 'A1001' && ((tab === 2 && !paused) || (tab === 0 && paused)))) && (
            <p>No hay anuncios de ejemplo en esta categoría.</p>
          )}
          <Button
            full
            icon="plus"
            onClick={() => {
              setActiveDraftId(null)
              chooseSpace(null)
              go('A1003')
            }}
          >
            Nuevo anuncio
          </Button>
          <Button full variant="soft" icon="qr" onClick={() => go('A1011')}>
            Compartir catálogo
          </Button>
          <Button full variant="link" icon="calendar" onClick={() => go('A1101')}>
            Ver agenda de visitas de ejemplo
          </Button>
        </>
      )}
      {main === 'A1002' && (
        <>
          {publishedSource ? (
            <p>Sin foto autorizada para este espacio de ejemplo.</p>
          ) : (
            <Image
              src={`/casa-grau/${published.cover}.webp`}
              alt={`Portada de ${published.title}`}
              ratio="16 / 9"
              className="publication-hero publication-management-cover"
            />
          )}
          <h3>
            {published.title} ·{' '}
            {publishedSource
              ? `${publishedSource.kind} ${publishedSource.number}`
              : 'Departamento 301'}
          </h3>
          <p>{publishedSource?.district ?? 'Barranco'} · Lima</p>
          <div className="publication-management-price">
            <p>
              <strong>{money(published.rentCents)}</strong> al mes
            </p>
            <Badge tone="success">Publicado · ejemplo</Badge>
          </div>
          <SegmentedControl
            label="Información del anuncio de ejemplo"
            items={['Anuncio', 'Visitas', 'Actividad']}
            value={managementTab}
            onChange={setManagementTab}
          />
          {managementTab === 0 ? (
            <>
              {!publishedSource && (
                <div className="publication-management-gallery" aria-label="Fotos de Casa Grau">
                  {photos.slice(0, 3).map((item) => (
                    <Image
                      key={item}
                      src={`/casa-grau/${item}.webp`}
                      alt={photoName(item)}
                      ratio="4 / 3"
                    />
                  ))}
                </div>
              )}
              <ListRow leading="eye" title="Vista pública" onOpen={() => openPreview('A1002')} />
              <ListRow
                leading="qr"
                title="Compartir QR"
                onOpen={() => {
                  setListingQrReturn('A1002')
                  go('A1010')
                }}
              />
              <ListRow leading="history" title="Actividad de ejemplo" onOpen={() => go('A1016')} />
              <ListRow
                leading="calendar"
                title="Horarios de visita"
                detail="Abrir demostración independiente"
                onOpen={() => setScheduleHelpOpen(true)}
              />
              <Button
                full
                onClick={() => {
                  setTitle(published.title)
                  setRent(inputAmount(published.rentCents))
                  setRentCents(published.rentCents)
                  setDescription(published.description)
                  setCover(published.cover)
                  changeSource(publishedSource)
                  go('A1012')
                }}
              >
                Editar anuncio de ejemplo
              </Button>
              <Button ref={pauseTrigger} full variant="link" onClick={() => go('A1013')}>
                Pausar publicación de ejemplo
              </Button>
            </>
          ) : managementTab === 1 ? (
            <>
              <Notice icon="calendar">
                La agenda real no está integrada; puedes explorar visitas de ejemplo.
              </Notice>
              <Button full variant="soft" onClick={() => go('A1101')}>
                Ver agenda de ejemplo
              </Button>
            </>
          ) : (
            <>
              <p>No hay actividad real para este anuncio de ejemplo.</p>
              <Button full variant="soft" onClick={() => go('A1016')}>
                Ver actividad de ejemplo
              </Button>
            </>
          )}
        </>
      )}
      {main === 'A1003' && (
        <>
          <p className="publication-step">Paso 1 de 3 · Elige un espacio</p>
          <ListRow
            leading={source ? 'building' : undefined}
            leadingMedia={
              source ? undefined : (
                <Image
                  src="/casa-grau/sala.webp"
                  alt=""
                  ratio="1 / 1"
                  className="publication-thumb"
                />
              )
            }
            title={`${source?.name ?? 'Casa Grau'} · ${source?.number ?? '301'}`}
            detail={`${source?.district ?? 'Barranco'} · ${money(source?.rentCents ?? 180000)}`}
            end={<Badge>Ejemplo</Badge>}
          />
          <ChoiceRow
            label="Departamento 301 · Casa Grau"
            icon="building"
            name="example-space"
            checked={source === null}
            onChange={() => chooseSpace(null)}
          />
          {otherSpaces.map((item) => (
            <ChoiceRow
              key={item.id}
              label={`${item.kind} ${item.number} · ${item.district}`}
              icon="building"
              name="example-space"
              checked={source?.id === item.id}
              onChange={() => chooseSpace(item)}
            />
          ))}
          <Notice icon="info">La disponibilidad real debe verificarse en el servicio.</Notice>
          <div className="p-actions">
            <Button full onClick={() => go('A1004')}>
              Continuar
            </Button>
            <Button full variant="link" onClick={saveDraft}>
              Guardar borrador de ejemplo
            </Button>
          </div>
        </>
      )}
      {(main === 'A1004' || main === 'A1012' || main === 'A1017') && (
        <>
          {main === 'A1004' && (
            <p className="publication-step">Paso 2 de 3 · Información pública</p>
          )}
          {main === 'A1017' && source && (
            <div className="publication-missing-cover">
              <Icon name="images" />
              <strong>{title || 'Borrador de ejemplo'}</strong>
              <span>
                Espacio: {source.kind} {source.number} · {source.district}
              </span>
              <span>Sin foto autorizada para este espacio de ejemplo</span>
            </div>
          )}
          {main === 'A1017' && !source && (
            <div className="publication-cover">
              <Image
                src={`/casa-grau/${cover}.webp`}
                alt=""
                ratio="16 / 9"
                className="publication-hero"
              />
              <div className="publication-cover-label">
                <strong>{title || 'Borrador de ejemplo'}</strong>
                <span>Departamento 301 · Barranco</span>
              </div>
            </div>
          )}
          {main === 'A1012' && (
            <div className="publication-review-summary">
              {publishedSource ? (
                <div className="publication-no-photo">Sin foto</div>
              ) : (
                <Image
                  src={`/casa-grau/${published.cover}.webp`}
                  alt=""
                  ratio="1 / 1"
                  className="publication-thumb"
                />
              )}
              <div>
                <h3>
                  {published.title} · {publishedSource?.number ?? '301'}
                </h3>
                <p>{publishedSource?.district ?? 'Barranco'}</p>
                <Badge tone="success">Publicado · ejemplo</Badge>
              </div>
            </div>
          )}
          <div className="publication-fields">
            <label htmlFor="publication-name">Nombre del anuncio</label>
            <input
              id="publication-name"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              aria-invalid={!!error || undefined}
              aria-describedby={error ? 'publication-error' : undefined}
            />
            <label htmlFor="publication-rent">Alquiler mensual en soles</label>
            <input
              id="publication-rent"
              inputMode="decimal"
              value={rent}
              onChange={(e) => setRent(e.target.value)}
              aria-invalid={!!error || undefined}
              aria-describedby={error ? 'publication-error' : undefined}
            />
            <label htmlFor="publication-description">Descripción</label>
            <textarea
              id="publication-description"
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </div>
          {error && (
            <p role="alert" id="publication-error">
              {error}
            </p>
          )}
          {main !== 'A1012' && (
            <>
              <button
                type="button"
                role="switch"
                aria-checked="false"
                className="pc-between pc-switch"
                disabled
              >
                Mostrar dirección exacta
                <span />
              </button>
              <Notice icon="location">
                En esta demostración se muestra solo el distrito de {source?.district ?? 'Barranco'}
                ; la dirección exacta no está disponible.
              </Notice>
            </>
          )}
          {main === 'A1012' && (
            <>
              <ListRow
                leading="images"
                title="Fotos y recorrido"
                onOpen={() => {
                  setPhotoOrigin('A1012')
                  go('A1005')
                }}
              />
              <ListRow
                leading="location"
                title="Ubicación pública"
                detail={source?.district ?? 'Barranco'}
                onOpen={() => go('A1023')}
              />
              <Button full onClick={() => validate('save')}>
                Guardar cambios de ejemplo
              </Button>
              <Button full variant="link" onClick={() => validate('preview')}>
                Vista pública
              </Button>
            </>
          )}
          {main === 'A1004' && (
            <Button full onClick={() => validate()}>
              Continuar a fotos
            </Button>
          )}
          {main !== 'A1012' && (
            <Button full variant="link" onClick={saveDraft}>
              Guardar borrador de ejemplo
            </Button>
          )}
          {main === 'A1017' && (
            <Button full variant="soft" onClick={() => validate()}>
              Continuar a fotos
            </Button>
          )}
          {(main === 'A1017' || (main === 'A1004' && activeDraftId !== null)) && (
            <Button
              ref={removeDraftTrigger}
              full
              variant="link"
              onClick={() => {
                setDraftOrigin(main === 'A1004' ? 'A1004' : 'A1017')
                go('A1020')
              }}
            >
              Eliminar borrador de ejemplo
            </Button>
          )}
        </>
      )}
      {main === 'A1005' && (
        <>
          <p className="publication-step">Paso 3 de 3 · Selecciona una portada</p>
          {source ? (
            <p>Sin fotos autorizadas para este espacio de ejemplo. Puedes continuar sin fotos.</p>
          ) : (
            <>
              <div className="publication-cover">
                <Image
                  src={`/casa-grau/${cover}.webp`}
                  alt={`Portada: ${cover}`}
                  ratio="16 / 9"
                  className="publication-hero"
                />
                <div className="publication-cover-label">
                  <strong>
                    {photoName(cover).charAt(0).toUpperCase() + photoName(cover).slice(1)}
                  </strong>
                  <span>
                    Portada actual · {photoOrder.indexOf(cover) + 1} de {photoOrder.length}
                  </span>
                </div>
              </div>
              <div className="publication-photos">
                {photoOrder.map((item) => (
                  <button
                    key={item}
                    type="button"
                    aria-label={`Usar ${photoName(item)} como portada`}
                    aria-pressed={cover === item}
                    onClick={() => setCover(item)}
                  >
                    <Image src={`/casa-grau/${item}.webp`} alt="" ratio="1 / 1" />
                  </button>
                ))}
              </div>
            </>
          )}
          <div className="publication-photo-actions">
            <Button
              ref={addPhotoTrigger}
              variant="soft"
              icon="plus"
              aria-label="Añadir fotos de ejemplo"
              onClick={() => go('A1022')}
            >
              Añadir fotos
            </Button>
            {!source && (
              <Button
                ref={organizeTrigger}
                variant="soft"
                icon="images"
                aria-label="Ordenar fotos"
                onClick={() => {
                  setPhotoBeforeOrganize({ cover, order: photoOrder })
                  go('A1018')
                }}
              >
                Ordenar
              </Button>
            )}
          </div>
          <ListRow
            leading="tour"
            title="Recorrido 360°"
            detail="No disponible en esta demostración"
            onOpen={() => go('A1006')}
          />
          <Button full onClick={() => go(photoOrigin === 'A1012' ? 'A1012' : 'A1008')}>
            {photoOrigin === 'A1012' ? 'Volver a edición' : 'Revisar anuncio'}
          </Button>
          <Button full variant="link" onClick={saveDraft}>
            Guardar borrador de ejemplo
          </Button>
        </>
      )}
      {main === 'A1006' && (
        <>
          {!source && (
            <div className="publication-cover">
              <Image
                src="/casa-grau/sala.webp"
                alt="Sala de Casa Grau"
                ratio="16 / 9"
                className="publication-hero"
              />
              <div className="publication-cover-label">
                <strong>Sala principal</strong>
                <span>Foto fija de ejemplo</span>
              </div>
            </div>
          )}
          <div className="publication-fields">
            <label htmlFor="unavailable-tour">Enlace al recorrido</label>
            <input id="unavailable-tour" value="No disponible en esta demostración" disabled />
          </div>
          <Button full variant="soft" disabled>
            Abrir vista previa
          </Button>
          <button
            type="button"
            role="switch"
            aria-checked="false"
            className="pc-between pc-switch"
            disabled
          >
            Mostrar en el anuncio <span />
          </button>
          <Notice icon="info">
            No hay un recorrido disponible. No se abre ni se valida ningún enlace externo.
          </Notice>
          <Button full variant="soft" onClick={() => go('A1005')}>
            Volver a fotos
          </Button>
        </>
      )}
      <Overlay
        title="Organizar fotos"
        open={requestedMain === 'A1018'}
        onDismiss={cancelPhotoOrder}
        returnFocus={organizeTrigger}
      >
        <div className="p-flow">
          {source ? (
            <p>Este espacio de ejemplo no tiene fotos autorizadas para organizar.</p>
          ) : (
            <>
              <p>
                Selecciona una portada y cambia su posición entre las cuatro fotos de Casa Grau.
              </p>
              <div className="publication-cover">
                <Image
                  src={`/casa-grau/${cover}.webp`}
                  alt={`Foto seleccionada: ${photoName(cover)}`}
                  ratio="16 / 9"
                  className="publication-hero"
                />
                <div className="publication-cover-label">
                  <strong>
                    {photoName(cover).charAt(0).toUpperCase() + photoName(cover).slice(1)}
                  </strong>
                  <span>
                    Foto {photoOrder.indexOf(cover) + 1} de {photoOrder.length} · portada
                  </span>
                </div>
              </div>
              <div className="publication-photos">
                {photoOrder.map((item) => (
                  <button
                    key={item}
                    type="button"
                    aria-label={`Elegir ${photoName(item)} como portada`}
                    aria-pressed={cover === item}
                    onClick={() => setCover(item)}
                  >
                    <Image src={`/casa-grau/${item}.webp`} alt="" ratio="1 / 1" />
                  </button>
                ))}
              </div>
              <Button
                variant="soft"
                disabled={photoOrder.indexOf(cover) <= 0}
                onClick={() => moveCover(-1)}
              >
                Mover foto seleccionada antes
              </Button>
              <Button
                variant="soft"
                disabled={photoOrder.indexOf(cover) >= photoOrder.length - 1}
                onClick={() => moveCover(1)}
              >
                Mover foto seleccionada después
              </Button>
            </>
          )}
          <Button
            full
            onClick={() => {
              setPhotoBeforeOrganize(null)
              go('A1005')
            }}
          >
            Guardar selección de ejemplo
          </Button>
        </div>
      </Overlay>
      <Overlay
        title="Agregar fotos"
        open={requestedMain === 'A1022'}
        onDismiss={() => go('A1005')}
        returnFocus={addPhotoTrigger}
      >
        <div className="p-flow">
          {!source && (
            <div className="publication-photos" aria-label="Fotos autorizadas de ejemplo">
              {photoOrder.map((item) => (
                <Image
                  key={item}
                  src={`/casa-grau/${item}.webp`}
                  alt={photoName(item)}
                  ratio="1 / 1"
                />
              ))}
            </div>
          )}
          <p>
            {source
              ? 'No hay fotos autorizadas para este espacio de ejemplo; esta demostración no incorpora archivos.'
              : 'Esta demostración ya contiene las cuatro fotos autorizadas y no incorpora archivos.'}
          </p>
          <Button full onClick={() => go('A1005')}>
            Volver a fotos
          </Button>
        </div>
      </Overlay>
      <Overlay
        title="Ubicación pública"
        open={requestedMain === 'A1023'}
        onDismiss={() => go('A1012')}
      >
        <div className="p-flow">
          <div className="publication-share-summary">
            <Icon name="location" />
            <div>
              <strong>{published.title}</strong>
              <p>{source?.district ?? 'Barranco'}, Lima</p>
            </div>
          </div>
          <ChoiceRow
            label="Solo distrito"
            icon="location"
            name="public-location"
            checked
            onChange={() => {}}
          />
          <label className="pc-choice">
            <Icon name="home" />
            <span>Dirección completa · no disponible</span>
            <input type="radio" name="public-location" disabled />
          </label>
          <p>
            Solo se muestra el distrito de {source?.district ?? 'Barranco'}. La dirección exacta
            requiere datos y permisos del servicio.
          </p>
          <Button full onClick={() => go('A1012')}>
            Conservar distrito de ejemplo
          </Button>
        </div>
      </Overlay>
      <Overlay
        title="Eliminar borrador"
        open={requestedMain === 'A1020'}
        onDismiss={() => go(draftOrigin)}
        returnFocus={removeDraftTrigger}
      >
        <div className="p-flow">
          <div className="publication-share-summary">
            <Icon name="building" />
            <div>
              <strong>
                {title || 'Borrador de ejemplo'} · {source?.number ?? '301'}
              </strong>
              <p>{source?.district ?? 'Barranco'} · Borrador de ejemplo</p>
            </div>
          </div>
          <p>Solo se quitará el borrador temporal. El espacio de ejemplo no se elimina.</p>
          <Button
            full
            variant="destructive"
            onClick={() => {
              setDrafts((current) => current.filter((item) => item.id !== activeDraftId))
              setActiveDraftId(null)
              setTab(1)
              go('A1015')
            }}
          >
            Eliminar borrador de ejemplo
          </Button>
          <Button full variant="link" onClick={() => go(draftOrigin)}>
            Conservar borrador
          </Button>
        </div>
      </Overlay>
      {main === 'A1016' && (
        <>
          {!publishedSource && (
            <div className="publication-cover">
              <Image
                src={`/casa-grau/${published.cover}.webp`}
                alt={`Portada de ${published.title}`}
                ratio="16 / 9"
                className="publication-hero"
              />
              <div className="publication-cover-label">
                <strong>{published.title}</strong>
                <span>Barranco · 301</span>
              </div>
            </div>
          )}
          <SegmentedControl
            label="Información del anuncio de ejemplo"
            items={['Anuncio', 'Visitas', 'Actividad']}
            value={2}
            onChange={(index) => {
              if (index !== 2) {
                setManagementTab(index)
                go('A1002')
              }
            }}
          />
          <h3>Actividad de ejemplo</h3>
          <p>Las cifras y eventos son ilustrativos; no hay actividad ni visitas reales.</p>
          <div className="publication-activity-metrics" aria-label="Indicadores de ejemplo">
            <div>
              <span>Vistas de ejemplo</span>
              <strong>124</strong>
            </div>
            <div>
              <span>Solicitudes de ejemplo</span>
              <strong>4</strong>
            </div>
          </div>
          <h4>Actividad reciente de ejemplo</h4>
          <ul className="publication-activity-list">
            <li>Visita de ejemplo</li>
            <li>Galería actualizada de ejemplo</li>
            <li>Anuncio de ejemplo preparado</li>
          </ul>
          <Button full onClick={() => go('A1101')}>
            Ver visitas de ejemplo
          </Button>
          <Button
            full
            variant="soft"
            onClick={() => {
              setManagementTab(0)
              go('A1002')
            }}
          >
            Volver al anuncio
          </Button>
        </>
      )}
      {main === 'A1019' && (
        <div className="publication-catalog p-flow">
          <div className="publication-catalog-brand">BH-Lisenhold</div>
          <h1 tabIndex={-1}>Catálogo público de ejemplo</h1>
          <p>Esta vista previa no cambia guardados ni el catálogo público.</p>
          <label htmlFor="publication-catalog-search">Buscar por espacio o distrito</label>
          <input
            id="publication-catalog-search"
            type="search"
            value={catalogQuery}
            onChange={(event) => setCatalogQuery(event.target.value)}
            placeholder="Por ejemplo, Barranco"
          />
          <div className="publication-catalog-kinds" role="group" aria-label="Tipo de espacio">
            {catalogKinds.map((kind) => (
              <button
                key={kind}
                type="button"
                aria-pressed={catalogKind === kind}
                onClick={() => setCatalogKind(kind)}
              >
                {kind}
              </button>
            ))}
          </div>
          <label htmlFor="publication-catalog-order">Ordenar espacios de ejemplo</label>
          <select
            id="publication-catalog-order"
            value={catalogOrder}
            onChange={(event) => setCatalogOrder(event.target.value)}
          >
            <option value="relevancia">Relevancia</option>
            <option value="precio">Menor precio</option>
          </select>
          <h2 aria-live="polite">
            {shownCatalogItems.length
              ? `${shownCatalogItems.length} ${shownCatalogItems.length === 1 ? 'espacio' : 'espacios'} de ejemplo`
              : 'Sin resultados'}
          </h2>
          {shownCatalogItems.length ? (
            <div className="publication-catalog-grid">
              {shownCatalogItems.map((item) => (
                <button
                  className="publication-catalog-card"
                  key={item.source?.id ?? 'publicado'}
                  type="button"
                  onClick={() => {
                    setCatalogPreviewSource(item.source)
                    openPreview('A1019')
                  }}
                >
                  {item.photo ? (
                    <Image src={item.photo} alt="" ratio="4 / 3" />
                  ) : (
                    <span className="publication-catalog-no-photo">Sin foto de ejemplo</span>
                  )}
                  <span className="publication-catalog-card-copy">
                    <strong>{item.name}</strong>
                    <span>
                      {item.kind} · {item.district}
                    </span>
                    <span>
                      {item.bedrooms} {item.bedrooms === 1 ? 'dormitorio' : 'dormitorios'} ·{' '}
                      {item.area} m²
                    </span>
                    <strong>
                      {money(item.rentCents)} <small>al mes</small>
                    </strong>
                  </span>
                </button>
              ))}
            </div>
          ) : (
            <div className="publication-catalog-empty">
              <p>No hay coincidencias entre los espacios de ejemplo.</p>
              <Button
                variant="soft"
                onClick={() => {
                  setCatalogQuery('')
                  setCatalogKind('Todos')
                }}
              >
                Limpiar búsqueda y tipo
              </Button>
            </div>
          )}
          <a
            className="publication-catalog-map-link"
            href="/mapa"
            target="_blank"
            rel="noopener noreferrer"
          >
            <Icon name="location" />
            Abrir mapa de ejemplo en otra pestaña
          </a>
          <Button full variant="soft" onClick={() => go('A1011')}>
            Volver al código
          </Button>
        </div>
      )}
      {main === 'A1008' && (
        <>
          <div className="publication-review-summary">
            {source ? (
              <div className="publication-no-photo">Sin foto</div>
            ) : (
              <Image
                src={`/casa-grau/${cover}.webp`}
                alt=""
                ratio="1 / 1"
                className="publication-thumb"
              />
            )}
            <div>
              <h3>
                {title} · {source?.number ?? '301'}
              </h3>
              <p>
                {source?.district ?? 'Barranco'} · {source?.area ?? 68} m²
              </p>
              <p>{money(rentCents)} al mes</p>
            </div>
          </div>
          <KeyValue label="Fotos de ejemplo" value={source ? '0' : '4'} />
          <KeyValue label="Recorrido 360°" value="No disponible" />
          <KeyValue label="Ubicación" value="Solo distrito" />
          <ListRow leading="eye" title="Vista pública" onOpen={() => openPreview('A1008')} />
          <ListRow
            leading="calendar"
            title="Horarios de visita de ejemplo"
            detail="Abrir demostración independiente"
            onOpen={() => setScheduleHelpOpen(true)}
          />
          <Notice icon="info">
            El resultado será ilustrativo y no aparecerá en el catálogo público.
          </Notice>
          <Button
            full
            onClick={() => {
              setPublished({ title: title.trim(), rentCents, description, cover })
              setPublishedSource(source)
              setPaused(false)
              go('A1009')
            }}
          >
            Simular publicación
          </Button>
          <Button full variant="link" onClick={() => go('A1004')}>
            Seguir editando
          </Button>
        </>
      )}
      {main === 'A1009' && (
        <>
          <Feedback icon="check" title="Publicación simulada">
            No se publicó ningún anuncio real ni se modificó el catálogo.
          </Feedback>
          <ListRow
            leading={publishedSource ? 'building' : undefined}
            leadingMedia={
              publishedSource ? undefined : (
                <Image
                  src={`/casa-grau/${published.cover}.webp`}
                  alt=""
                  ratio="1 / 1"
                  className="publication-thumb"
                />
              )
            }
            title={`${published.title} · ${publishedSource?.number ?? '301'}`}
            detail={`${money(published.rentCents)} al mes · ejemplo`}
            onOpen={() => go('A1002')}
          />
          <Button
            full
            icon="qr"
            onClick={() => {
              setListingQrReturn('A1009')
              go('A1010')
            }}
          >
            Compartir QR de ejemplo
          </Button>
          <Button full variant="link" onClick={() => go('A1002')}>
            Gestionar ejemplo
          </Button>
        </>
      )}
      <Overlay
        title="Pausar anuncio"
        open={requestedMain === 'A1013'}
        onDismiss={() => go('A1002')}
        returnFocus={pauseTrigger}
      >
        <div className="p-flow">
          <div className="publication-share-summary">
            <Icon name="building" />
            <div>
              <strong>
                {published.title} · {publishedSource?.number ?? '301'}
              </strong>
              <p>
                {publishedSource?.district ?? 'Barranco'} · {money(published.rentCents)} al mes
              </p>
            </div>
          </div>
          <p>El cambio solo afecta esta demostración mientras esté abierta.</p>
          <Notice icon="calendar">Las visitas reales requieren una agenda integrada.</Notice>
          <Button
            full
            variant="destructive"
            onClick={() => {
              setPaused(true)
              go('A1014')
            }}
          >
            Simular pausa
          </Button>
          <Button full variant="link" onClick={() => go('A1002')}>
            Cancelar
          </Button>
        </div>
      </Overlay>
      {main === 'A1014' && (
        <>
          {!publishedSource && (
            <div className="publication-cover">
              <Image
                src={`/casa-grau/${published.cover}.webp`}
                alt=""
                ratio="16 / 9"
                className="publication-hero"
              />
              <div className="publication-cover-label">
                <strong>{published.title}</strong>
                <span>Barranco · 301</span>
              </div>
            </div>
          )}
          <h3>{published.title} · En pausa de ejemplo</h3>
          <p>
            {publishedSource?.kind ?? 'Departamento'} {publishedSource?.number ?? '301'} ·{' '}
            {publishedSource?.district ?? 'Barranco'} · {money(published.rentCents)} al mes
          </p>
          <p>La pausa no cambia el catálogo público.</p>
          <p>Esta pantalla no confirma que exista un anuncio real.</p>
          <Button
            full
            onClick={() => {
              setTitle(published.title)
              setRent(inputAmount(published.rentCents))
              setRentCents(published.rentCents)
              setDescription(published.description)
              setCover(published.cover)
              changeSource(publishedSource)
              go('A1008')
            }}
          >
            Revisar reactivación
          </Button>
          <Button
            full
            variant="link"
            onClick={() => {
              setTab(2)
              go('A1001')
            }}
          >
            Volver a publicaciones
          </Button>
        </>
      )}
      <Overlay
        title={
          requestedMain === 'A1021'
            ? 'Compartir enlace'
            : requestedMain === 'A1010'
              ? 'Compartir anuncio'
              : 'Compartir catálogo'
        }
        open={shareOpen}
        onDismiss={() =>
          go(
            requestedMain === 'A1021'
              ? qrOrigin
              : requestedMain === 'A1010'
                ? listingQrReturn
                : 'A1001',
          )
        }
        className="publication-share-overlay"
      >
        <div className="p-flow">
          {requestedMain === 'A1021' ? (
            <>
              <div
                ref={shareSummary}
                className="publication-share-summary"
                tabIndex={-1}
                role="group"
                aria-label="Enlace de ejemplo"
              >
                <Icon name="share" />
                <div>
                  <strong>{qrOrigin === 'A1010' ? published.title : 'Catálogo de ejemplo'}</strong>
                  <p>Sin enlace público disponible</p>
                </div>
              </div>
              <p>Esta demostración no copia ni envía enlaces.</p>
              <Button full onClick={() => setSimulatedCopy(true)}>
                Simular copia
              </Button>
              {simulatedCopy && <p role="status">Copia simulada: el portapapeles no cambió.</p>}
              <Button full variant="link" onClick={() => go(qrOrigin)}>
                Volver al código
              </Button>
            </>
          ) : (
            <>
              <div
                ref={qrSummary}
                className="publication-share-summary"
                tabIndex={-1}
                role="group"
                aria-label="Código de ejemplo"
              >
                <Icon name={requestedMain === 'A1010' ? 'building' : 'publications'} />
                <div>
                  <strong>
                    {requestedMain === 'A1010'
                      ? `${published.title} · ${publishedSource?.number ?? '301'}`
                      : 'Catálogo de ejemplo'}
                  </strong>
                  <p>
                    {requestedMain === 'A1010'
                      ? `${publishedSource?.district ?? 'Barranco'} · ${money(published.rentCents)} al mes`
                      : 'Vista ilustrativa en memoria'}
                  </p>
                </div>
              </div>
              <div className="publication-qr">
                <Icon name="qr" size={32} />
                <p>Código ilustrativo, no escaneable</p>
              </div>
              <p>No existe un enlace público en esta demostración.</p>
              {(requestedMain !== 'A1010' || !publishedSource) && (
                <a
                  href={requestedMain === 'A1010' ? '/q/casa-grau-ejemplo' : '/q/catalogo-ejemplo'}
                >
                  Abrir acceso de ejemplo
                </a>
              )}
              {requestedMain === 'A1011' && (
                <Button full variant="soft" onClick={() => go('A1019')}>
                  Vista previa del catálogo
                </Button>
              )}
              <Button
                full
                variant="link"
                onClick={() => {
                  setQrOrigin(requestedMain === 'A1010' ? 'A1010' : 'A1011')
                  setSimulatedCopy(false)
                  go('A1021')
                }}
              >
                Compartir enlace de ejemplo
              </Button>
              <Button
                full
                variant="soft"
                onClick={() => go(requestedMain === 'A1010' ? listingQrReturn : 'A1001')}
              >
                Volver
              </Button>
            </>
          )}
        </div>
      </Overlay>
      <Overlay
        title="Horarios de visita de ejemplo"
        open={scheduleHelpOpen}
        onDismiss={() => setScheduleHelpOpen(false)}
      >
        <p>La agenda es un ejemplo independiente y no modifica este anuncio.</p>
        {renderSchedule ? (
          renderSchedule(() => setScheduleHelpOpen(false))
        ) : (
          <p>La agenda de ejemplo se muestra desde la aplicación.</p>
        )}
      </Overlay>
    </div>
  )
}
