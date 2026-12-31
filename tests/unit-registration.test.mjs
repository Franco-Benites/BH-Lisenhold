import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  DemoUnitRepository,
  limaDate,
  unitDetailView,
  unitEditView,
} from '../src/entities/unit/demo.ts'

test('Unit detail and edit views follow the unit type and maintenance state', () => {
  assert.equal(unitDetailView({ type: 'Departamento', blocked: false }), 'A404')
  assert.equal(unitDetailView({ type: 'Habitación', blocked: false }), 'A417')
  assert.equal(unitDetailView({ type: 'Minidepartamento', blocked: false }), 'A418')
  assert.equal(unitDetailView({ type: 'Habitación', blocked: true }), 'A415')
  assert.equal(unitEditView({ type: 'Habitación' }), 'A421')
  assert.equal(unitEditView({ type: 'Minidepartamento' }), 'A422')
  assert.equal(unitEditView({ type: 'Departamento' }), 'A411')
})

test('Editing characteristics preserves unit identity and registration retry', () => {
  const repo = new DemoUnitRepository()
  const draft = {
    propertyId: 'p1',
    number: '101',
    type: 'Departamento',
    floor: 'Primer piso',
    area: 38,
    bedrooms: 1,
    bathrooms: 1,
    furnished: false,
    electricity: false,
    sharedWater: false,
    rentCents: 125000,
    depositCents: 125000,
    available: true,
    photos: [],
  }
  repo.register('unit-1', draft)
  assert.throws(() =>
    repo.update('unit-1', {
      area: 0,
      bedrooms: 1,
      bathrooms: 1,
      furnished: true,
      rentCents: 130000,
    }),
  )
  repo.update('unit-1', {
    area: 40,
    bedrooms: 2,
    bathrooms: 1,
    furnished: true,
    rentCents: 130000,
    bathroomKind: 'privado',
    propertyId: 'other',
    number: '999',
  })
  assert.equal(repo.register('unit-1', draft).rentCents, 130000)
  assert.equal(repo.list()[0].propertyId, 'p1')
  assert.equal(repo.list()[0].number, '101')
  assert.equal(repo.list()[0].bathroomKind, 'privado')
})

test('Unit numbers are unique within a property and retries do not duplicate them', () => {
  const repo = new DemoUnitRepository()
  const unit = {
    propertyId: 'p1',
    number: '101',
    type: 'Minidepartamento',
    floor: 'Primer piso',
    area: 38,
    bedrooms: 1,
    bathrooms: 1,
    furnished: false,
    electricity: false,
    sharedWater: false,
    rentCents: 125000,
    depositCents: 125000,
    available: true,
    photos: [],
  }
  assert.deepEqual(repo.register('op1', unit), repo.register('op1', unit))
  assert.throws(() => repo.register('op2', { ...unit, number: ' 101 ' }), /número/i)
  repo.register('op3', { ...unit, propertyId: 'p2' })
  assert.equal(repo.list().length, 2)
})

test('Maintenance blocks availability and reactivation restores it', () => {
  const repo = new DemoUnitRepository(
    () => false,
    () => new Date('2026-07-01T17:00:00Z'),
  )
  const unit = {
    propertyId: 'p1',
    number: '101',
    type: 'Habitación',
    floor: 'Primer piso',
    area: 12,
    bedrooms: 1,
    bathrooms: 1,
    furnished: false,
    electricity: false,
    sharedWater: false,
    rentCents: 70000,
    depositCents: 70000,
    available: true,
    photos: [],
  }
  repo.register('unit-1', unit)
  repo.block('unit-1', { until: '2027-07-15', reason: 'Pintura' })
  assert.equal(repo.list()[0].available, false)
  assert.equal(repo.list()[0].blocked, true)
  assert.equal(repo.register('unit-1', unit).blocked, true)
  repo.unblock('unit-1')
  assert.equal(repo.list()[0].available, true)
  assert.equal(repo.list()[0].blocked, false)
  const occupied = new DemoUnitRepository(() => true)
  occupied.register('occupied', unit)
  assert.throws(
    () => occupied.block('occupied', { until: '2027-07-15', reason: 'Pintura' }),
    /alquiler activo/,
  )
  assert.equal(occupied.list()[0].blocked, false)
})

test('Maintenance rejects past dates, protects its data and rechecks leases on reactivation', () => {
  assert.equal(limaDate(new Date('2026-07-01T02:00:00Z')), '2026-06-30')
  let active = false
  const repo = new DemoUnitRepository(
    () => active,
    () => new Date('2026-07-01T17:00:00Z'),
  )
  const unit = {
    propertyId: 'p1',
    number: '101',
    type: 'Habitación',
    floor: 'Primer piso',
    area: 12,
    bedrooms: 1,
    bathrooms: 1,
    furnished: false,
    electricity: false,
    sharedWater: false,
    rentCents: 70000,
    depositCents: 70000,
    available: true,
    photos: [],
  }
  repo.register('unit-1', unit)
  assert.throws(() => repo.block('unit-1', { until: '2026-06-30', reason: 'Pintura' }))
  repo.block('unit-1', { until: '2026-07-15', reason: 'Pintura' })
  repo.list()[0].maintenance.reason = ''
  assert.equal(repo.list()[0].maintenance.reason, 'Pintura')
  active = true
  assert.throws(() => repo.unblock('unit-1'), /alquiler activo/)
  assert.equal(repo.list()[0].available, false)
})
