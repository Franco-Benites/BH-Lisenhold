import {
  initialData,
  stay,
  type Role,
  type Session,
  type SessionPort,
  type Records,
  type AuthStep,
  type Outcome,
} from './model'
type Challenge = {
  purpose: 'login' | 'test' | 'reset' | 'activate'
  expires: number
  valid: boolean
  verified: boolean
  code: string
}
export type Signal = {
  role: Role
  event: 'exit' | 'ended' | 'expired' | 'rotate' | 'other'
  subject: string
  device?: string
}
export const demoPassword = 'Lima2026!'
export const temporary = 'Inicio302!'
export const renewal = 'Nueva302!'

export function flag(key: string, value?: string) {
  try {
    if (value !== undefined) localStorage.setItem('bh.p1.' + key, value)
    return localStorage.getItem('bh.p1.' + key)
  } catch {
    return null
  }
}
// Puerto local. La sesión y los datos de prueba viven solo en memoria.
export class DemoSession implements SessionPort {
  private data: Records
  private secret = demoPassword
  private session?: Session
  private oldActive = true
  private remembered = false
  private admin: boolean
  private ended = false
  private renewed = false
  private used = false
  private challenge?: Challenge
  private rememberNext = false
  private counter = 124
  private desktop = false
  private channel?: BroadcastChannel
  constructor(readonly role: Role) {
    this.admin = role === 'admin'
    this.data = initialData(this.admin)
  }
  connect(receive: (event: Signal['event']) => void) {
    this.desktop = matchMedia('(min-width:960px)').matches
    if (!this.admin) {
      if (flag('occupancy') === 'ended') this.end(false)
      else if (flag('occupancy') === 'new') this.next(false)
    }
    const listen = (signal: Signal) => {
      if (signal.role !== this.role) return
      if (signal.event === 'rotate') {
        this.next(false)
        receive('rotate')
        return
      }
      if (signal.subject !== this.data.profile.id) return
      if (signal.event === 'other') {
        if (signal.device) this.remove(signal.device)
        receive('other')
        return
      }
      if (signal.event === 'ended') this.end(false)
      else this.leave()
      receive(signal.event)
    }
    if (typeof BroadcastChannel !== 'undefined') {
      this.channel = new BroadcastChannel('bh-lisenhold.p1')
      this.channel.onmessage = (e) => listen(e.data)
    }
    const storage = (e: StorageEvent) => {
      if (e.key === 'bh.p1.signal' && e.newValue) listen(JSON.parse(e.newValue))
    }
    window.addEventListener('storage', storage)
    return () => {
      this.channel?.close()
      window.removeEventListener('storage', storage)
    }
  }
  private emit(event: Signal['event'], device?: string) {
    const message: Signal = { event, role: this.role, subject: this.data.profile.id, device }
    if (this.channel) this.channel.postMessage(message)
    else flag('signal', JSON.stringify({ ...message, time: Date.now() }))
  }
  get identifier() {
    return this.admin ? this.data.profile.email : 'olivos302'
  }
  get holder() {
    return this.challenge?.purpose === 'activate' ? this.data.profile : null
  }
  get code() {
    return this.challenge?.code ?? ''
  }
  get purpose() {
    return this.challenge?.purpose
  }
  get closed() {
    return this.ended
  }
  get second() {
    return this.renewed
  }
  get signed() {
    return !!this.session
  }
  get allowedActivation() {
    return !this.admin && !this.ended && !this.used && !this.renewed
  }
  get canReset() {
    return !!this.challenge?.verified && this.purpose === 'reset'
  }
  get demoMailbox() {
    return this.data.profile.email
  }
  get preset() {
    return this.secret === demoPassword || this.secret === renewal ? this.secret : ''
  }

