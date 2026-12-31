export type Role = 'admin' | 'tenant'
export type Profile = {
  id: string
  name: string
  email: string
  phone: string
  photo: string
  visible: boolean
}
export type Device = {
  id: string
  current: boolean
  name: string
  desktop: boolean
  detail: string
}
export type Lease = {
  accountId: string
  personId: string
  stayId: string
  contractId: string
  building: string
  unit: string
  end: string
}
export type Session = { id: string; role: Role; personId: string; lease?: Lease; devices: Device[] }
export type PaymentMethod = {
  id: string
  type: 'Yape' | 'Banco'
  holder: string
  number: string
  cci: string
  bank: string
  kind: string
  visible: boolean
  qr?: { name: string; size: number; src: string }
}
export type Records = {
  profile: Profile
  payments: PaymentMethod[]
  cash: boolean
  notifications: boolean[]
  hideAmounts: boolean
  idleLock: boolean
}
export type AuthStep = 'active' | 'challenge' | 'activate' | 'invalid' | 'ended'
export type Outcome = 'ok' | 'invalid' | 'expired'
export type SessionPort = {
  start(user: string, password: string, remember: boolean): AuthStep
  request(user: string): void
  verify(code: string): Outcome
  reset(password: string): Outcome
  change(current: string, password: string, revoke: boolean): boolean
  read(): { session: Session; data: Records }
  patch(next: Partial<Records>): void
  revoke(id: string): void
  leave(): void
  readonly signed: boolean
  readonly identifier: string
  readonly holder: Profile | null
  readonly purpose: 'login' | 'test' | 'activate' | 'reset' | undefined
  readonly closed: boolean
  readonly canReset: boolean
  cancel(): void
  resend(): void
  testCode(): void
  logout(expired?: boolean): void
  support(): number
}
// Solo el prototipo facilita los desafíos y cambios de ocupante.
export type TrialPort = SessionPort & {
  readonly preset: string
  readonly demoMailbox: string
  readonly code: string
  next(): void
}
export const assets = (name: string) =>
  (globalThis as { __BH_ASSETS__?: Record<string, string> }).__BH_ASSETS__?.[name] ??
  '/portal/' + name + '.webp'
export const defaults = {
  size: 0,
  contrast: false,
  motion: false,
  buttons: false,
  labels: false,
  links: false,
}
export type Preferences = typeof defaults
export const initialData = (admin: boolean, second = false): Records => ({
  profile: admin
    ? {
        id: 'owner-1',
        name: 'Diego Rojas',
        email: 'diego@ejemplo.com',
        phone: '+51 900 000 408',
        photo: assets('diego'),
        visible: false,
      }
    : second
      ? {
          id: 'resident-2',
          name: 'Valeria Luna',
          email: 'valeria@ejemplo.com',
          phone: '+51 900 000 612',
          photo: '',
          visible: false,
        }
      : {
          id: 'resident-1',
          name: 'Lucía Torres',
          email: 'lucia@ejemplo.com',
          phone: '+51 900 000 210',
          photo: assets('lucia'),
          visible: false,
        },
  payments: admin
    ? [
        {
          id: 'b1',
          type: 'Banco',
          kind: 'Ahorros',
          holder: 'Diego Rojas',
          bank: 'BCP',
          number: '123456784912',
          cci: '00212300012345670037',
          visible: true,
        },
        {
          id: 'y1',
          type: 'Yape',
          kind: '',
          holder: 'Diego Rojas',
          bank: '',
          number: '900000408',
          cci: '',
          visible: true,
          qr: { name: 'QR-Yape.png', size: 87040, src: '' },
        },
      ]
    : [],
  cash: true,
  notifications: admin
    ? [true, true, true, true, false, true, true]
    : [true, true, true, false, true, false],
  hideAmounts: true,
  idleLock: true,
})
export const stay = (p: Profile): Lease => ({
  accountId: 'unit-302',
  personId: p.id,
  stayId: 'stay-' + p.id,
  contractId: 'lease-' + p.id,
  building: 'Los Olivos',
  unit: 'Dpto. 302',
  end: p.id === 'resident-1' ? '30 jun 2027' : '30 jun 2028',
})
export const masked = (email: string) => email.slice(0, 1) + '••••@' + email.split('@')[1]
export const maskedPhone = (p: string) => '+51 9•• ••• ' + p.slice(-3)
