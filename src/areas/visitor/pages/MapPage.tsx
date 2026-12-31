import { ExploreMap } from '../../../features/listing/explore-map/ExploreMap'

export function MapPage({ initialListingId = '' }: { initialListingId?: string }) {
  return <ExploreMap initialListingId={initialListingId} />
}
