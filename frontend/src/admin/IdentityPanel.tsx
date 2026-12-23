import { useCallback, useEffect, useState } from 'react'
import { requestIdentity } from '../api/identity'
import { readUnitAccess, type StayHistory, type UnitAccess } from '../api/unitAccess'
import { Authenticator } from './Authenticator'
import { PasswordStep } from './PasswordStep'
import { UnitDevices } from './UnitDevices'
import { SignInEvents } from './SignInEvents'
import { CurrentPassword } from './CurrentPassword'

type Property = { property_id: string; name: string }
type Unit = { unit_id: string; unit_number: number; name?: string }

async function readHistory(unitId: string): Promise<StayHistory> {
  const result = await requestIdentity<{ unit_id: string; periods: StayHistory | null }>(`/admin/units/${encodeURIComponent(unitId)}/history`)
  if (!result || result.unit_id !== unitId || (result.periods !== null && !Array.isArray(result.periods))) throw new Error('Invalid unit history')
  return result.periods ?? []
}

function SelectedUnit({ unitId, csrf }: { unitId: string; csrf: string }) {
  const [access, setAccess] = useState<UnitAccess | null>(null)
  const [error, setError] = useState('')
  const [changing, setChanging] = useState(false)
  const [deferred, setDeferred] = useState(false)
  const [revision, setRevision] = useState(0)
  const refresh = useCallback(() => { setAccess(null); setChanging(false); setDeferred(false); setRevision(value => value + 1) }, [])
  const refreshSelectedUnit = useCallback(() => { setRevision(value => value + 1) }, [])
  useEffect(() => {
    let active = true
    setError('')
    void readUnitAccess(unitId).then(value => { if (active) setAccess(value) }).catch(() => { if (active) { setAccess(null); setError('Unable to load unit access.') } })
    return () => { active = false }
  }, [unitId, revision])
  if (!access) return <section><p role="status">{error || 'Checking unit access…'}</p>{error && <button type="button" onClick={refresh}>Retry</button>}</section>
  return <section aria-label="Selected unit">
    {deferred ? <button type="button" onClick={() => setDeferred(false)}>{access.has_password ? 'Manage unit password' : 'Set unit password'}</button> : <PasswordStep unitId={unitId} csrf={csrf} readHistory={readHistory} onChanged={refresh} onPending={setChanging} onDefer={() => setDeferred(true)} />}
    {!changing && <><CurrentPassword unitId={unitId} csrf={csrf} version={access.credential_version} hasPassword={access.has_password} />
      <UnitDevices unitId={unitId} stayId={access.active_stay_id} csrf={csrf} onRefresh={refreshSelectedUnit} />
      <SignInEvents unitId={unitId} /></>}
  </section>
}

export function IdentityPanel({ csrf, onUnitSelected }: { csrf: string; onUnitSelected?: () => void }) {
  const [properties, setProperties] = useState<Property[]>([])
  const [property, setProperty] = useState('')
  const [units, setUnits] = useState<Unit[]>([])
  const [unit, setUnit] = useState('')
  const [status, setStatus] = useState('Loading properties…')
  useEffect(() => {
    const controller = new AbortController()
    void requestIdentity<Property[]>('/admin/properties', { signal: controller.signal }).then(value => { if (!controller.signal.aborted) { setProperties(value ?? []); setStatus('') } }).catch(() => { if (!controller.signal.aborted) setStatus('Unable to load properties.') })
    return () => controller.abort()
  }, [])
  useEffect(() => {
    const controller = new AbortController()
    setUnits([]); setUnit('')
    if (property) {
      setStatus('Loading units…')
      void requestIdentity<{ property_id: string; units?: Unit[] }>(`/admin/properties/${encodeURIComponent(property)}`, { signal: controller.signal }).then(value => {
        if (!value || value.property_id !== property) throw new Error('Invalid property')
        if (!controller.signal.aborted) { setUnits(value.units ?? []); setStatus('') }
      }).catch(() => { if (!controller.signal.aborted) setStatus('Unable to load units.') })
    } else setStatus('')
    return () => controller.abort()
  }, [property])
  return <section><h2>Administrator</h2><Authenticator csrf={csrf} />
    <label>Property <select value={property} onChange={event => { setUnit(''); setProperty(event.target.value) }}><option value="">Select a property</option>{properties.map(item => <option key={item.property_id} value={item.property_id}>{item.name}</option>)}</select></label>
    <label>Unit <select value={unit} disabled={!property || !!status} onChange={event => { const selected = event.target.value; setUnit(selected); if (selected && selected !== unit) onUnitSelected?.() }}><option value="">Select a unit</option>{units.map(item => <option key={item.unit_id} value={item.unit_id}>{item.name || `Unit ${item.unit_number}`}</option>)}</select></label>
    {status && <p role="status">{status}</p>}
    {unit && <SelectedUnit key={unit} unitId={unit} csrf={csrf} />}
  </section>
}
