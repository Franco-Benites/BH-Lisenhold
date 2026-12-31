'use client'

import { useState } from 'react'
import { VisitorThemeScope } from '../../../entities/visitor/preferences'
import { ContactOwner } from '../../../features/contact/contact-owner/ContactOwner'
import { SendInquiry } from '../../../features/contact/send-inquiry/SendInquiry'
import { OtherInquiry } from '../../../features/contact/send-inquiry/OtherInquiry'
import { Image } from '../../../shared/ui'
import '../../../features/listing/listing-detail/listing-detail.css'
import './contact-page.css'

export function ContactPage({ otherSpaces = false }: { otherSpaces?: boolean }) {
  const [open, setOpen] = useState(false)
  return (
    <VisitorThemeScope className="listing-page">
      <header className="listing-header">
        <a className="listing-brand" href="/catalogo">
          BH-Lisenhold
        </a>
        <span>Datos de ejemplo</span>
        <a href={otherSpaces ? '/catalogo' : '/espacios/casa-grau'}>
          {otherSpaces ? 'Volver al catálogo' : 'Volver al anuncio'}
        </a>
      </header>
      <main className="contact-layout">
        <aside className="contact-context" aria-label="Espacio de ejemplo">
          {otherSpaces ? (
            <>
              <h2>Espacios de ejemplo</h2>
              <p>San Miguel</p>
              <a href="/catalogo">Ver catálogo</a>
            </>
          ) : (
            <>
              <Image src="/casa-grau/sala.webp" alt="Sala de Casa Grau de ejemplo" ratio="16 / 9" />
              <h2>Casa Grau</h2>
              <p>Barranco · S/ 1,800 al mes</p>
              <a href="/espacios/casa-grau">Ver espacio</a>
            </>
          )}
        </aside>
        {otherSpaces ? (
          <OtherInquiry />
        ) : open ? (
          <SendInquiry
            onClose={() => {
              setOpen(false)
              requestAnimationFrame(() => document.getElementById('contact-title')?.focus())
            }}
          />
        ) : (
          <div>
            <ContactOwner onInquiry={() => setOpen(true)} />
            <p>
              <a href="/contacto/otros">Consultar por otros espacios de ejemplo</a>
            </p>
          </div>
        )}
      </main>
    </VisitorThemeScope>
  )
}
