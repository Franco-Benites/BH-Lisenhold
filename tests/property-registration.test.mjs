import { test } from 'node:test'
import assert from 'node:assert/strict'
import { DemoPropertyRepository } from '../src/entities/property/demo.ts'

test('A retry with the same operation ID does not create another property', () => {
  const repository = new DemoPropertyRepository()
  const draft = {
    name: 'Casa Prado',
    type: 'Casa',
    district: 'Pueblo Libre',
    address: 'Jr. El Prado 420',
  }
  const first = repository.register('registration-1', draft)
  const retry = repository.register('registration-1', draft)
  assert.deepEqual(retry, first)
  assert.equal(repository.list().length, 1)
})

test('Registration rejects empty fields and operation IDs reused for different data', () => {
  const repository = new DemoPropertyRepository()
  const draft = {
    name: 'Casa Prado',
    type: 'Casa',
    district: 'Pueblo Libre',
    address: 'Jr. El Prado 420',
  }
  assert.throws(() => repository.register('bad', { ...draft, name: '   ' }))
  repository.register('first', draft)
  assert.throws(() => repository.register('first', { ...draft, name: 'Casa Grau' }))
  assert.equal(repository.list().length, 1)
})

test('Editing a property does not make the original registration retry overwrite the edit', () => {
  const repository = new DemoPropertyRepository()
  const draft = {
    name: 'Casa Prado',
    type: 'Casa',
    district: 'Pueblo Libre',
    address: 'Jr. El Prado 420',
  }
  repository.register('first', draft)
  repository.update('first', { ...draft, name: 'Casa Prado Norte' })
  assert.equal(repository.register('first', draft).name, 'Casa Prado Norte')
  assert.equal(repository.list().length, 1)
})

test('Archiving is blocked by active leases and restoration preserves the property', () => {
  const repository = new DemoPropertyRepository((id) => id === 'active')
  const draft = {
    name: 'Casa Prado',
    type: 'Casa',
    district: 'Pueblo Libre',
    address: 'Jr. El Prado 420',
  }
  repository.register('active', draft)
  repository.register('free', { ...draft, name: 'Casa Sur' })
  assert.throws(() => repository.archive('active'), /alquileres activos/)
  repository.archive('free')
  assert.deepEqual(
    repository.list().map((item) => item.id),
    ['active'],
  )
  assert.deepEqual(
    repository.archived().map((item) => item.id),
    ['free'],
  )
  repository.restore('free')
  assert.equal(repository.list().length, 2)
})
