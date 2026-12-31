'use client'

import { VisitorThemeScope } from '../../../entities/visitor/preferences'
import { AvailabilityAlert } from '../../../features/contact/availability-alert/AvailabilityAlert'
import { Image } from '../../../shared/ui'
import '../../../features/listing/listing-detail/listing-detail.css'
import './contact-page.css'

export function AlertsPage() {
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
          <a href="/espacios/casa-grau">Ver espacio</a>
        </aside>
        <AvailabilityAlert />
      </main>
    </VisitorThemeScope>
  )
}
