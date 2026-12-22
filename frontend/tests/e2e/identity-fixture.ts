import { test as base, type BrowserContext, type Page } from '@playwright/test'
import { launchBrowser } from './browser'
import { createIdentityState, type Client, type Scenario } from './fixtures/identity'

export { expect } from '@playwright/test'

// Injected by Playwright into each isolated page before its scripts run.
declare function captureCopy(text: string): Promise<void>

type Capture = { clipboard: string; whatsapp: string[] }
type ClientSlot = { capture: Capture; context?: BrowserContext }
type Identity = {
  state: ReturnType<typeof createIdentityState>
  verification: 'pass' | 'fail' | 'timeout' | 'replay'
  open(client: Client): Promise<Page>
  captured(client: Client): Capture
  setTime(instant: string): Promise<void>
}

function parseClockTime(instant: string): Date {
  const time = new Date(instant)
  // Date can roll February 30 into March. Check the original day before applying the offset.
  const day = /^\d{4}-\d{2}-\d{2}/.exec(instant.trim())?.[0]
  if (!Number.isFinite(time.getTime()) || (day && !new Date(day).toISOString().startsWith(day))) {
    throw new RangeError('Invalid fixture clock time')
  }
  return time
}

export const test = base.extend<{ scenario: Scenario; identity: Identity }>({
  scenario: ['access', { option: true }],

  browser: [async ({ playwright, browserName, launchOptions, headless, channel }, use) => {
    const browser = await launchBrowser(playwright[browserName], {
      ...launchOptions,
      headless,
      channel: channel ?? launchOptions.channel,
    })
    try {
      await use(browser)
    } finally {
      await browser.close()
    }
  }, { scope: 'worker' }],

  identity: async ({ browser, baseURL, scenario }, use) => {
    const state = createIdentityState(scenario)
    const clients = new Map<Client, ClientSlot>()
    let now = parseClockTime(state.start)

    const identity: Identity = {
      state,
      verification: 'pass',
      captured(client) {
        const capture = clients.get(client)?.capture
        if (!capture) throw new Error('Open the client before reading its captures')
        return capture
      },
      async setTime(instant) {
        now = parseClockTime(instant)
        await Promise.all([...clients.values()].map(slot => slot.context?.clock.setFixedTime(now)))
      },
      async open(client) {
        if (clients.has(client)) throw new Error('This client already has a browser context')
        // Reserve before the first await so concurrent opens cannot replace the same client.
        const slot: ClientSlot = { capture: { clipboard: '', whatsapp: [] } }
        clients.set(client, slot)
        try {
          slot.context = await browser.newContext({
            baseURL, timezoneId: 'America/Lima', serviceWorkers: 'block',
          })
          return await openPage(client, slot.context, slot.capture)
        } catch (error) {
          clients.delete(client)
          await slot.context?.close()
          throw error
        }
      },
    }

    async function openPage(client: Client, context: BrowserContext, capture: Capture) {
      await context.clock.setFixedTime(now)
      await context.exposeFunction('captureCopy', (text: string) => { capture.clipboard = text })
      await context.addInitScript(() => {
        Object.defineProperty(navigator, 'clipboard', {
          value: { writeText: (text: string) => captureCopy(text) },
        })
      })

      // Only synthetic probes are served here. Real application routes must never
      // pass an integration check by falling through to a test double.
      await context.route('**/*', route => {
        const request = route.request()
        const url = new URL(request.url())
        if (url.origin !== baseURL) {
          if (request.isNavigationRequest() && ['wa.me', 'api.whatsapp.com', 'web.whatsapp.com'].includes(url.hostname)) {
            capture.whatsapp.push(url.href)
          }
          return route.abort('blockedbyclient')
        }
        if (url.pathname === '/__fixture/' && request.method() === 'GET') {
          return route.fulfill({ contentType: 'text/html', body: '<!doctype html><title>Browser fixture</title>' })
        }
        if (url.pathname === '/__fixture/api' && request.method() === 'GET') {
          return route.fulfill({ json: { ip: state.clients[client].ip, now: now.toISOString() } })
        }
        if (url.pathname === '/__fixture/verify' && request.method() === 'POST') {
          if (identity.verification === 'timeout') return route.abort('timedout')
          return route.fulfill({ status: identity.verification === 'pass' ? 200 : 403 })
        }
        return route.abort('blockedbyclient')
      })
      const page = await context.newPage()
      await page.goto('/__fixture/')
      return page
    }

    try {
      await use(identity)
    } finally {
      await Promise.all([...clients.values()].map(slot => slot.context?.close()))
    }
  },
})
