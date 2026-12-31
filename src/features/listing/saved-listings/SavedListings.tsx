'use client'

import { useEffect, useRef, useState } from 'react'
import { demoListings } from '../../../entities/listing/demo'
import { useSavedListings } from '../../../entities/listing/useSavedListings'
import { Button, Icon, Image, Overlay } from '../../../shared/ui'
import { VisitorThemeScope } from '../../../entities/visitor/preferences'
import { money } from '../../../shared/utils/money'
import '../listing-detail/listing-detail.css'
import './saved.css'

export function SavedListings() {
  const saved = useSavedListings()
  const [view, setView] = useState<'list' | 'choose' | 'compare' | 'cost'>('list')
  const [selected, setSelected] = useState<string[]>([])
  const [removeId, setRemoveId] = useState<string | null>(null)
  const [removedId, setRemovedId] = useState<string | null>(null)
  const [confirmClear, setConfirmClear] = useState(false)
  const [shareOpen, setShareOpen] = useState(false)
  const [shareSelection, setShareSelection] = useState<string[]>([])
  const [sharePreview, setSharePreview] = useState(false)
  const pageHeading = useRef<HTMLHeadingElement>(null)
  const undoButton = useRef<HTMLButtonElement>(null)
  const shareReturnFocus = useRef<HTMLElement | null>(null)
  const savedItems = demoListings.filter((item) => saved.ids.includes(item.id))
  const previewItems = savedItems.filter((item) => shareSelection.includes(item.id))
  const removal = savedItems.find((item) => item.id === removeId)
  const selectedItems = demoListings.filter(
    (item) => selected.includes(item.id) && saved.ids.includes(item.id),
  )
  useEffect(() => {
    if (removedId) undoButton.current?.focus()
  }, [removedId])

  function remove(id: string) {
    if (saved.update(saved.ids.filter((item) => item !== id))) {
      setSelected((current) => current.filter((item) => item !== id))
      setRemovedId(id)
      setRemoveId(null)
    }
  }
  function select(id: string) {
    setSelected((current) =>
      current.includes(id)
        ? current.filter((item) => item !== id)
        : current.length < 2
          ? [...current, id]
          : current,
    )
  }

  return (
    <VisitorThemeScope className="listing-page">
      <header className="listing-header">
        <a className="listing-brand" href="/catalogo">
          BH-Lisenhold
        </a>
        <span>Datos de ejemplo</span>
        <a href="/catalogo">Explorar espacios</a>
      </header>
      <main className="listing-main saved-page">
        <h1 ref={pageHeading} tabIndex={-1}>
          {view === 'list'
            ? 'Guardados'
            : view === 'choose'
              ? 'Elige dos espacios'
              : view === 'compare'
                ? 'Comparar espacios'
                : 'Gastos de ingreso'}
        </h1>
        <p>Los identificadores de estos ejemplos se guardan en este dispositivo.</p>
        {saved.error && <p role="alert">{saved.error}</p>}
        {view === 'list' && (
          <>
            {removedId && (
              <div className="saved-removed">
                <p role="status">
                  Se quitó{' '}
                  {demoListings.find((item) => item.id === removedId)?.name ?? 'el espacio'} de los
                  guardados de ejemplo.
                </p>
                <Button
                  ref={undoButton}
                  full
                  variant="soft"
                  icon="undo2"
                  onClick={() => {
                    if (saved.update([...saved.ids, removedId])) {
                      setRemovedId(null)
                      pageHeading.current?.focus()
                    }
                  }}
                >
                  Deshacer
                </Button>
              </div>
            )}
            {savedItems.length === 0 ? (
              <div className="saved-empty">
                <Icon name="favorite" size={32} />
                <h2>Guarda lo que te gusta</h2>
                <p>Aún no tienes espacios guardados.</p>
                <p>Guarda ejemplos para volver a verlos y comparar sus características.</p>
                <a href="/catalogo">Ver catálogo</a>
              </div>
            ) : (
              <div className="saved-list">
                {savedItems.map((item) => (
                  <article className="saved-card" key={item.id}>
                    {item.photo ? (
                      <Image src={item.photo} alt="" ratio="1 / 1" />
                    ) : (
                      <div className="saved-no-photo">Sin foto</div>
                    )}
                    <div>
                      <h2>
                        <a href={`/espacios/${item.id}`}>{item.name}</a>
                      </h2>
                      <p>{item.district}</p>
                      <strong>{money(item.rentCents)} / mes</strong>
                    </div>
                    <button
                      type="button"
                      className="saved-remove"
                      aria-label={`Quitar ${item.name} de guardados`}
                      onClick={() => setRemoveId(item.id)}
                    >
                      <Icon name="favorite" filled />
                    </button>
                  </article>
                ))}
              </div>
            )}
            <Button
              full
              disabled={savedItems.length < 2}
              onClick={() => {
                setSelected([])
                setView('choose')
              }}
            >
              Comparar espacios
            </Button>
            {savedItems.length < 2 && <p>Guarda al menos dos espacios para comparar.</p>}
            {savedItems.length > 0 && (
              <Button
                full
                variant="soft"
                onClick={() => {
                  shareReturnFocus.current = null
                  setShareSelection([])
                  setSharePreview(false)
                  setShareOpen(true)
                }}
              >
                Compartir selección de ejemplo
              </Button>
            )}
            {savedItems.length > 0 && (
              <Button full variant="neutral" onClick={() => setConfirmClear(true)}>
                Borrar guardados de ejemplo
              </Button>
            )}
            {savedItems.length > 0 && <a href="/catalogo">Ver catálogo</a>}
          </>
        )}
        {view === 'choose' && (
          <>
            <p>Selecciona dos espacios guardados.</p>
            <fieldset className="saved-choice saved-compare-choice">
              <legend>Espacios para comparar</legend>
              {savedItems.map((item) => (
                <label key={item.id}>
                  {item.photo ? (
                    <Image src={item.photo} alt="" ratio="1 / 1" />
                  ) : (
                    <span className="saved-no-photo">Sin foto</span>
                  )}
                  <span className="saved-choice-copy">
                    <strong>
                      {item.name} · {money(item.rentCents)}
                    </strong>
                    <span>{item.district}</span>
                  </span>
                  <input
                    type="checkbox"
                    checked={selected.includes(item.id)}
                    disabled={selected.length === 2 && !selected.includes(item.id)}
                    onChange={() => select(item.id)}
                  />
                </label>
              ))}
            </fieldset>
            <Button full disabled={selectedItems.length !== 2} onClick={() => setView('compare')}>
              Comparar selección
            </Button>
            <Button full variant="link" onClick={() => setView('list')}>
              Volver a guardados
            </Button>
          </>
        )}
        {(view === 'compare' || view === 'cost') && selectedItems.length === 2 && (
          <>
            <div
              className="saved-table-wrap"
              role="region"
              aria-label="Tabla de comparación desplazable"
              tabIndex={0}
            >
              <table>
                <caption>Comparación de dos espacios de ejemplo</caption>
                <thead>
                  <tr>
                    <th scope="col">Característica</th>
                    {selectedItems.map((item) => (
                      <th scope="col" key={item.id}>
                        <span className="saved-comparison-property">
                          {item.photo ? (
                            <Image src={item.photo} alt="" ratio="4 / 3" />
                          ) : (
                            <span className="saved-comparison-no-photo">Sin foto de ejemplo</span>
                          )}
                          <span>{item.name}</span>
                        </span>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {(view === 'compare'
                    ? [
                        ['Distrito', ...selectedItems.map((item) => item.district)],
                        ['Alquiler mensual', ...selectedItems.map((item) => money(item.rentCents))],
                        [
                          'Ingreso de ejemplo',
                          ...selectedItems.map((item) => money(item.entryCents)),
                        ],
                        ['Área', ...selectedItems.map((item) => `${item.area} m²`)],
                        ['Dormitorios', ...selectedItems.map((item) => String(item.bedrooms))],
                        ['Baño', ...selectedItems.map((item) => item.bathroom)],
                      ]
                    : [
                        ['Alquiler mensual', ...selectedItems.map((item) => money(item.rentCents))],
                        [
                          'Primer mes de ejemplo',
                          ...selectedItems.map((item) =>
                            item.exampleCosts
                              ? money(item.exampleCosts.firstMonthCents)
                              : 'No disponible',
                          ),
                        ],
                        [
                          'Garantía de ejemplo',
                          ...selectedItems.map((item) =>
                            item.exampleCosts
                              ? money(item.exampleCosts.guaranteeCents)
                              : 'No disponible',
                          ),
                        ],
                        [
                          'Ingreso de ejemplo',
                          ...selectedItems.map((item) => money(item.entryCents)),
                        ],
                        [
                          'Servicios de ejemplo',
                          ...selectedItems.map(
                            (item) => item.exampleCosts?.services.join(', ') ?? 'No disponible',
                          ),
                        ],
                      ]
                  ).map((row) => (
                    <tr key={row[0]}>
                      <th scope="row">{row[0]}</th>
                      <td>{row[1]}</td>
                      <td>{row[2]}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p>Importes ilustrativos; las condiciones reales requieren confirmación.</p>
            <div className="saved-detail-links">
              {selectedItems.map((item) => (
                <a key={item.id} href={`/espacios/${item.id}`}>
                  Ver {item.name}
                </a>
              ))}
            </div>
            <Button full onClick={() => setView(view === 'compare' ? 'cost' : 'compare')}>
              {view === 'compare' ? 'Comparar gastos' : 'Volver a comparar'}
            </Button>
            <Button full variant="link" onClick={() => setView('choose')}>
              Cambiar selección
            </Button>
          </>
        )}
      </main>
      <Overlay
        title="Quitar de guardados"
        open={removeId !== null}
        onDismiss={() => setRemoveId(null)}
      >
        {removal && (
          <div className="saved-removal-summary">
            {removal.photo ? (
              <Image src={removal.photo} alt="" ratio="1 / 1" />
            ) : (
              <span className="saved-no-photo">Sin foto</span>
            )}
            <div>
              <strong>{removal.name}</strong>
              <p>
                {removal.district} · {money(removal.rentCents)} al mes
              </p>
            </div>
          </div>
        )}
        <p>¿Quieres quitar este espacio de tus guardados de ejemplo?</p>
        <Button full variant="destructive" onClick={() => removeId && remove(removeId)}>
          Quitar
        </Button>
        <Button full variant="link" onClick={() => setRemoveId(null)}>
          Cancelar
        </Button>
      </Overlay>
      <Overlay
        title={sharePreview ? 'Selección de ejemplo' : 'Compartir selección'}
        open={shareOpen}
        onDismiss={() => setShareOpen(false)}
        returnFocus={shareReturnFocus}
      >
        {sharePreview ? (
          <>
            <p>Vista previa local. No se ha enviado ni copiado ninguna selección.</p>
            <ul className="saved-preview-list">
              {previewItems.map((item) => (
                <li key={item.id}>
                  {item.photo ? (
                    <Image src={item.photo} alt="" ratio="1 / 1" />
                  ) : (
                    <span className="saved-no-photo">Sin foto</span>
                  )}
                  <span>
                    <strong>{item.name}</strong>
                    <span>{item.district}</span>
                    <strong>{money(item.rentCents)} al mes</strong>
                  </span>
                </li>
              ))}
            </ul>
            {previewItems.length === 2 && (
              <Button
                full
                onClick={() => {
                  shareReturnFocus.current = pageHeading.current
                  setSelected(previewItems.map((item) => item.id))
                  setView('compare')
                  setShareOpen(false)
                }}
              >
                Comparar selección
              </Button>
            )}
            {previewItems.length !== 2 && <p>Elige dos espacios para comparar.</p>}
            <Button full variant="soft" onClick={() => setSharePreview(false)}>
              Cambiar selección
            </Button>
          </>
        ) : (
          <>
            <p>
              Elige los ejemplos que deseas previsualizar. Tus demás guardados permanecen en este
              dispositivo.
            </p>
            <fieldset className="saved-choice">
              <legend>Espacios de la selección</legend>
              {savedItems.map((item) => (
                <label key={item.id}>
                  <input
                    type="checkbox"
                    checked={shareSelection.includes(item.id)}
                    onChange={(event) =>
                      setShareSelection((current) =>
                        event.target.checked
                          ? [...current, item.id]
                          : current.filter((id) => id !== item.id),
                      )
                    }
                  />{' '}
                  {item.name} · {item.district}
                </label>
              ))}
            </fieldset>
            <Button
              full
              disabled={shareSelection.length === 0}
              onClick={() => setSharePreview(true)}
            >
              Ver selección
            </Button>
          </>
        )}
      </Overlay>
      <Overlay
        title="Borrar guardados de ejemplo"
        open={confirmClear}
        onDismiss={() => setConfirmClear(false)}
      >
        <p>Se borrarán solo los guardados de ejemplo de este dispositivo.</p>
        <Button
          full
          onClick={() => {
            if (saved.update([])) {
              setConfirmClear(false)
              setRemovedId(null)
              setSelected([])
            }
          }}
        >
          Borrar guardados
        </Button>
        <Button full variant="link" onClick={() => setConfirmClear(false)}>
          Cancelar
        </Button>
      </Overlay>
    </VisitorThemeScope>
  )
}
