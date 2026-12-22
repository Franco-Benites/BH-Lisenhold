import { expect, test } from 'vitest'
import { createIdentityState, type Scenario } from './identity'

test('each story starts with independent clients, units and stays', () => {
  const stories: Scenario[] = ['access', 'handover', 'isolation', 'devices', 'help']
  for (const story of stories) {
    const first = createIdentityState(story)
    const second = createIdentityState(story)
    const { clients, units } = first
    expect(clients.visitor.role).toBe('visitor')
    expect(clients.owner.role).toBe('admin')
    expect(clients.phone101.ip).toBe(clients.laptop101.ip)
    expect(clients.phone101.unit).toBe(clients.laptop101.unit)
    expect(clients.phone102.unit).not.toBe(clients.phone101.unit)
    expect(units['101'].publishedTitle).toBeTruthy()
    expect(units['101'].pendingTitle).not.toBe(units['101'].publishedTitle)
    expect(units['102'].publishedTitle).toBeNull()
    first.stays.length = 0
    first.units['101'].pendingTitle = 'Changed'
    expect(second.stays.length).toBeGreaterThan(0)
    expect(second.units['101'].pendingTitle).not.toBe('Changed')
    expect(first.secrets.owner === second.secrets.owner).toBe(false)
    expect(first.secrets.units['101'] === second.secrets.units['101']).toBe(false)
    expect(first.secrets.units['101'] === first.secrets.units['102']).toBe(false)
  }
})

test('vacancy, deferred assignment and successive stays have distinct starting states', () => {
  const vacant = createIdentityState('vacant')
  const deferred = createIdentityState('deferred')
  const history = createIdentityState('isolation')
  expect(vacant.stays.some(s => s.unit === '101')).toBe(false)
  expect(Boolean(vacant.secrets.units['101'])).toBe(true)
  expect(deferred.secrets.units['101'] === null).toBe(true)
  expect(deferred.units['101'].username).toBe(history.units['101'].username)
  const stays = history.stays.filter(s => s.unit === '101')
  expect(stays.map(s => s.occupant)).toEqual(['Alex', 'Sam'])
  expect(stays[0].id).not.toBe(stays[1].id)
  expect(stays[0].moveOut).toBeTruthy()
  expect(stays[1].moveOut).toBeNull()
})
