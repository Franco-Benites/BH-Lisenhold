let pendingSearch: string | null = null

export function queueCatalogSearch(value: string) {
  pendingSearch = value
}

export function takeCatalogSearch() {
  const value = pendingSearch
  pendingSearch = null
  return value
}
