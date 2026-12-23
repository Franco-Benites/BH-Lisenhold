import { test, expect } from '@playwright/test'
import { build, createServer, type ViteDevServer } from 'vite'
import { createServer as createHttpServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import { launchBrowser } from './browser'

let server: ViteDevServer
let origin: string

test.beforeAll(async () => {
  server = await createServer({ server: { host: '127.0.0.1', port: 0, strictPort: true } })
  await server.listen()
  const address = server.httpServer?.address()
  if (!address || typeof address === 'string') throw new Error('Missing local server address')
  origin = 'http://127.0.0.1:' + address.port
})

test.afterAll(async () => { await server?.close() })

test('public shell is read only and private views validate the session', async ({ playwright }) => {
  const browser = await launchBrowser(playwright.chromium, { headless: true })
  try {
    const page = await browser.newPage({ serviceWorkers: 'block' })
    const apiRequests: string[] = []
    page.on('request', request => {
      const path = new URL(request.url()).pathname
      if (path.startsWith('/api/')) apiRequests.push(path)
    })
    await page.route('**/api/v1/auth/session', route => route.fulfill({ status: 401, contentType: 'application/json', body: '{"code":"unauthenticated"}' }))
    await page.route('**/api/v1/auth/context', route => route.fulfill({ status: 200, contentType: 'application/json', body: '{"csrf_token":"synthetic-context"}' }))
    await page.route('**/api/v1/catalog/listings/sample-patio', route => route.fulfill({ status: 503, contentType: 'application/json', body: '{"code":"identity_unavailable"}' }))
    await page.goto(origin + '/l/sample-patio')
    await expect(page.getByRole('heading', { name: 'Public listing', exact: true })).toBeVisible()
    await expect(page.getByRole('alert')).toContainText('No se pudo determinar el estado del alquiler')
    const publicRequests = [...apiRequests]
    await page.goto(origin + '/')
    await expect(page.getByRole('heading', { name: 'Public catalog', exact: true })).toBeVisible()
    expect(apiRequests).toEqual(publicRequests)

    await page.goto(origin + '/admin')
    await expect(page.getByLabel('Email')).toBeVisible()
    await page.goto(origin + '/unit')
    await expect(page.getByLabel('Username')).toBeVisible()
    await page.goto(origin + '/unknown')
    await expect(page.getByRole('heading', { name: 'Page not found', exact: true })).toBeVisible()
    expect(apiRequests).toEqual([
      '/api/v1/catalog/listings/sample-patio',
      '/api/v1/auth/session', '/api/v1/auth/context',
      '/api/v1/auth/session', '/api/v1/auth/context',
    ])
    expect(apiRequests.filter(path => path.endsWith('/auth/sign-in'))).toHaveLength(0)
  } finally { await browser.close() }
})

test('the install manifest includes standalone scope and usable PNG icons', async ({ request }) => {
  const response = await request.get(origin + '/manifest.webmanifest')
  expect(response.ok()).toBe(true)
  const manifest = await response.json()
  expect(manifest).toMatchObject({ name: 'BH-Lisenhold', start_url: '/', scope: '/', display: 'standalone' })
  for (const size of [192, 512]) {
    const icon = manifest.icons.find((item: { sizes: string; type: string }) =>
      item.sizes === size + 'x' + size && item.type === 'image/png')
    expect(icon).toBeDefined()
    const image = await request.get(origin + icon.src)
    expect(image.ok()).toBe(true)
    const bytes = await image.body()
    expect(bytes.subarray(0, 8).toString('hex')).toBe('89504e470d0a1a0a')
    expect([bytes.readUInt32BE(16), bytes.readUInt32BE(20)]).toEqual([size, size])
  }
})

test('the production shell registers its root worker and keeps private data off the cache', async ({ playwright }) => {
  // Playwright sets NODE_ENV=test. Exercise the production registration path.
  const previousNodeEnv = process.env.NODE_ENV
  let result: Awaited<ReturnType<typeof build>>
  try {
    process.env.NODE_ENV = 'production'
    result = await build({ logLevel: 'silent', mode: 'production', build: { write: false } })
  } finally {
    if (previousNodeEnv === undefined) delete process.env.NODE_ENV
    else process.env.NODE_ENV = previousNodeEnv
  }
  const bundle = Array.isArray(result) ? result[0] : result
  if (!('output' in bundle)) throw new Error('Missing production build')
  const files = new Map(bundle.output.map(file => [
    '/' + file.fileName,
    file.type === 'chunk' ? file.code : file.source,
  ]))
  const http = createHttpServer((req, res) => {
    const path = new URL(req.url ?? '/', 'http://127.0.0.1').pathname
    if (path === '/api/v1/unit/me') {
      res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' })
      res.end('{"username":"synthetic-private"}')
      return
    }
    const file = files.get(path.startsWith('/l/') ? '/index.html' : path)
    if (file === undefined) { res.writeHead(404); res.end(); return }
    const type = path.endsWith('.js') ? 'text/javascript' : path.endsWith('.css') ? 'text/css' : 'text/html'
    res.writeHead(200, { 'Content-Type': type })
    res.end(file)
  })
  const browser = await launchBrowser(playwright.chromium, { headless: true })
  try {
    await new Promise<void>(done => http.listen(0, '127.0.0.1', done))
    const address = http.address()
    if (!address || typeof address === 'string') throw new Error('Missing local address')
    const context = await browser.newContext()
    const page = await context.newPage()
    await page.goto('http://127.0.0.1:' + address.port + '/l/sample-patio')
    await expect(page.getByRole('heading', { name: 'Public listing' })).toBeVisible()
    await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true)
    await page.reload()
    const snapshot = await page.evaluate(async () => {
      await fetch('/api/v1/unit/me')
      const entries = []
      for (const name of await caches.keys()) {
        const cache = await caches.open(name)
        for (const request of await cache.keys()) {
          entries.push({ url: request.url, body: await (await cache.match(request))?.text() })
        }
      }
      return entries
    })
    expect(snapshot.length).toBeGreaterThan(0)
    expect(snapshot.every(entry => /\/assets\/[^/]+-[A-Za-z0-9_-]{8,}\.(js|css)$/.test(entry.url))).toBe(true)
    expect(JSON.stringify(snapshot)).not.toContain('synthetic-private')
    await context.setOffline(true)
    expect(await page.evaluate(() => fetch('/api/v1/unit/me').then(() => true, () => false))).toBe(false)
  } finally {
    await browser.close()
    if (http.listening) await new Promise<void>((done, reject) => http.close(error => error ? reject(error) : done()))
  }
})
