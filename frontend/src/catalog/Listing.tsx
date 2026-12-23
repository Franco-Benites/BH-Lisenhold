import { useCallback, useEffect, useState } from 'react'
import { readPublicListing, type PublicListing } from '../api/catalog'

export function PublicListingPage({ publicId }: { publicId: string }) {
  const [listing, setListing] = useState<PublicListing | null>(null)
  const [failed, setFailed] = useState(false)
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    const controller = new AbortController()
    setListing(null)
    setFailed(false)
    void readPublicListing(publicId, controller.signal)
      .then(value => setListing(value))
      .catch(error => {
        if (!controller.signal.aborted) setFailed(true)
      })
    return () => controller.abort()
  }, [attempt, publicId])

  const retry = useCallback(() => setAttempt(value => value + 1), [])

  if (failed) {
    return (
      <section aria-label="Anuncio público" className="mt-8 rounded-lg border border-access-danger bg-access-error-bg p-5">
        <p role="alert">No se pudo determinar el estado del alquiler. Intentá de nuevo.</p>
        <button className="mt-4 rounded-md border border-access-primary px-4 py-2 text-access-primary underline" onClick={retry}>
          Reintentar
        </button>
      </section>
    )
  }
  if (!listing) return <p role="status" className="mt-8">Cargando anuncio…</p>

  const title = listing.property.name || listing.unit.name || 'Anuncio'
  const description = [listing.property.district, listing.unit.name].filter(Boolean).join(', ')
  const rentalStatus = listing.rental_status === 'rented' ? 'Alquilado' : 'Libre'

  return (
    <article aria-labelledby="public-listing-title" className="mt-8 space-y-6">
      <header className="space-y-3">
        <h2 id="public-listing-title" className="text-3xl font-semibold">{title}</h2>
        {description && <p className="text-access-ink">{description}</p>}
        <p aria-label="Estado del alquiler" className="inline-flex rounded-full bg-access-muted px-3 py-1 font-medium" role="status">
          {rentalStatus}
        </p>
      </header>

      <dl className="grid gap-3 sm:grid-cols-2">
        {listing.unit.unit_number && <div><dt className="font-medium">Unidad</dt><dd>{listing.unit.unit_number}</dd></div>}
        {listing.unit.bedroom_count !== undefined && <div><dt className="font-medium">Dormitorios</dt><dd>{listing.unit.bedroom_count}</dd></div>}
        {listing.property.street_address && <div><dt className="font-medium">Dirección</dt><dd>{listing.property.street_address}</dd></div>}
        {listing.property.province && <div><dt className="font-medium">Provincia</dt><dd>{listing.property.province}</dd></div>}
        {listing.property.department && <div><dt className="font-medium">Departamento</dt><dd>{listing.property.department}</dd></div>}
        {listing.property.reference && <div><dt className="font-medium">Referencia</dt><dd>{listing.property.reference}</dd></div>}
      </dl>

      {listing.tags.length > 0 && (
        <ul aria-label="Características" className="flex flex-wrap gap-2">
          {listing.tags.map((tag, index) => <li key={`${index}-${tag}`} className="rounded-full bg-access-muted px-3 py-1">{tag}</li>)}
        </ul>
      )}

      {listing.gallery.length > 0 && (
        <section aria-label="Galería" className="grid gap-4 sm:grid-cols-2">
          {listing.gallery.map((item, index) => item.kind === 'photo'
            ? <img key={`${item.url}-${index}`} alt={`${title}${listing.unit.name ? `, ${listing.unit.name}` : ''}`} className="h-auto w-full rounded-lg" loading="lazy" src={item.url} />
            : <video key={`${item.url}-${index}`} aria-label={`${title}, video ${index + 1}`} className="w-full rounded-lg" controls preload="none"><source src={item.url} /></video>)}
        </section>
      )}
    </article>
  )
}