  private issue(purpose: Challenge['purpose'], valid = true) {
    this.challenge = {
      purpose,
      valid,
      expires: Date.now() + 300000,
      verified: false,
      code: '123456',
    }
  }
  expireLink() {
    if (this.challenge) this.challenge.expires = 0
  }
  resend() {
    if (this.challenge)
      this.challenge = {
        ...this.challenge,
        expires: Date.now() + 300000,
        verified: false,
        code: this.code === '123456' ? '654321' : '123456',
      }
  }
  cancel() {
    this.challenge = undefined
  }
  start(user: string, password: string, remember: boolean): AuthStep {
    this.cancel()
    if (this.ended) return 'ended'
    if (user.trim().toLowerCase() !== this.identifier.toLowerCase()) return 'invalid'
    if (this.allowedActivation && password === temporary) {
      this.issue('activate')
      return 'activate'
    }
    if (password !== this.secret) return 'invalid'
    if (this.admin && !this.remembered) {
      this.rememberNext = remember
      this.issue('login')
      return 'challenge'
    }
    this.open()
    return 'active'
  }
  private open() {
    const current = {
      id: 'here-' + Date.now(),
      current: true,
      name: this.desktop ? 'Windows · Chrome' : 'iPhone · Safari',
      desktop: this.desktop,
      detail: 'Lima, Perú · Ahora',
    }
    const other = {
      id: 'another',
      current: false,
      name: this.desktop ? 'iPhone · Safari' : 'Windows · Chrome',
      desktop: !this.desktop,
      detail: 'Lima, Perú · Hoy, 08:20',
    }
    this.session = {
      id: current.id,
      role: this.role,
      personId: this.data.profile.id,
      lease: this.admin ? undefined : stay(this.data.profile),
      devices: this.oldActive ? [current, other] : [current],
    }
  }
  request(user: string) {
    this.issue('reset', !this.ended && user.trim().toLowerCase() === this.identifier.toLowerCase())
  }
  testCode() {
    this.read()
    this.issue('test')
  }
  verify(code: string): Outcome {
    const c = this.challenge
    if (!c || c.verified || c.expires <= Date.now()) return 'expired'
    if (!c.valid || code !== c.code || c.purpose === 'activate') return 'invalid'
    if (c.purpose === 'login') {
      this.remembered = this.rememberNext
      this.open()
    }
    if (c.purpose === 'reset') c.verified = true
    else this.cancel()
    return 'ok'
  }
  reset(password: string): Outcome {
    const c = this.challenge
    if (!c || c.expires <= Date.now() || this.ended) return 'expired'
    if (!c.valid || !(c.purpose === 'activate' || (c.purpose === 'reset' && c.verified)))
      return 'invalid'
    this.secret = password
    this.used = true
    this.remembered = false
    this.leave()
    this.emit('exit')
    if (c.purpose === 'activate') this.open()
    else this.oldActive = false
    return 'ok'
  }
  read() {
    if (
      !this.session ||
      this.ended ||
      this.session.personId !== this.data.profile.id ||
      (!this.admin && this.session.lease?.stayId !== stay(this.data.profile).stayId)
    )
      throw Error('La sesión no está vigente.')
    return { session: this.session, data: this.data }
  }
  patch(next: Partial<Records>) {
    this.read()
    if (next.profile && next.profile.id !== this.data.profile.id)
      throw Error('Identidad incorrecta.')
    if (!this.admin && (next.payments || next.cash !== undefined))
      throw Error('Operación no disponible.')
    this.data = { ...this.data, ...next }
  }
  change(current: string, password: string, revoke: boolean) {
    const { session } = this.read()
    if (this.secret !== current) return false
    this.secret = password
    this.used = true
    this.remembered = false
    if (revoke) session.devices.filter((d) => !d.current).forEach((d) => this.revoke(d.id))
    return true
  }
  private remove(id: string) {
    if (id === 'another') this.oldActive = false
    if (this.session)
      this.session = {
        ...this.session,
        devices: this.session.devices.filter((d) => d.current || d.id !== id),
      }
  }
  revoke(id: string) {
    if (!this.read().session.devices.some((d) => d.id === id && !d.current))
      throw Error('Selecciona otro equipo.')
    this.remove(id)
    this.emit('other', id)
  }
  support() {
    this.read()
    return this.counter++
  }
  leave() {
    this.cancel()
    this.session = undefined
  }
  logout(expired = false) {
    this.leave()
    this.emit(expired ? 'expired' : 'exit')
  }
  end(notify = true) {
    if (this.admin) return
    if (notify) {
      this.emit('ended')
      flag('occupancy', 'ended')
    }
    this.leave()
    this.ended = true
    this.data = initialData(false, this.renewed)
    this.oldActive = false
    this.secret = ''
  }
  next(notify = true) {
    if (this.admin) return
    if (notify) {
      this.emit('rotate')
      flag('occupancy', 'new')
    }
    this.leave()
    this.ended = false
    this.renewed = true
    this.oldActive = false
    this.data = initialData(false, true)
    this.secret = renewal
  }
}
