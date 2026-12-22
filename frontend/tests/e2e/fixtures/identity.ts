import { randomBytes } from 'node:crypto'
import fixture from './identity.json' with { type: 'json' }

export type Scenario = keyof typeof fixture.scenarios
export type Client = keyof typeof fixture.clients

const password = () => randomBytes(24).toString('base64url')

export function createIdentityState(scenario: Scenario) {
  const { start, owner, clients, units, stays, scenarios } = fixture
  const selected = scenarios[scenario].map(name => {
    const stay = stays[name as keyof typeof stays]
    if (!stay) throw new Error(`Unknown stay in ${scenario}`)
    return stay
  })

  return {
    ...structuredClone({ start, owner, clients, units, stays: selected }),
    // Keep this separate from any browser payload or diagnostic output.
    secrets: {
      owner: password(),
      units: { '101': scenario === 'deferred' ? null : password(), '102': password() },
      totpSeed: randomBytes(20),
      recoveryCodes: Array.from({ length: 10 }, () => randomBytes(16).toString('hex')),
    },
  }
}
