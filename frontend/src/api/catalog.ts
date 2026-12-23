export type PublicRentalStatus = 'vacant' | 'rented'

export type PublicListing = {
  public_id: string
  revision: number
  property: {
    name?: string
    street_address?: string
    district?: string
    province?: string
    department?: string
    reference?: string
  }
  unit: {
    name?: string
    unit_number?: string
    bedroom_count?: number
  }
  rental_status: PublicRentalStatus
  tags: string[]
  gallery: { kind: 'photo' | 'video'; url: string; role?: string }[]
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function optionalText(value: unknown): string | undefined {
  return typeof value === 'string' ? value : undefined
}

function sameListingMedia(publicId: string, value: unknown): value is string {
  if (typeof value !== 'string' || !value.startsWith('/') || value.startsWith('//')) return false
  try {
    const url = new URL(value, window.location.origin)
    return url.origin === window.location.origin &&
      url.pathname.startsWith(`/api/v1/catalog/listings/${encodeURIComponent(publicId)}/media/`)
  } catch {
    return false
  }
}

function parsePublicListing(value: unknown, publicId: string): PublicListing | null {
  if (!isRecord(value) || value.public_id !== publicId ||
      !Number.isSafeInteger(value.revision) || (value.revision as number) < 1 ||
      (value.rental_status !== 'vacant' && value.rental_status !== 'rented') ||
      !isRecord(value.property) || !isRecord(value.unit) ||
      !Array.isArray(value.gallery)) return null

  const tags = value.tags === undefined ? [] : value.tags
  if (!Array.isArray(tags) || !tags.every(tag => typeof tag === 'string')) return null

  const gallery = value.gallery.flatMap(item => {
    if (!isRecord(item) || (item.kind !== 'photo' && item.kind !== 'video') ||
        !sameListingMedia(publicId, item.url)) return []
    const kind: 'photo' | 'video' = item.kind
    return [{ kind, url: item.url, role: optionalText(item.role) }]
  })
  const bedroomCount = value.unit.bedroom_count

  return {
    public_id: publicId,
    revision: value.revision as number,
    property: {
      name: optionalText(value.property.name),
      street_address: optionalText(value.property.street_address),
      district: optionalText(value.property.district),
      province: optionalText(value.property.province),
      department: optionalText(value.property.department),
      reference: optionalText(value.property.reference),
    },
    unit: {
      name: optionalText(value.unit.name),
      unit_number: optionalText(value.unit.unit_number),
      bedroom_count: typeof bedroomCount === 'number' && Number.isSafeInteger(bedroomCount) && bedroomCount >= 0
        ? bedroomCount : undefined,
    },
    rental_status: value.rental_status,
    tags: tags as string[],
    gallery,
  }
}

export async function readPublicListing(publicId: string, signal?: AbortSignal): Promise<PublicListing> {
  if (!publicId) throw new Error('invalid listing')
  const response = await fetch(`/api/v1/catalog/listings/${encodeURIComponent(publicId)}`, {
    method: 'GET',
    credentials: 'omit',
    cache: 'no-store',
    headers: { Accept: 'application/json' },
    signal,
  })
  if (!response.ok) throw new Error('listing unavailable')
  const listing = parsePublicListing(await response.json(), publicId)
  if (!listing) throw new Error('invalid listing')
  return listing
}
