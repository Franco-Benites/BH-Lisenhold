export type UnitDraft = {
  propertyId: string
  number: string
  type: string
  floor: string
  area: number
  bedrooms: number
  bathrooms: number
  bathroomKind?: 'privado' | 'compartido'
  furnished: boolean
  electricity: boolean
  sharedWater: boolean
  rentCents: number
  depositCents: number
  available: boolean
  photos: File[]
}
export type UnitBlock = { until: string; reason: string }
export type UnitChanges = Pick<
  UnitDraft,
  'area' | 'bedrooms' | 'bathrooms' | 'furnished' | 'rentCents' | 'bathroomKind'
>
export type DemoUnit = UnitDraft & {
  id: string
  blocked: boolean
  availableBeforeBlock: boolean
  maintenance?: UnitBlock
}
export function unitDetailView(
  unit: Pick<DemoUnit, 'type' | 'blocked'>,
): 'A404' | 'A415' | 'A417' | 'A418' {
  if (unit.blocked) return 'A415'
  if (unit.type === 'Habitación') return 'A417'
  if (unit.type === 'Minidepartamento') return 'A418'
  return 'A404'
}
export function unitEditView(unit: Pick<DemoUnit, 'type'>): 'A411' | 'A421' | 'A422' {
  if (unit.type === 'Habitación') return 'A421'
  if (unit.type === 'Minidepartamento') return 'A422'
  return 'A411'
}

export function limaDate(date = new Date()): string {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: 'America/Lima',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date)
  const value = (type: string) => parts.find((part) => part.type === type)?.value
  return `${value('year')}-${value('month')}-${value('day')}`
}

function copyUnit(unit: DemoUnit): DemoUnit {
  return {
    ...unit,
    photos: [...unit.photos],
    maintenance: unit.maintenance ? { ...unit.maintenance } : undefined,
  }
}

/** Local demonstration. A server must enforce uniqueness and idempotency atomically. */
export class DemoUnitRepository {
  private readonly units = new Map<string, DemoUnit>()
  private readonly original = new Map<string, UnitDraft>()
  private readonly hasActiveLease: (id: string) => boolean
  private readonly now: () => Date

  constructor(
    hasActiveLease: (id: string) => boolean = () => false,
    now: () => Date = () => new Date(),
  ) {
    this.hasActiveLease = hasActiveLease
    this.now = now
  }

  hasNumber(propertyId: string, number: string): boolean {
    const normalized = number.trim().toLocaleLowerCase('es-PE')
    return Array.from(this.units.values()).some(
      (unit) =>
        unit.propertyId === propertyId && unit.number.toLocaleLowerCase('es-PE') === normalized,
    )
  }

  register(operationId: string, draft: UnitDraft): DemoUnit {
    const normalized = { ...draft, number: draft.number.trim(), photos: [...draft.photos] }
    if (
      !operationId ||
      !normalized.propertyId ||
      !normalized.number ||
      !normalized.type ||
      !normalized.floor ||
      !Number.isFinite(normalized.area) ||
      normalized.area <= 0 ||
      !Number.isInteger(normalized.bedrooms) ||
      normalized.bedrooms < 0 ||
      !Number.isInteger(normalized.bathrooms) ||
      normalized.bathrooms < 0 ||
      (normalized.bathroomKind !== undefined &&
        !['privado', 'compartido'].includes(normalized.bathroomKind)) ||
      !Number.isSafeInteger(normalized.rentCents) ||
      normalized.rentCents < 0 ||
      !Number.isSafeInteger(normalized.depositCents) ||
      normalized.depositCents < 0
    )
      throw new Error('Completa los datos válidos del espacio.')
    const prior = this.units.get(operationId)
    if (prior) {
      const initial = this.original.get(operationId)!
      if (
        (Object.keys(normalized) as (keyof UnitDraft)[]).some((key) =>
          key === 'photos'
            ? initial.photos.length !== normalized.photos.length ||
              initial.photos.some((photo, index) => photo !== normalized.photos[index])
            : initial[key] !== normalized[key],
        )
      )
        throw new Error('La operación ya se usó para otro espacio.')
      return copyUnit(prior)
    }
    if (this.hasNumber(normalized.propertyId, normalized.number))
      throw new Error('Ya existe un espacio con ese número en este inmueble.')
    const unit = {
      ...normalized,
      id: operationId,
      blocked: false,
      availableBeforeBlock: normalized.available,
    }
    this.original.set(operationId, normalized)
    this.units.set(operationId, unit)
    return copyUnit(unit)
  }

  list(): DemoUnit[] {
    return Array.from(this.units.values(), copyUnit)
  }

  update(id: string, changes: UnitChanges): DemoUnit {
    const unit = this.units.get(id)
    if (!unit) throw new Error('El espacio ya no está disponible.')
    if (
      !Number.isFinite(changes.area) ||
      changes.area <= 0 ||
      !Number.isInteger(changes.bedrooms) ||
      changes.bedrooms < 0 ||
      !Number.isInteger(changes.bathrooms) ||
      changes.bathrooms < 0 ||
      (changes.bathroomKind !== undefined &&
        !['privado', 'compartido'].includes(changes.bathroomKind)) ||
      !Number.isSafeInteger(changes.rentCents) ||
      changes.rentCents < 0
    )
      throw new Error('Completa los datos válidos del espacio.')
    const updated = {
      ...unit,
      area: changes.area,
      bedrooms: changes.bedrooms,
      bathrooms: changes.bathrooms,
      bathroomKind: Object.hasOwn(changes, 'bathroomKind')
        ? changes.bathroomKind
        : unit.bathroomKind,
      furnished: changes.furnished,
      rentCents: changes.rentCents,
    }
    this.units.set(id, updated)
    return copyUnit(updated)
  }

  block(id: string, details: UnitBlock): void {
    const unit = this.units.get(id)
    if (!unit) throw new Error('El espacio ya no está disponible.')
    if (this.hasActiveLease(id)) throw new Error('Hay un alquiler activo en este espacio.')
    const date = new Date(details.until + 'T00:00:00Z')
    if (
      !/^\d{4}-\d{2}-\d{2}$/.test(details.until) ||
      !Number.isFinite(date.getTime()) ||
      date.toISOString().slice(0, 10) !== details.until ||
      details.until < limaDate(this.now()) ||
      !details.reason.trim()
    )
      throw new Error('Completa la fecha y el motivo del bloqueo.')
    if (!unit.blocked)
      this.units.set(id, {
        ...unit,
        blocked: true,
        availableBeforeBlock: unit.available,
        available: false,
        maintenance: { until: details.until, reason: details.reason.trim() },
      })
  }

  unblock(id: string): void {
    const unit = this.units.get(id)
    if (!unit) throw new Error('El espacio ya no está disponible.')
    if (unit.blocked && unit.availableBeforeBlock && this.hasActiveLease(id))
      throw new Error('Hay un alquiler activo en este espacio.')
    if (unit.blocked)
      this.units.set(id, {
        ...unit,
        blocked: false,
        available: unit.availableBeforeBlock,
        maintenance: undefined,
      })
  }
}
