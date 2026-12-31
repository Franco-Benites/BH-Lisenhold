'use client'

import { useState } from 'react'
import { demoListings } from '../../../entities/listing/demo'
import { useSavedListings } from '../../../entities/listing/useSavedListings'
import { VisitorThemeScope } from '../../../entities/visitor/preferences'
import { Button, Icon, IconButton, Image, Overlay } from '../../../shared/ui'
import { money } from '../../../shared/utils/money'
import '../listing-detail/listing-detail.css'
import './open-qr.css'

function QrCatalogContext() {
  return (
    <aside className="qr-catalog-context" aria-label="Explorar el catálogo de ejemplo">
      <div className="qr-catalog-cover">
        <Image src="/casa-grau/sala.webp" alt="Sala de Casa Grau" ratio="16 / 9" />
        <div>
          <h2>Alquileres en Lima</h2>
          <p>Barranco y San Miguel · ejemplos</p>
        </div>
      </div>
      <nav aria-label="Accesos al catálogo">
        <a href="/buscar">
          <Icon name="search" /> Buscar por distrito
        </a>
        <a href="/catalogo">
          <Icon name="slidersHorizontal" /> Ver filtros en el catálogo
        </a>
        <a href="/mapa">
          <Icon name="map" /> Ver mapa de ejemplo
        </a>
        <a href="/guardados">
          <Icon name="favorite" /> Guardados
        </a>
      </nav>
      <a className="qr-context-link" href="/catalogo">
        Ver catálogo
      </a>
    </aside>
  )
}

function QrRecommendedListing() {
  const saved = useSavedListings()
  const item = demoListings[1]
  const isSaved = saved.ids.includes(item.id)
  return (
    <>
      <article className="qr-state-recommendation">
        <a href="/espacios/minidepa">
          <span className="qr-state-no-photo">Sin foto de ejemplo</span>
          <span>
            <strong>{item.name}</strong>
            <span>{item.district}</span>
            <strong>{money(item.rentCents)} al mes</strong>
          </span>
        </a>
        <IconButton
          label={isSaved ? `Quitar ${item.name} de guardados` : `Guardar ${item.name}`}
          icon="favorite"
          pressed={isSaved}
          onClick={() => saved.toggle(item.id)}
        />
      </article>
      {saved.error && <p role="alert">{saved.error}</p>}
    </>
  )
}

