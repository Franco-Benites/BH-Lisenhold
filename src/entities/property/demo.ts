export type PropertyDraft = {
  name: string
  type: string
  district: string
  address: string
  photo?: File
  showAddress?: boolean
}

export type DemoProperty = PropertyDraft & { id: string; archived: boolean }

function normalize(draft: PropertyDraft): PropertyDraft {
  const result = {
    ...draft,
    name: draft.name.trim(),
    type: draft.type.trim(),
    district: draft.district.trim(),
    address: draft.address.trim(),
  }
  if (!result.name || !result.type || !result.district || !result.address)
    throw new Error('Completa los datos del inmueble.')
  return result
}

/** In-memory demonstration only; the server must enforce authorization and idempotency. */
export class DemoPropertyRepository {
  private readonly registrations = new Map<string, DemoProperty>()
  private readonly original = new Map<string, PropertyDraft>()
  private readonly hasActiveLeases: (id: string) => boolean

  constructor(hasActiveLeases: (id: string) => boolean = () => false) {
    this.hasActiveLeases = hasActiveLeases
  }

  register(operationId: string, draft: PropertyDraft): DemoProperty {
    const normalized = normalize(draft)
    if (!operationId) throw new Error('Falta el identificador de la operación.')
    const existing = this.registrations.get(operationId)
    if (existing) {
      const initial = this.original.get(operationId)!
      if (
        initial.name !== normalized.name ||
        initial.type !== normalized.type ||
        initial.district !== normalized.district ||
        initial.address !== normalized.address ||
        initial.photo !== normalized.photo ||
        initial.showAddress !== normalized.showAddress
      )
        throw new Error('La operación ya se usó para otro inmueble.')
      return { ...existing }
    }

    const property = { ...normalized, id: operationId, archived: false }
    this.original.set(operationId, normalized)
    this.registrations.set(operationId, property)
    return { ...property }
  }

  update(id: string, draft: PropertyDraft): DemoProperty {
    const current = this.registrations.get(id)
    if (!current) throw new Error('El inmueble ya no está disponible.')
    const property = { ...normalize(draft), id, archived: current.archived }
    this.registrations.set(id, property)
    return { ...property }
  }

  list(): DemoProperty[] {
    return Array.from(this.registrations.values())
      .filter((property) => !property.archived)
      .map((property) => ({ ...property }))
  }

  archived(): DemoProperty[] {
    return Array.from(this.registrations.values())
      .filter((property) => property.archived)
      .map((property) => ({ ...property }))
  }

  hasActiveLease(id: string): boolean {
    if (!this.registrations.has(id)) throw new Error('El inmueble ya no está disponible.')
    return this.hasActiveLeases(id)
  }

  archive(id: string): void {
    const property = this.registrations.get(id)
    if (!property) throw new Error('El inmueble ya no está disponible.')
    if (this.hasActiveLeases(id)) throw new Error('Hay alquileres activos en este inmueble.')
    this.registrations.set(id, { ...property, archived: true })
  }

  restore(id: string): void {
    const property = this.registrations.get(id)
    if (!property) throw new Error('El inmueble ya no está disponible.')
    this.registrations.set(id, { ...property, archived: false })
  }
}
