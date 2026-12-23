import { afterEach, describe, expect, it, vi } from 'vitest'
import { readPublicListing } from './catalog'

afterEach(() => vi.unstubAllGlobals())

describe('public catalog reads', () => {
  it('accepts omitted optional tags and never sends session credentials', async () => {
    const fetchMock = vi.fn(async (_input: RequestInfo | URL, _init?: RequestInit) => ({
      ok: true,
      json: async () => ({
        public_id: 'public-unit-101',
        revision: 4,
        property: { district: 'Prado Azul' },
        unit: { name: 'Patio' },
        rental_status: 'vacant',
        gallery: [],
      }),
    } as Response))
    vi.stubGlobal('fetch', fetchMock)

    const listing = await readPublicListing('public-unit-101')

    expect(listing.tags).toEqual([])
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/v1/catalog/listings/public-unit-101',
      expect.objectContaining({ method: 'GET', credentials: 'omit', cache: 'no-store' }),
    )
  })
})