export function OpenQr({ code, onSearch }: { code: string; onSearch?: (query: string) => void }) {
  const catalog = code === 'catalogo-ejemplo'
  const listing = code === 'casa-grau-ejemplo'
  const reserved = code === 'reservado-ejemplo'
  const paused = code === 'pausado-ejemplo'
  const offline = code === 'sin-conexion-ejemplo'
  const [notice, setNotice] = useState(false)
  const [retryOpen, setRetryOpen] = useState(false)
  const [search, setSearch] = useState('')
  const [menuOpen, setMenuOpen] = useState(false)
  if (reserved || paused || offline) {
    return (
      <VisitorThemeScope className="listing-page">
        <header className="listing-header">
          <a className="listing-brand" href="/catalogo">
            BH-Lisenhold
          </a>
          <span>Estado de ejemplo</span>
          <a href="/guardados">Guardados</a>
        </header>
        <main className="listing-main qr-state-layout">
          <QrCatalogContext />
          <section className="qr-state" aria-label="Estado del anuncio de ejemplo">
            <a href="/catalogo">Volver al catálogo</a>
            {reserved ? (
              <>
                <div className="qr-state-photo">
                  <Image src="/casa-grau/sala.webp" alt="Sala de Casa Grau" ratio="16 / 9" />
                  <div className="qr-state-caption">
                    <h1>Casa Grau</h1>
                    <p>Barranco · Lima</p>
                  </div>
                </div>
                <div className="qr-state-panel">
                  <strong>Departamento · Reservado</strong>
                  <p>Estado ilustrativo: este espacio de ejemplo no recibe visitas.</p>
                </div>
                <h2>También en Lima</h2>
                <QrRecommendedListing />
                <Button full variant="soft" onClick={() => setNotice(true)}>
                  Avísame si se libera
                </Button>
              </>
            ) : (
              <div className="qr-state-message">
                <Icon name={paused ? 'pause' : 'wifiOff'} size={32} />
                <h1>{paused ? 'Publicación en pausa' : 'Revisa tu conexión'}</h1>
                <p>
                  {paused
                    ? 'Este anuncio está pausado en la demostración. Puedes explorar visitas y contacto de ejemplo.'
                    : 'Esta es una simulación sin conexión. Los guardados de ejemplo se conservan en este dispositivo.'}
                </p>
                {paused && (
                  <a className="qr-state-example-link" href="/mis-visitas">
                    <Icon name="calendar" />
                    <span>Ver mis visitas de ejemplo</span>
                  </a>
                )}
                {offline && (
                  <div className="qr-state-offline-notice">
                    <Icon name="favorite" />
                    <p>Los datos de los guardados podrían haber cambiado.</p>
                  </div>
                )}
                {offline && (
                  <Button full onClick={() => setRetryOpen(true)}>
                    Reintentar
                  </Button>
                )}
                {offline && (
                  <p>
                    <a href="/guardados">Ver guardados</a>
                  </p>
                )}
              </div>
            )}
            <p>
              <a className="qr-state-catalog-action" href="/catalogo">
                Explorar otros espacios
              </a>
            </p>
            {paused && (
              <a className="qr-state-example-link" href="/contacto">
                <Icon name="contact" />
                <span>Contactar al administrador · ejemplo</span>
              </a>
            )}
          </section>
        </main>
        <Overlay
          title="Buscando espacios"
          open={retryOpen}
          onDismiss={() => setRetryOpen(false)}
          className="catalog-loading-panel"
        >
          <p className="catalog-loading-query">
            <Icon name="search" /> Lima, Perú
          </p>
          <p role="status">Esta carga es ilustrativa; no se está consultando ningún servicio.</p>
          <div className="catalog-skeleton" aria-hidden="true">
            <span />
            <span />
            <span />
          </div>
          <a className="qr-retry-link" href="/catalogo">
            Mostrar catálogo de ejemplo
          </a>
          <Button full variant="link" onClick={() => setRetryOpen(false)}>
            Volver al estado sin conexión
          </Button>
        </Overlay>
        <Overlay title="Alerta de ejemplo" open={notice} onDismiss={() => setNotice(false)}>
          <p>
            Puedes explorar una alerta de ejemplo. No se ha creado ni enviado ninguna alerta real.
          </p>
          <a href="/alertas">Explorar alertas de ejemplo</a>
          <Button onClick={() => setNotice(false)}>Entendido</Button>
        </Overlay>
      </VisitorThemeScope>
    )
  }
  if (!catalog && !listing) {
    return (
      <VisitorThemeScope className="listing-page">
        <header className="listing-header qr-invalid-header">
          <a className="qr-invalid-back" href="/catalogo" aria-label="Volver al catálogo">
            <Icon name="arrowLeft" />
          </a>
          <a className="listing-brand qr-invalid-brand" href="/catalogo">
            BH-Lisenhold
          </a>
          <span className="qr-invalid-title">Enlace no disponible</span>
          <span className="qr-invalid-demo">Datos de ejemplo</span>
          <a className="qr-invalid-saved" href="/guardados">
            Guardados
          </a>
          <IconButton
            className="qr-invalid-menu"
            label="Abrir opciones de exploración"
            icon="menu"
            variant="disc"
            onClick={() => setMenuOpen(true)}
          />
        </header>
        <main className="listing-main qr-invalid-layout">
          <QrCatalogContext />
          <section className="qr-page qr-invalid-panel" aria-labelledby="qr-invalid-title">
            <Icon name="qr" size={32} />
            <h1 id="qr-invalid-title">No se pudo abrir el enlace</h1>
            <p>No encontramos este código de ejemplo. Busca el espacio en el catálogo.</p>
            <form
              className="qr-search"
              action="/catalogo"
              method="get"
              role="search"
              onSubmit={(event) => {
                if (onSearch) {
                  event.preventDefault()
                  onSearch(search)
                }
              }}
            >
              <label htmlFor="qr-search-input">Buscar por espacio o distrito</label>
              <div>
                <Icon name="search" />
                <input
                  id="qr-search-input"
                  name="consulta"
                  type="search"
                  placeholder="Lima, Perú"
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                />
                <button type="submit">Buscar</button>
              </div>
            </form>
            <a href="/catalogo">Ir al catálogo</a>
            <p>
              <a href="/ayuda">Necesito ayuda</a>
            </p>
          </section>
        </main>
        <Overlay
          title="Opciones de exploración"
          open={menuOpen}
          onDismiss={() => setMenuOpen(false)}
        >
          <nav className="catalog-explore-menu" aria-label="Opciones del catálogo">
            <a href="/buscar">
              <Icon name="search" /> <span>Buscar por distrito</span>
            </a>
            <a href="/catalogo">
              <Icon name="slidersHorizontal" /> <span>Ver filtros en el catálogo</span>
            </a>
            <a href="/mapa">
              <Icon name="map" /> <span>Ver mapa de ejemplo</span>
            </a>
            <a href="/guardados">
              <Icon name="favorite" /> <span>Guardados</span>
            </a>
            <a href="/ayuda">
              <Icon name="circleHelp" /> <span>Centro de ayuda</span>
            </a>
          </nav>
        </Overlay>
      </VisitorThemeScope>
    )
  }
  return (
    <VisitorThemeScope className="listing-page">
      <header className="listing-header">
        <a className="listing-brand" href="/catalogo">
          BH-Lisenhold
        </a>
        <span>Datos de ejemplo</span>
      </header>
      <main className="listing-main qr-demo-layout">
        <div className="qr-demo-illustration" aria-hidden="true">
          <div className="qr-demo-card">
            <strong>BH-Lisenhold</strong>
            <span>{catalog ? 'Alquileres en Lima' : 'Casa Grau'}</span>
            <Icon name="qr" size={32} />
            <small>Código ilustrativo</small>
          </div>
        </div>
        <section className="qr-demo-content" aria-labelledby="qr-demo-title">
          <h1 id="qr-demo-title">{catalog ? 'Catálogo de ejemplo' : 'Anuncio de ejemplo'}</h1>
          <p>
            Este acceso es una simulación local. El dibujo de QR es ilustrativo y no contiene un
            enlace escaneable.
          </p>
          <div className="qr-demo-result">
            <Icon name="qr" />
            <span>{catalog ? 'Catálogo de Lima · ejemplo' : 'Casa Grau · Barranco · ejemplo'}</span>
          </div>
          <a href={catalog ? '/catalogo' : '/espacios/casa-grau'}>
            {catalog ? 'Abrir catálogo de ejemplo' : 'Abrir Casa Grau de ejemplo'}
          </a>
        </section>
      </main>
    </VisitorThemeScope>
  )
}
