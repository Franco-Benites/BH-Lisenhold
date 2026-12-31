'use client'

import { useState } from 'react'
import { demoListings } from '../../../entities/listing/demo'
import { Button, Icon, Image, ListRow, Overlay } from '../../../shared/ui'
import { VisitorThemeScope } from '../../../entities/visitor/preferences'
import { money } from '../../../shared/utils/money'
import '../listing-detail/listing-detail.css'
import './explore-map.css'

export function ExploreMap({ initialListingId = '' }: { initialListingId?: string }) {
  const initialListing = demoListings.find((item) => item.id === initialListingId)
  const [zone, setZone] = useState(initialListing?.district ?? 'Todas')
  const [selected, setSelected] = useState(initialListing?.id ?? '')
  const [districtPicker, setDistrictPicker] = useState<'denied' | 'choose' | null>(null)
  const [emptyZone, setEmptyZone] = useState(false)
  const [permission, setPermission] = useState(false)
  const [nearExample, setNearExample] = useState(false)
  const visible = demoListings.filter((item) => zone === 'Todas' || item.district === zone)
  const active = demoListings.find((item) => item.id === selected)
  function chooseZone(next: string) {
    setZone(next)
    setSelected('')
    setDistrictPicker(null)
    setNearExample(false)
  }

  return (
    <VisitorThemeScope className="listing-page">
      <header className="listing-header">
        <a className="listing-brand" href="/catalogo">
          BH-Lisenhold
        </a>
        <span>Datos de ejemplo</span>
        <a href="/guardados">Guardados</a>
      </header>
      <main className="listing-main map-page">
        <div className="map-head">
          <div>
            <h1>Mapa de Lima</h1>
            <p>Esquema ilustrativo: no representa direcciones ni distancias reales.</p>
          </div>
          <a href="/catalogo">Ver lista</a>
        </div>
        <div className="map-layout">
          <section aria-labelledby="map-results">
            <h2 id="map-results">Espacios de ejemplo</h2>
            <p>
              {visible.length} en {zone === 'Todas' ? 'Lima' : zone}
            </p>
            {visible.map((item) => (
              <ListRow
                key={item.id}
                leading="location"
                title={item.name}
                detail={`${item.district} · ${money(item.rentCents)} al mes`}
                selected={selected === item.id}
                onOpen={() => setSelected(item.id)}
              />
            ))}
          </section>
          <section className="map-canvas" aria-label="Esquema de distritos de ejemplo">
            <p>Ubicaciones aproximadas · esquema no cartográfico</p>
            <div className="map-zones" data-filtered={zone !== 'Todas'}>
              {(zone === 'Todas' || zone === 'San Miguel') && (
                <div>
                  <h2>San Miguel</h2>
                  {visible
                    .filter((item) => item.district === 'San Miguel')
                    .map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        aria-pressed={selected === item.id}
                        onClick={() => setSelected(item.id)}
                      >
                        {item.name} · {money(item.rentCents)}
                      </button>
                    ))}
                </div>
              )}
              {(zone === 'Todas' || zone === 'Barranco') && (
                <div>
                  <h2>Barranco</h2>
                  {visible
                    .filter((item) => item.district === 'Barranco')
                    .map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        aria-pressed={selected === item.id}
                        onClick={() => setSelected(item.id)}
                      >
                        {item.name} · {money(item.rentCents)}
                      </button>
                    ))}
                </div>
              )}
            </div>
            {active && (
              <section className="map-selection" aria-live="polite">
                {active.photo ? (
                  <Image src={active.photo} alt="" ratio="1 / 1" />
                ) : (
                  <div className="map-selection-no-photo">Sin foto de ejemplo</div>
                )}
                <div>
                  <h2>{active.name}</h2>
                  <p>{active.district}</p>
                  <strong>{money(active.rentCents)} al mes</strong>
                </div>
                <a href={`/espacios/${active.id}`}>Ver detalles de {active.name}</a>
              </section>
            )}
            <div className="map-actions">
              <Button variant="soft" icon="location" onClick={() => setDistrictPicker('denied')}>
                Simular ubicación desactivada
              </Button>
              <Button variant="soft" onClick={() => setPermission(true)}>
                Simular permiso de ubicación
              </Button>
              <Button variant="soft" onClick={() => setEmptyZone(true)}>
                Simular zona sin espacios
              </Button>
            </div>
          </section>
        </div>
        {zone !== 'Todas' && (
          <div>
            <p>
              <a href={`/catalogo?distrito=${encodeURIComponent(zone)}`}>
                Ver espacios de ejemplo en {zone}
              </a>
            </p>
            <Button variant="link" onClick={() => chooseZone('Todas')}>
              Ver todas las zonas
            </Button>
          </div>
        )}
        {nearExample && (
          <p role="status">Zona cercana de ejemplo: no se consultó tu ubicación real.</p>
        )}
      </main>
      <Overlay
        title={districtPicker === 'choose' ? 'Elegir distrito' : 'Ubicación desactivada'}
        open={districtPicker !== null}
        onDismiss={() => setDistrictPicker(null)}
      >
        {districtPicker === 'denied' ? (
          <div className="map-denied-notice">
            <Icon name="location" />
            <p>
              Este ejemplo no solicita ni utiliza tu ubicación. Puedes elegir una zona para seguir
              explorando.
            </p>
          </div>
        ) : (
          <p>Elige un distrito para continuar con los espacios de ejemplo.</p>
        )}
        <h3>Elige una zona</h3>
        <ListRow
          leading="location"
          title="Barranco"
          detail="1 espacio de ejemplo"
          onOpen={() => chooseZone('Barranco')}
        />
        <ListRow
          leading="location"
          title="San Miguel"
          detail="2 espacios de ejemplo"
          onOpen={() => chooseZone('San Miguel')}
        />
        <Button full onClick={() => chooseZone('Todas')}>
          Ver todo el mapa
        </Button>
        {districtPicker === 'denied' && (
          <div className="map-denied-links">
            <a href="/buscar?elegirDistrito=1">Elegir distrito en el catálogo</a>
            <a
              href={
                zone === 'Todas' ? '/catalogo' : `/catalogo?distrito=${encodeURIComponent(zone)}`
              }
            >
              Volver a la lista
            </a>
          </div>
        )}
        <p>
          <Icon name="info" /> Las ubicaciones son ilustrativas.
        </p>
      </Overlay>
      <Overlay title="Usar mi ubicación" open={permission} onDismiss={() => setPermission(false)}>
        <div className="map-permission-intro">
          <Icon name="location" size={32} />
          <h3>Buscar cerca de ti</h3>
          <p>Esta pantalla simula el permiso; no solicita ni utiliza tu ubicación real.</p>
        </div>
        <Button
          full
          onClick={() => {
            setPermission(false)
            chooseZone('San Miguel')
            setNearExample(true)
          }}
        >
          Ver zona cercana de ejemplo
        </Button>
        <Button
          full
          variant="soft"
          onClick={() => {
            setPermission(false)
            setDistrictPicker('denied')
          }}
        >
          Simular permiso denegado
        </Button>
      </Overlay>
      <Overlay title="Buscar en esta zona" open={emptyZone} onDismiss={() => setEmptyZone(false)}>
        <p>No hay espacios en esta zona de ejemplo. Puedes volver a mostrar todas las zonas.</p>
        <Button
          full
          variant="soft"
          onClick={() => {
            setEmptyZone(false)
            setDistrictPicker('choose')
          }}
        >
          Elegir distrito de ejemplo
        </Button>
        <Button
          full
          onClick={() => {
            chooseZone('Todas')
            setEmptyZone(false)
          }}
        >
          Mostrar todo Lima de ejemplo
        </Button>
      </Overlay>
    </VisitorThemeScope>
  )
}
