'use client'
import { useState, useEffect, useRef, useReducer } from 'react'
import {
  Button,
  IconButton,
  ListRow,
  Overlay,
  OverlaySuspended,
  ThemeScope,
  Notice,
} from '../shared/ui'
import { defaults, type Preferences, type Role } from '../entities/session/model'
import { DemoSession, flag, demoPassword, temporary, renewal } from '../entities/session/demo'
import { DemoPropertyRepository } from '../entities/property/demo'
import { DemoUnitRepository, unitDetailView } from '../entities/unit/demo'
import { currentPeriod } from '../features/portfolio/select-period/SelectPeriod'
import {
  FlowContext,
  host,
  isAccess,
  sheets,
  titles,
  type View,
  type Flow,
} from '../entities/session/flow'
import { RecoverConnection } from '../features/access/recover-connection/RecoverConnection'
import type { InstallPrompt } from '../features/account/install-app/InstallApp'
import { Access } from './Access'
import { Private } from './Private'
const parents: Partial<Record<View, View>> = {
  A1307: 'A1306',
  A1308: 'A1306',
  A1317: 'A1306',
  A1304: 'A1303',
  A1314: 'A1303',
  A1311: 'A1310',
  A1312: 'A1310',
  A1319: 'A1310',
  I901: 'I805',
  I903: 'I805',
  I806: 'I805',
  I810: 'I805',
  I108: 'I104',
  I105: 'I104',
  A105: 'A104',
  I106: 'I104',
  A106: 'A104',
}
const portable = () =>
  location.protocol === 'file:' || !!(globalThis as { __BH_ASSETS__?: unknown }).__BH_ASSETS__
