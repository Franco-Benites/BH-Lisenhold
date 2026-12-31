import { BrowseCatalog } from '../../../features/listing/browse-catalog/BrowseCatalog'

export function CatalogPage({
  startSearching = false,
  initialDistrict = '',
  initialSearchCleared = false,
  initialDistrictPicker = false,
}: {
  startSearching?: boolean
  initialDistrict?: string
  initialSearchCleared?: boolean
  initialDistrictPicker?: boolean
}) {
  return (
    <BrowseCatalog
      startSearching={startSearching}
      initialDistrict={initialDistrict}
      initialSearchCleared={initialSearchCleared}
      initialDistrictPicker={initialDistrictPicker}
    />
  )
}
