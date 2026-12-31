'use client'

import { useRef, useState } from 'react'
import { VisitorThemeScope } from '../../../entities/visitor/preferences'
import { Button } from '../../../shared/ui'
import '../../listing/listing-detail/listing-detail.css'
import './visitor-help.css'

export function VisitorHelp() {
  const [topic, setTopic] = useState<
    'qr' | 'saved' | 'install' | 'costs' | 'tour' | 'visits' | null
  >(null)
  const [query, setQuery] = useState('')
  const searchInput = useRef<HTMLInputElement>(null)
  const questions = [
    '¿Cómo abro un código QR?',
    '¿Dónde están mis guardados?',
    '¿Cómo reviso los costos del alquiler?',
    '¿Cómo exploro el recorrido?',
    'Acceso directo',
    '¿Cómo recupero una visita?',
  ]
  const normalize = (value: string) =>
    value
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLocaleLowerCase('es-PE')
  const matches = (question: string) => normalize(question).includes(normalize(query.trim()))
  return (
    <VisitorThemeScope className="listing-page">
      <header className="listing-header">
        <a className="listing-brand" href="/catalogo">
          BH-Lisenhold
        </a>
        <span>Datos de ejemplo</span>
        <a href="/preferencias">Preferencias</a>
      </header>
      <main className="listing-main visitor-help">
        <h1>Centro de ayuda</h1>
        <p>Explora los espacios sintéticos sin crear una cuenta.</p>
        <label htmlFor="visitor-help-search">Buscar ayuda</label>
        <input
          id="visitor-help-search"
          ref={searchInput}
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Busca un tema de ayuda"
          autoComplete="off"
        />
        {!questions.some(matches) && (
          <div>
            <p role="status">No hay temas de ayuda que coincidan.</p>
            <Button
              variant="link"
              onClick={() => {
                setQuery('')
                searchInput.current?.focus()
              }}
            >
              Limpiar búsqueda
            </Button>
          </div>
        )}
        {matches(questions[0]) && (
          <>
            <Button
              full
              variant="soft"
              className="visitor-help-topic"
              icon="qr"
              onClick={() => setTopic(topic === 'qr' ? null : 'qr')}
              aria-expanded={topic === 'qr'}
            >
              ¿Cómo abro un código QR?
            </Button>
            {topic === 'qr' && (
              <p>
                Los códigos que se muestran en esta demostración son ilustrativos y no se pueden
                escanear. Abre el catálogo desde el enlace disponible.
              </p>
            )}
          </>
        )}
        {matches(questions[1]) && (
          <>
            <Button
              full
              variant="soft"
              className="visitor-help-topic"
              icon="favorite"
              onClick={() => setTopic(topic === 'saved' ? null : 'saved')}
              aria-expanded={topic === 'saved'}
            >
              ¿Dónde están mis guardados?
            </Button>
            {topic === 'saved' && (
              <p>
                En Guardados puedes comparar y borrar los ejemplos almacenados en este dispositivo.{' '}
                <a href="/guardados">Ver guardados</a>
              </p>
            )}
          </>
        )}
        {matches(questions[2]) && (
          <>
            <Button
              full
              variant="soft"
              className="visitor-help-topic"
              icon="payments"
              onClick={() => setTopic(topic === 'costs' ? null : 'costs')}
              aria-expanded={topic === 'costs'}
            >
              ¿Cómo reviso los costos del alquiler?
            </Button>
            {topic === 'costs' && (
              <p>
                En la ficha de ejemplo, abre «Más detalles» y luego «Precio y gastos». Los importes
                son ilustrativos. <a href="/espacios/casa-grau">Ver ficha de Casa Grau</a>
              </p>
            )}
          </>
        )}
        {matches(questions[3]) && (
          <>
            <Button
              full
              variant="soft"
              className="visitor-help-topic"
              icon="tour"
              onClick={() => setTopic(topic === 'tour' ? null : 'tour')}
              aria-expanded={topic === 'tour'}
            >
              ¿Cómo exploro el recorrido?
            </Button>
            {topic === 'tour' && (
              <p>
                No hay panoramas 360° autorizados. La ficha ofrece fotos fijas de ejemplo y una guía
                para recorrerlas. <a href="/espacios/casa-grau">Ver ficha de Casa Grau</a>
              </p>
            )}
          </>
        )}
        {matches(questions[4]) && (
          <>
            <Button
              full
              variant="soft"
              className="visitor-help-topic"
              icon="info"
              onClick={() => setTopic(topic === 'install' ? null : 'install')}
              aria-expanded={topic === 'install'}
            >
              Acceso directo
            </Button>
            {topic === 'install' && (
              <div>
                <h2>Acceso directo</h2>
                <p>
                  En el menú de tu navegador puedes buscar la opción de agregar la página a inicio o
                  instalarla, si está disponible.
                </p>
                <p>
                  Esta demostración no instala ninguna aplicación ni consulta disponibilidad real.
                </p>
              </div>
            )}
          </>
        )}
        {matches(questions[5]) && (
          <>
            <Button
              full
              variant="soft"
              className="visitor-help-topic"
              icon="calendar"
              onClick={() => setTopic(topic === 'visits' ? null : 'visits')}
              aria-expanded={topic === 'visits'}
            >
              ¿Cómo recupero una visita?
            </Button>
            {topic === 'visits' && (
              <p>
                Puedes explorar una recuperación de ejemplo. No se busca ninguna visita ni se envía
                correo. <a href="/mis-visitas/recuperar">Explorar recuperación de ejemplo</a>
              </p>
            )}
          </>
        )}
        <p>
          <a href="/preferencias">Accesibilidad y privacidad</a>
        </p>
        <p>
          <a href="/espacios/casa-grau/reportar">Reportar un anuncio de ejemplo</a>
        </p>
        <h2>Estados de ejemplo</h2>
        <p>Estas pantallas no representan disponibilidad ni conexión reales.</p>
        <ul>
          <li>
            <a href="/q/reservado-ejemplo">Anuncio reservado</a>
          </li>
          <li>
            <a href="/q/pausado-ejemplo">Anuncio en pausa</a>
          </li>
          <li>
            <a href="/q/sin-conexion-ejemplo">Sin conexión</a>
          </li>
        </ul>
        <p>
          <a href="/catalogo">Volver al catálogo</a>
        </p>
      </main>
    </VisitorThemeScope>
  )
}
