import { build } from 'vite'
import type { Browser, Request } from '@playwright/test'

export const identityOrigin = 'https://leases.example.invalid'
export type ApiReply = { status: number; body?: unknown; headers?: Record<string, string> }
export type ApiResponder = (request: Request) => ApiReply | Promise<ApiReply>
type WidgetResult = 'pass' | 'fail' | 'timeout' | 'replay'

// Serve the real production bundle to an isolated browser. Only the API and
// external widget are simulated. Backend authorization is tested in Go.
export async function buildIdentityApp() {
  const previous = process.env.NODE_ENV
  try {
    process.env.NODE_ENV = 'production'
    const result = await build({
      logLevel: 'silent', mode: 'production',
      define: {
        'import.meta.env.VITE_APP_ORIGIN': JSON.stringify(identityOrigin),
        'import.meta.env.VITE_TURNSTILE_SITE_KEY': JSON.stringify('synthetic-site-key'),
        'import.meta.env.VITE_OWNER_WHATSAPP': JSON.stringify('15551234567'),
      },
      build: { write: false },
    })
    const bundle = Array.isArray(result) ? result[0] : result
    if (!('output' in bundle)) throw new Error('Missing application build')
    return new Map(bundle.output.map(file => [
      '/' + file.fileName, file.type === 'chunk' ? file.code : file.source,
    ]))
  } finally {
    if (previous === undefined) delete process.env.NODE_ENV
    else process.env.NODE_ENV = previous
  }
}

export async function openIdentityApp(
  browser: Browser, files: Awaited<ReturnType<typeof buildIdentityApp>>, path: string,
  respond: ApiResponder, widget: WidgetResult = 'pass',
) {
  const context = await browser.newContext({ serviceWorkers: 'block' })
  await context.addInitScript(({ result }) => {
    type Callbacks = {
      callback?: (token: string) => void
      'error-callback'?: () => void
      'timeout-callback'?: () => void
    }
    const widgets = new Map<string, Callbacks>()
    let next = 0
    Object.assign(window, { turnstile: {
      ready: (callback: () => void) => callback(),
      render: (_element: unknown, callbacks: Callbacks) => {
        const id = String(++next)
        widgets.set(id, callbacks)
        queueMicrotask(() => {
          if (result === 'fail') callbacks['error-callback']?.()
          else if (result === 'timeout') callbacks['timeout-callback']?.()
          else callbacks.callback?.('synthetic-widget-proof')
        })
        return id
      },
      reset: (id: string) => widgets.get(id)?.callback?.('synthetic-widget-proof'),
      execute: (id: string) => widgets.get(id)?.callback?.('synthetic-widget-proof'),
      remove: (id: string) => widgets.delete(id),
    } })
  }, { result: widget })
  await context.route('**/*', async route => {
    const request = route.request()
    const url = new URL(request.url())
    if (url.origin === 'https://challenges.cloudflare.com') {
      const callback = url.searchParams.get('onload')
      await route.fulfill({
        contentType: 'text/javascript',
        body: callback ? 'window[' + JSON.stringify(callback) + ']?.()' : '',
      })
      return
    }
    if (url.origin !== identityOrigin) { await route.abort(); return }
    if (url.pathname.startsWith('/api/')) {
      const reply = await respond(request)
      await route.fulfill({
        status: reply.status,
        headers: { 'Cache-Control': 'no-store', ...reply.headers },
        ...(reply.body === undefined ? {} : { json: reply.body }),
      })
      return
    }
    const file = files.get(url.pathname.startsWith('/assets/') ? url.pathname : '/index.html')
    if (file === undefined) { await route.fulfill({ status: 404 }); return }
    const contentType = url.pathname.endsWith('.js') ? 'text/javascript'
      : url.pathname.endsWith('.css') ? 'text/css' : 'text/html'
    await route.fulfill({ contentType, body: typeof file === 'string' ? file : Buffer.from(file) })
  })
  const page = await context.newPage()
  await page.goto(identityOrigin + path)
  return { context, page }
}
