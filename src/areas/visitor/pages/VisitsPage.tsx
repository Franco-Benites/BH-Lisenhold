'use client'

import { useState } from 'react'
import { VisitorThemeScope } from '../../../entities/visitor/preferences'
import { TrackVisit } from '../../../features/visit/track-visit/TrackVisit'
import { RecoverVisits } from '../../../features/visit/recover-visits/RecoverVisits'
import { JoinVideoVisit } from '../../../features/visit/join-video-visit/JoinVideoVisit'
import { ExpressInterest } from '../../../features/visit/express-interest/ExpressInterest'
import {
  VisitLogistics,
  type LogisticsView,
} from '../../../features/visit/visit-logistics/VisitLogistics'
import { Image } from '../../../shared/ui'
import '../../../features/listing/listing-detail/listing-detail.css'
import './contact-page.css'

export function VisitsPage({
  recover = false,
  initialView = 'list',
}: {
  recover?: boolean
  initialView?: 'list' | 'pending' | 'video'
}) {
  const [logistics, setLogistics] = useState<LogisticsView>(null)
  const [logisticsTime, setLogisticsTime] = useState('')
  const [video, setVideo] = useState(initialView === 'video')
  const [trackInitialStep, setTrackInitialStep] = useState<'list' | 'pending'>(
    initialView === 'pending' ? 'pending' : 'list',
  )
  const [interest, setInterest] = useState(false)
  return (
    <VisitorThemeScope className="listing-page">
      <header className="listing-header">
        <a className="listing-brand" href="/catalogo">
          BH-Lisenhold
        </a>
        <span>Datos de ejemplo</span>
        <a href="/catalogo">Volver al catálogo</a>
      </header>
      <main className="contact-layout">
        <aside className="contact-context" aria-label="Espacio de ejemplo">
          <Image src="/casa-grau/sala.webp" alt="Sala de Casa Grau de ejemplo" ratio="16 / 9" />
          <h2>Casa Grau</h2>
          <p>Barranco · S/ 1,800 al mes</p>
          <nav className="visit-context-nav" aria-label="Opciones de ejemplo">
            <a href="/mis-visitas">Mis visitas de ejemplo</a>
            <a href="/contacto">Contactar al administrador · ejemplo</a>
            <a href="/ayuda">Ayuda</a>
            <a href="/espacios/casa-grau">Ver espacio de ejemplo</a>
          </nav>
        </aside>
        {recover ? (
          <RecoverVisits />
        ) : video ? (
          <JoinVideoVisit onBack={() => setVideo(false)} />
        ) : (
          <TrackVisit
            initialStep={trackInitialStep}
            onVideo={() => {
              setTrackInitialStep('list')
              setVideo(true)
            }}
            onInterest={() => setInterest(true)}
            onLogistics={(view, timeLabel) => {
              setLogisticsTime(timeLabel)
              setLogistics(view)
            }}
          />
        )}
        <VisitLogistics
          view={logistics}
          timeLabel={logisticsTime}
          onDismiss={() => setLogistics(null)}
        />
        <ExpressInterest open={interest} onDismiss={() => setInterest(false)} />
      </main>
    </VisitorThemeScope>
  )
}
