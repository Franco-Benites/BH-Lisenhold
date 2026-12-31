import { demoListings } from '../../../entities/listing/demo'
import { PhotoGallery } from '../../../features/listing/photo-gallery/PhotoGallery'

export function GalleryPage({ id }: { id: string }) {
  const listing = demoListings.find((item) => item.id === id)
  return listing ? <PhotoGallery listing={listing} /> : null
}