const disconnected = () => !navigator.onLine && !portable()
const preferences = (role: Role): Preferences => {
  try {
    return { ...defaults, ...JSON.parse(flag('reading.' + role) ?? '{}') }
  } catch {
    return defaults
  }
}
export function Application({
  initial = 'admin',
  requested,
}: {
  initial?: Role
  requested?: View
}) {
  const [role, setRole] = useState(initial)
  const [prompt, save] = useState<InstallPrompt>()
  useEffect(() => {
    if (!portable() && 'serviceWorker' in navigator && process.env.NODE_ENV === 'production') {
      navigator.serviceWorker.register('/sw.js').catch(() => {
        /* La demo sigue disponible en línea. */
      })
    }
    const handle = (event: Event) => {
      event.preventDefault()
      save(event as InstallPrompt)
    }
    window.addEventListener('beforeinstallprompt', handle)
    return () => window.removeEventListener('beforeinstallprompt', handle)
  }, [])
  return (
    <Portal
      key={role}
      role={role}
      requested={role === initial ? requested : undefined}
      change={() => setRole(role === 'admin' ? 'tenant' : 'admin')}
      prompt={prompt}
      clear={() => save(undefined)}
    />
  )
}
function Portal({
  role,
  requested,
  change,
  prompt,
  clear,
}: {
  role: Role
  requested?: View
  change: () => void
  prompt?: InstallPrompt
  clear: () => void
}) {
  const [api] = useState(() => new DemoSession(role))
  const [portfolio, setPortfolio] = useState(() => ({
    properties: new DemoPropertyRepository(),
    units: new DemoUnitRepository(),
  }))
  const portfolioRef = useRef(portfolio)
  portfolioRef.current = portfolio
  const [selectedProperty, setSelectedProperty] = useState('')
  const selectedPropertyRef = useRef('')
  const [selectedUnit, setSelectedUnit] = useState('')
  const selectedUnitRef = useRef('')
  const [unitType, setUnitTypeState] = useState('')
  const [noticesRead, setNoticesRead] = useState(false)
  const [period, setPeriod] = useState(currentPeriod)
  const [amountsHidden, setAmountsHidden] = useState(true)
  const sessionVisibilityInitialized = useRef(false)
  const unitTypeRef = useRef('')
  const [search, setSearchState] = useState({ query: '', category: 0 })
  const searchRef = useRef(search)
  const searchHistory = useRef(new Map<string, { query: string; category: number }>())
  function setSearch(value: { query: string; category: number }, saveHistory = true) {
    searchRef.current = value
    setSearchState(value)
    if (saveHistory && typeof history.state?.searchKey === 'string')
      searchHistory.current.set(history.state.searchKey, value)
  }
  function setUnitType(value: string) {
    unitTypeRef.current = value
    setUnitTypeState(value)
  }
  function selectProperty(id: string) {
    selectedPropertyRef.current = id
    setSelectedProperty(id)
  }
  function selectUnit(id: string) {
    selectedUnitRef.current = id
    setSelectedUnit(id)
  }
  function clearPortfolio() {
    selectProperty('')
    selectUnit('')
    setUnitType('')
    setNoticesRead(false)
    setPeriod(currentPeriod())
    setAmountsHidden(true)
    sessionVisibilityInitialized.current = false
    noticeOrigin.current = 'A211'
    periodOrigin.current = 'A211'
    unitListOrigin.current = 'A401'
    setSearch({ query: '', category: 0 }, false)
    searchHistory.current.clear()
    setPortfolio({ properties: new DemoPropertyRepository(), units: new DemoUnitRepository() })
  }
  const admin = role === 'admin',
    login = admin ? 'A101' : 'I101',
    root = admin ? 'A1301' : 'I801'
  const [view, setView] = useState<View>(login)
  const [prefs, setPrefs] = useState(defaults)
  const [popup, setPopup] = useState(''),
    [toast, setToast] = useState(''),
    [busy, setBusy] = useState(false),
    [retry, setRetry] = useState(false)
  const [revision, refresh] = useReducer((i: number) => i + 1, 0)
  const [mount, restart] = useReducer((i: number) => i + 1, 0)
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const noteTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const pending = useRef<(() => void) | null>(null)
  const returnTo = useRef<null | View>(requested ?? null)
  const previous = useRef<View>(login)
  const registrationOrigin = useRef<View>('A211')
  const quickOrigin = useRef<View>('A211')
  const propertyOrigin = useRef<View>('A301')
  const unitOrigin = useRef<View>('A304')
  const occupiedOrigin = useRef<View>('A419')
  const occupancyHistoryOrigin = useRef<View>('A304')
  const mapOrigin = useRef<View>('A301')
  const noticeOrigin = useRef<View>('A211')
  const periodOrigin = useRef<View>('A211')
  const utilityOrigin = useRef<View>('A801')
  const publicationPreviewOrigin = useRef<View>('A1008')
  const publicationPhotoOrigin = useRef<View>('A1004')
  const publicationQrOrigin = useRef<View>('A1011')
  const unitListOrigin = useRef<View>('A401')
  const simulate = useRef(false)
  const current = useRef<View>(login)
  const main =
    view === 'A1316'
      ? previous.current
      : view === 'A203'
        ? quickOrigin.current
        : view === 'A208'
          ? periodOrigin.current
          : view === 'A803' || view === 'A804'
            ? utilityOrigin.current
            : (sheets[view] ?? view)
  const previousFocusMain = useRef(main)
  const demo = () => setPopup('Demo')
  function message(text: string) {
    clearTimeout(noteTimer.current)
    setToast(text)
    if (text) noteTimer.current = setTimeout(() => setToast(''), 3600)
  }
  function resetPending() {
    clearTimeout(timer.current)
    pending.current = null
    setRetry(false)
    setBusy(false)
  }
  function navigate(id: View, replace = false) {
    const path = portable()
      ? '#' + id
      : host(id) + (['A101', 'I101', 'A1301', 'I801', 'I901'].includes(id) ? '' : '?vista=' + id)
    try {
      const searchKey = globalThis.crypto.randomUUID()
      searchHistory.current.set(searchKey, searchRef.current)
      const state = {
        screen: id,
        registrationOrigin: registrationOrigin.current,
        quickOrigin: quickOrigin.current,
        propertyOrigin: propertyOrigin.current,
        unitOrigin: unitOrigin.current,
        occupiedOrigin: occupiedOrigin.current,
        occupancyHistoryOrigin: occupancyHistoryOrigin.current,
        mapOrigin: mapOrigin.current,
        noticeOrigin: noticeOrigin.current,
        periodOrigin: periodOrigin.current,
        utilityOrigin: utilityOrigin.current,
        unitListOrigin: unitListOrigin.current,
        unitType: unitTypeRef.current,
        searchKey,
        selectedProperty: selectedPropertyRef.current,
        selectedUnit: selectedUnitRef.current,
      }
      if (replace) history.replaceState(state, '', path)
      else history.pushState(state, '', path)
    } catch (error) {
      if (!portable()) throw error
    }
  }
  function go(to: View, note = '', replace = false, restoring = false) {
    resetPending()
    if (!isAccess(to) && !api.signed) to = login
    if (!isAccess(to) && api.signed && !sessionVisibilityInitialized.current) {
      setAmountsHidden(api.read().data.hideAmounts)
      sessionVisibilityInitialized.current = true
    }
    if (to === 'A212') setAmountsHidden(true)
    if (!restoring && to === 'A203' && current.current !== 'A203')
      quickOrigin.current = current.current
    if (
      !restoring &&
      to === 'A1007' &&
      ['A1002', 'A1008', 'A1012', 'A1019'].includes(current.current)
    )
      publicationPreviewOrigin.current = current.current
    if (!restoring && to === 'A1005' && ['A1004', 'A1012', 'A1017'].includes(current.current))
      publicationPhotoOrigin.current = current.current
    if (!restoring && to === 'A1021' && ['A1010', 'A1011'].includes(current.current))
      publicationQrOrigin.current = current.current
    if (
      !restoring &&
      to === 'A304' &&
      ['A201', 'A212', 'A301', 'A302', 'A204', 'A205'].includes(current.current)
    )
      propertyOrigin.current = current.current
    if (
      !restoring &&
      to === 'A401' &&
      ['A301', 'A302', 'A210', 'A404', 'A415', 'A417', 'A418'].includes(current.current)
    )
      mapOrigin.current = current.current
    if (
      !restoring &&
      to === 'A206' &&
      current.current.startsWith('A2') &&
      !['A206', 'A207'].includes(current.current)
    )
      noticeOrigin.current = current.current
    if (!restoring && to === 'A208' && current.current !== 'A208')
      periodOrigin.current = current.current
    if (
      !restoring &&
      to === 'A803' &&
      !['A803', 'A804', 'A805', 'A806', 'A808'].includes(current.current)
    )
      utilityOrigin.current = ['A201', 'A211', 'A212', 'A1310'].includes(current.current)
        ? current.current
        : 'A801'
    if (!restoring && to === 'A412' && !['A412', 'A413'].includes(current.current))
      occupancyHistoryOrigin.current = current.current
    if (!restoring && to === 'A402' && ['A401', 'A210'].includes(current.current))
      unitListOrigin.current = current.current
    if (
      !restoring &&
      ['A404', 'A415', 'A417', 'A418'].includes(to) &&
      ['A304', 'A401', 'A402', 'A204', 'A205'].includes(current.current)
    )
      unitOrigin.current = current.current
    if (!restoring && to === 'A403' && ['A419', 'A404', 'A417', 'A418'].includes(current.current))
      occupiedOrigin.current = current.current
    if (!restoring && ['A404', 'A415', 'A417', 'A418'].includes(to) && current.current === 'A407')
      unitOrigin.current = 'A301'
    if (!restoring && to === 'A305' && !['A305', 'A306', 'A307'].includes(current.current))
      registrationOrigin.current =
        current.current === 'A203' ? quickOrigin.current : current.current
    if (to === login && ['A103', 'I103'].includes(current.current)) restart()
    if (to === 'A102' && api.purpose !== 'test' && api.purpose !== 'login')
      to = api.signed ? root : login
    if (to === 'I102' && !api.holder) to = login
    if ((to === 'I106' || to === 'A106') && !api.canReset) to = login
    if ((to === 'A105' || to === 'I105') && api.purpose !== 'reset') to = login
    if (!isAccess(current.current) && isAccess(to) && (to === login || !api.signed))
      clearPortfolio()
    if (to === login) {
      api.cancel()
      if (api.signed) {
        api.leave()
        returnTo.current = null
      }
    }
    if (
      (to === root || (admin && to === 'A211') || (!admin && to === 'I201')) &&
      returnTo.current &&
      api.signed
    ) {
      to = returnTo.current
      returnTo.current = null
      note = 'Acceso verificado.'
    }
    if (to === 'A1316') previous.current = current.current
    const sameSelection =
      (history.state?.selectedProperty ?? '') === selectedPropertyRef.current &&
      (history.state?.selectedUnit ?? '') === selectedUnitRef.current
    navigate(to, replace || (to === current.current && sameSelection))
    current.current = to
    setView(to)
    setPopup('')
    message(note)
  }
  function back() {
    if (view === 'A1201') return go('A201')
    if (['A1202', 'A1203', 'A1206', 'A1207', 'A1209'].includes(view)) return go('A1201')
    if (view === 'A1204' || view === 'A1205' || view === 'A1211') return go('A1203')
    if (view === 'A1210') return go('A1205')
    if (view === 'A1208') return go('A1207')
    if (view === 'A1212') return go('A1208')
    if (['A1001', 'A1003'].includes(view)) return go('A211')
    if (view === 'A1015') return go('A1001')
    if (view === 'A1017') return go('A1015')
    if (view === 'A1016') return go('A1002')
    if (view === 'A1019') return go('A1011')
    if (view === 'A1021') return go(publicationQrOrigin.current)
    if (view === 'A1020') return go('A1017')
    if (['A1006', 'A1018', 'A1022'].includes(view)) return go('A1005')
    if (view === 'A1012') return go('A1002')
    if (view === 'A1023') return go('A1012')
    if (['A1002', 'A1011', 'A1014'].includes(view)) return go('A1001')
    if (view === 'A1004') return go('A1003')
    if (view === 'A1005') return go(publicationPhotoOrigin.current)
    if (view === 'A1007') return go(publicationPreviewOrigin.current)
    if (view === 'A1008') return go('A1005')
    if (view === 'A1009') return go('A1001')
    if (['A1010', 'A1013'].includes(view)) return go('A1002')
    if (['A902', 'A906', 'A907', 'A909', 'A910', 'A921'].includes(view)) return go('A901')
    if (['A903', 'A904', 'A905', 'A917', 'A918', 'A919'].includes(view)) return go('A902')
    if (view === 'A908') return go('A907')
    if (['A911', 'A915', 'A916', 'A920'].includes(view)) return go('A910')
    if (view === 'A912') return go('A911')
    if (view === 'A913') return go('A910')
    if (view === 'A914') return go('A913')
    if (['I602', 'I603', 'I604', 'I605', 'I606', 'I607', 'I608', 'I609'].includes(view))
      return go('I601')
    if (['I702', 'I703', 'I704', 'I706', 'I707', 'I710', 'I711', 'I712'].includes(view))
      return go('I701')
    if (view === 'I705') return go('I704')
    if (view === 'I708' || view === 'I709') return go('I707')
    if (view === 'A803') return go(utilityOrigin.current, undefined, true)
    if (view === 'A804') return go('A803', undefined, true)
    if (view === 'A306') return go('A305')
    if (view === 'A304') return go(propertyOrigin.current)
    if (['A404', 'A415', 'A417', 'A418'].includes(view)) return go(unitOrigin.current)
    if (view === 'A413') return go('A412')
    if (view === 'A412') {
      if (occupancyHistoryOrigin.current === 'A308' && selectedUnitRef.current) {
        selectUnit('')
        return go('A412')
      }
      return go(occupancyHistoryOrigin.current === 'A308' ? 'A304' : occupancyHistoryOrigin.current)
    }
    if (['A411', 'A421', 'A422'].includes(view)) {
      const unit = portfolio.units.list().find((item) => item.id === selectedUnitRef.current)
      return go(unit ? unitDetailView(unit) : 'A301')
    }
    if (view === 'A401') return go(mapOrigin.current)
    if (view === 'A402') return go(unitListOrigin.current)
    if (view === 'A419') return go('A401')
    if (view === 'A403') return go(occupiedOrigin.current)
    if (view === 'A420') return go('A403')
    if (view === 'A512' || view === 'A520') return go('A501')
    if (view === 'A502') return go('A501')
    if (view === 'A510') return go('A502')
    if (view === 'A511') return go('A510')
    if (view === 'A519') return go('A502')
    if (view === 'A513' || view === 'A521') return go('A502')
    if (view === 'A514' || view === 'A522') return go('A501')
    if (view === 'A515') return go('A502')
    if (view === 'A516') return go('A515')
    if (view === 'A517') return go('A516')
    if (view === 'A518') return go('A501')
    if (view === 'A523') return go('A518')
    if (view === 'A524') return go('A523')
    if (view === 'A525') return go('A501')
    if (view === 'A503' || view === 'A508') return go('A501')
    if (view === 'A504') return go('A503')
    if (view === 'A505') return go('A504')
    if (view === 'A509') return go('A505')
    if (view === 'A506' || view === 'A507') return go(view === 'A507' ? 'A506' : 'A505')
    if (view === 'A604' || view === 'A617') return go('A601')
    if (view === 'A602' || view === 'A603') return go('A601')
    if (view === 'A605') return go('A602')
    if (['A606', 'A613', 'A616'].includes(view)) return go('A601')
    if (['A607', 'A618', 'A609', 'A612', 'A615'].includes(view)) return go('A606')
    if (['A608', 'A610', 'A611', 'A614'].includes(view)) return go('A607')
    if (view === 'I301') return go('I907')
    if (view === 'I303') return go('I302')
    if (view === 'I302' || view === 'I304' || view === 'I305') return go('I301')
    if (view === 'A204' || view === 'A205') return go('A201')
    if (view === 'A208') return history.back()
    if (view === 'A209' || view === 'A210') return go(amountsHidden ? 'A212' : 'A201')
    if (view === 'A212') return go('A201')
    if (view === 'A206' || view === 'A207') return go(noticeOrigin.current)
    if (view === 'A309') return go('A304')
    if (view === 'A313' || view === 'A314') return go('A301')
    if (view === 'A408') return go('A405')
    if (view === 'A409') return go('A408')
    if (view === 'A410') return go('A301')
    if (view === 'A305') return go(registrationOrigin.current)
    if (view === 'A203') return go(quickOrigin.current)
    if (view === 'A307' || view === 'A405') return go('A301')
    const dest =
      main !== view
        ? main
        : view === 'A102' && api.purpose === 'test'
          ? 'A1317'
          : (parents[view] ?? (isAccess(view) ? login : root))
    if (view === 'A1301') {
      go('A211')
      return
    }
    if (view === 'A102' && api.purpose === 'test') api.cancel()
    go(dest, undefined, view !== main)
  }
  function commit(action: () => void) {
    if (pending.current) return
    pending.current = action
    function attempt() {
      if (disconnected() || simulate.current) {
        simulate.current = false
        setBusy(false)
        setRetry(true)
        return
      }
      setBusy(true)
      timer.current = setTimeout(() => {
        if (disconnected()) {
          setBusy(false)
          setRetry(true)
          return
        }
        pending.current = null
        setBusy(false)
        try {
          action()
        } catch (e) {
          message(e instanceof Error ? e.message : 'No se pudo completar la acción.')
        }
      }, 145)
    }
    attempt()
  }
  function drop(event: 'exit' | 'expired' | 'ended' | 'rotate' | 'other') {
    if (event === 'other') {
      refresh()
      if (current.current === 'A1320' || current.current === 'I902')
        go(admin ? 'A1308' : 'I903', undefined, true)
      return
    }
    resetPending()
    restart()
    clearPortfolio()
    returnTo.current = null
    go(
      event === 'ended' ? 'I905' : event === 'expired' ? (admin ? 'A107' : 'I906') : login,
      event === 'rotate' ? 'Nueva estancia de prueba. Usa la clave Nueva302!' : undefined,
      true,
    )
  }
  function expire() {
    api.logout(true)
    drop('expired')
  }
  useEffect(() => {
    const disconnect = api.connect(drop)
    setPrefs(preferences(role))
    if (api.closed) go('I905', undefined, true)
    else {
      const id = (
        portable() ? location.hash.slice(1) : new URLSearchParams(location.search).get('vista')
      ) as View | null
      if (
        id &&
        Object.hasOwn(titles, id) &&
        id.startsWith(admin ? 'A' : 'I') &&
        isAccess(id) &&
        ['A104', 'I104', 'I108', 'I205', 'A107', 'I906'].includes(id)
      )
        go(id, undefined, true)
      else go(login, requested ? 'Ingresa para ver este contenido.' : undefined, true)
      if (requested) {
        const safe: View[] = [
          'A201',
          'A203',
          'A211',
          'A206',
          'A207',
          'A301',
          'A401',
          'A402',
          'A305',
          'A405',
          'A501',
          'A503',
          'A601',
          'I801',
          'I301',
          'I802',
          'I804',
          'I805',
          'I806',
          'I807',
          'I901',
          'I907',
          'A1301',
          'A1302',
          'A1303',
          'A1305',
          'A1306',
          'A1307',
          'A1308',
          'A1309',
          'A1310',
          'A1311',
          'A1312',
          'A1317',
          'A1318',
        ]
        const utilityExample = id && /^(A8(?:0[1-9]|[12][0-9]|30)|I50[1-8])$/.test(id)
        returnTo.current =
          id && (safe.includes(id) || utilityExample) && host(id) === host(requested)
            ? id
            : requested
      }
    }
    function pop(e: PopStateEvent) {
      if (typeof e.state?.selectedProperty === 'string') selectProperty(e.state.selectedProperty)
      if (typeof e.state?.selectedUnit === 'string') selectUnit(e.state.selectedUnit)
      if (e.state?.registrationOrigin && Object.hasOwn(titles, e.state.registrationOrigin))
        registrationOrigin.current = e.state.registrationOrigin
      if (e.state?.quickOrigin && Object.hasOwn(titles, e.state.quickOrigin))
        quickOrigin.current = e.state.quickOrigin
      if (e.state?.propertyOrigin && Object.hasOwn(titles, e.state.propertyOrigin))
        propertyOrigin.current = e.state.propertyOrigin
      if (e.state?.unitOrigin && Object.hasOwn(titles, e.state.unitOrigin))
        unitOrigin.current = e.state.unitOrigin
      if (e.state?.occupiedOrigin && Object.hasOwn(titles, e.state.occupiedOrigin))
        occupiedOrigin.current = e.state.occupiedOrigin
      if (e.state?.occupancyHistoryOrigin && Object.hasOwn(titles, e.state.occupancyHistoryOrigin))
        occupancyHistoryOrigin.current = e.state.occupancyHistoryOrigin
      if (e.state?.mapOrigin && Object.hasOwn(titles, e.state.mapOrigin))
        mapOrigin.current = e.state.mapOrigin
      if (e.state?.noticeOrigin && Object.hasOwn(titles, e.state.noticeOrigin))
        noticeOrigin.current = e.state.noticeOrigin
      if (e.state?.periodOrigin && Object.hasOwn(titles, e.state.periodOrigin))
        periodOrigin.current = e.state.periodOrigin
      if (e.state?.utilityOrigin && Object.hasOwn(titles, e.state.utilityOrigin))
        utilityOrigin.current = e.state.utilityOrigin
      if (e.state?.unitListOrigin && Object.hasOwn(titles, e.state.unitListOrigin))
        unitListOrigin.current = e.state.unitListOrigin
      if (typeof e.state?.unitType === 'string') setUnitType(e.state.unitType)
      const savedSearch = searchHistory.current.get(e.state?.searchKey)
      setSearch(savedSearch ?? { query: '', category: 0 }, false)
      const target = (e.state?.screen ??
        (portable()
          ? location.hash.slice(1)
          : new URLSearchParams(location.search).get('vista'))) as View
      if (!target || !Object.hasOwn(titles, target) || target[0] !== login[0]) {
        go(api.signed ? root : login, undefined, true)
        return
      }
      if (!api.signed && !isAccess(target)) {
        go(login, undefined, true)
        return
      }
      if (api.signed && isAccess(target)) {
        go(root, undefined, true)
        return
      }
      if (
        api.signed &&
        ['A1304', 'A1314', 'A1316', 'A1319', 'I803', 'I810', 'I808', 'I903'].includes(target)
      ) {
        go(target.startsWith('A13') ? 'A1301' : 'I801', undefined, true)
        return
      }
      const restoredUnit = portfolioRef.current.units
        .list()
        .find((unit) => unit.id === selectedUnitRef.current)
      if (target === 'A414' && (e.state?.consumedBlock === true || restoredUnit?.blocked)) {
        history.back()
        return
      }
      const canRestoreBlock =
        target === 'A414' &&
        ['A404', 'A417', 'A418'].includes(current.current) &&
        !!restoredUnit &&
        !restoredUnit.blocked
      const restorePeriod = target === 'A208'
      const restoreUtility =
        ['A803', 'A804'].includes(target) &&
        typeof e.state?.utilityOrigin === 'string' &&
        Object.hasOwn(titles, e.state.utilityOrigin)
      const restoreCommunication = [
        'A903',
        'A904',
        'A908',
        'A914',
        'I602',
        'I603',
        'I607',
        'I705',
      ].includes(target)
      go(
        (['A406', 'A407'].includes(target) && current.current === 'A405') ||
          canRestoreBlock ||
          restorePeriod ||
          restoreUtility ||
          restoreCommunication
          ? target
          : (sheets[target] ?? target),
        undefined,
        true,
        true,
      )
    }
    window.addEventListener('popstate', pop)
    return () => {
      disconnect()
      clearTimeout(timer.current)
      clearTimeout(noteTimer.current)
      window.removeEventListener('popstate', pop)
    }
  }, [api])
  useEffect(() => {
    if (!api.signed || !api.read().data.idleLock) return
    let last = Date.now()
    const touch = () => {
      if (Date.now() - last > 900000) expire()
      last = Date.now()
    }
    const interval = setInterval(() => {
      if (Date.now() - last > 900000 && api.signed) expire()
    }, 5000)
    window.addEventListener('pointerdown', touch)
    window.addEventListener('keydown', touch)
    return () => {
      clearInterval(interval)
      window.removeEventListener('pointerdown', touch)
      window.removeEventListener('keydown', touch)
    }
  }, [api, view, revision])
  useEffect(() => {
    document.title = (retry ? 'Sin conexión' : titles[view]) + ' · BH-Lisenhold'
  }, [view, retry])
  useEffect(() => {
    const focusOrigin = previousFocusMain.current
    previousFocusMain.current = main
    if (['A1207', 'A1209', 'A1210'].includes(main)) return
    if (
      ((['A1207', 'A1209'].includes(focusOrigin) && main === 'A1201') ||
        (focusOrigin === 'A1210' && main === 'A1205')) &&
      document.activeElement instanceof HTMLElement &&
      document.activeElement.closest('.p-portal:not([hidden])')
    )
      return
    if (['A1010', 'A1011', 'A1013', 'A1018', 'A1020', 'A1021', 'A1022', 'A1023'].includes(main))
      return
    const returningFromPublicationDialog =
      (focusOrigin === 'A1010' && main === 'A1002') ||
      (focusOrigin === 'A1011' && main === 'A1001') ||
      (focusOrigin === 'A1013' && main === 'A1002') ||
      (['A1018', 'A1022'].includes(focusOrigin) && main === 'A1005') ||
      (focusOrigin === 'A1020' && ['A1004', 'A1017'].includes(main)) ||
      (focusOrigin === 'A1023' && main === 'A1012')
    if (
      returningFromPublicationDialog &&
      document.activeElement instanceof HTMLElement &&
      document.activeElement.closest('.p-portal:not([hidden])')
    )
      return
    if ((sheets[view] || view === 'A208') && !retry) return
    if (
      ['A204', 'A205'].includes(main) &&
      document.activeElement?.getAttribute('name') === 'portfolio-search'
    )
      return
    window.scrollTo(0, 0)
    const heading = Array.from(
      document.querySelectorAll<HTMLElement>('.p-portal:not([hidden]) [tabindex="-1"]'),
    ).find((x) => x.getClientRects().length)
    heading?.focus({ preventScroll: true })
  }, [main, retry])
  useEffect(() => {
    const html = document.documentElement
    html.style.fontSize = ['100%', '116%', '132%'][prefs.size] ?? '100%'
    for (const prop of ['contrast', 'motion', 'buttons', 'labels', 'links'] as const)
      html.toggleAttribute('data-p-' + prop, prefs[prop])
    return () => {
      html.style.fontSize = ''
      for (const prop of ['contrast', 'motion', 'buttons', 'labels', 'links'])
        html.removeAttribute('data-p-' + prop)
    }
  }, [prefs])
  const flow: Flow = {
    admin,
    api,
    view,
    main,
    login,
    root,
    go,
    back,
    unitListOrigin: unitListOrigin.current,
    amountsHidden,
    setAmountsHidden,
    commit,
    busy,
    message,
    future: (title, phase = 'P2') => setPopup(title + ' · ' + phase),
    demo,
    prefs,
    apply: (p) => {
      flag('reading.' + role, JSON.stringify(p))
      setPrefs(p)
    },
    refresh,
  }
  const closed = () => setPopup('')
  return (
    <FlowContext.Provider value={flow}>
      <ThemeScope theme="light" className="p-app">
        <OverlaySuspended.Provider value={retry}>
          <div className="p-portal" key={mount} hidden={retry} inert={retry}>
            {isAccess(view) ? (
              <Access change={change} />
            ) : api.signed ? (
              <Private
                prompt={prompt}
                clear={clear}
                portfolio={portfolio}
                selectedProperty={selectedProperty}
                selectProperty={selectProperty}
                selectedUnit={selectedUnit}
                selectUnit={selectUnit}
                unitType={unitType}
                setUnitType={setUnitType}
                search={search}
                setSearch={setSearch}
                noticesRead={noticesRead}
                setNoticesRead={setNoticesRead}
                period={period}
                setPeriod={setPeriod}
                amountsHidden={amountsHidden}
                setAmountsHidden={setAmountsHidden}
              />
            ) : null}
          </div>
        </OverlaySuspended.Provider>
        {retry && (
          <div className="p-portal">
            <Access change={change}>
              <RecoverConnection
                close={resetPending}
                retry={() => {
                  if (disconnected()) return false
                  const action = pending.current
                  resetPending()
                  if (action) commit(action)
                  return true
                }}
              />
            </Access>
          </div>
        )}
        {toast && (
          <div className="p-toast" role="status">
            {toast}
            <IconButton label="Descartar" icon="close" onClick={() => message('')} />
          </div>
        )}
        <Overlay
          title={
            popup === 'Demo' ? 'Demostración · ' + (admin ? 'Administrador' : 'Inquilino') : popup
          }
          open={!!popup}
          onDismiss={closed}
        >
          <div className="p-flow">
            {popup === 'Demo' ? (
              <>
                <Notice icon="info">
                  Datos simulados y temporales. Evita ingresar información real. Al recargar se
                  reinicia la sesión.
                </Notice>
                {!api.signed && (
                  <>
                    <p>
                      Usuario de prueba <strong>{api.identifier}</strong>
                    </p>
                    <p>
                      Clave inicial <strong>{api.second ? renewal : demoPassword}</strong>
                      {admin ? ' · Código inicial 123456' : ''}
                    </p>
                    {api.allowedActivation && (
                      <ListRow
                        title="Probar primer ingreso"
                        detail={'Clave temporal · ' + temporary}
                        leading="lease"
                        onOpen={() => {
                          api.start(api.identifier, temporary, false)
                          go('I102')
                        }}
                      />
                    )}
                    {api.purpose && (
                      <ListRow
                        title="Simular vencimiento"
                        leading="clock"
                        onOpen={() => {
                          api.expireLink()
                          closed()
                          message('El enlace o código ya venció.')
                        }}
                      />
                    )}
                    {api.closed && (
                      <ListRow
                        title="Iniciar nueva estancia"
                        detail="Mismo usuario, otra persona"
                        leading="userPlus"
                        onOpen={() => {
                          api.next()
                          drop('rotate')
                        }}
                      />
                    )}
                    <Button onClick={change} variant="soft">
                      {admin ? 'Soy inquilino' : 'Soy administrador'}
                    </Button>
                  </>
                )}
                {api.signed && (
                  <>
                    <ListRow title="Simular sesión vencida" leading="clock" onOpen={expire} />
                    {!admin && (
                      <ListRow
                        title="Simular fin de estancia"
                        leading="lockKeyhole"
                        onOpen={() => {
                          api.end()
                          drop('ended')
                        }}
                      />
                    )}
                    <ListRow
                      title="Cerrar sesión"
                      leading="logOut"
                      onOpen={() => go(admin ? 'A1313' : 'I904')}
                    />
                  </>
                )}
                <ListRow
                  title="Simular fallo de red"
                  detail="En la siguiente operación"
                  leading="wifiOff"
                  onOpen={() => {
                    simulate.current = true
                    closed()
                    message('La siguiente operación simulará una desconexión.')
                  }}
                />
                {!admin && (api.closed || api.second) && (
                  <ListRow
                    title="Reiniciar ejemplo de inquilino"
                    detail="Volver a los datos originales de prueba"
                    leading="refreshCw"
                    onOpen={() => {
                      api.logout()
                      flag('occupancy', 'initial')
                      location.reload()
                    }}
                  />
                )}
                {!portable() && (
                  <a className="p-demo-code" href="/studio">
                    Abrir laboratorio P0
                  </a>
                )}
              </>
            ) : (
              <>
                <p>
                  Esta sección pertenece a una fase posterior. Puedes seguir explorando las opciones
                  de {admin ? 'Ajustes' : 'Perfil'}.
                </p>
                <Button onClick={closed}>Volver</Button>
              </>
            )}
          </div>
        </Overlay>
      </ThemeScope>
    </FlowContext.Provider>
  )
}
