import { ListingDetail } from '../../../features/listing/listing-detail/ListingDetail'
import { demoListings } from '../../../entities/listing/demo'

export function ListingPage({ id = 'casa-grau' }: { id?: string }) {
  const listing = demoListings.find((item) => item.id === id)
  return listing ? <ListingDetail listing={listing} /> : null
}
