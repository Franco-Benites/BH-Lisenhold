import type { Metadata, Viewport } from 'next'
import type { ReactNode } from 'react'
import '../shared/styles/base.css'
import '../shared/styles/controls.css'
import '../areas/portal.css'
import { TokenStyles } from '../shared/tokens/TokenStyles'
export const metadata: Metadata = {
  title: 'BH-Lisenhold · Acceso',
  description: 'Acceso y preferencias de BH-Lisenhold.',
  icons: { icon: '/brand.svg' },
}
export const viewport: Viewport = { width: 'device-width', initialScale: 1, viewportFit: 'cover' }
export default function Layout({ children }: { children: ReactNode }) {
  return (
    <html lang="es-PE">
      <head>
        <TokenStyles />
      </head>
      <body>{children}</body>
    </html>
  )
}
