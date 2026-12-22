import { test, expect, type Page } from '@playwright/test'
import { createServer } from 'node:http'
import { resolve } from 'node:path'
import { build } from 'vite'
import { launchBrowser } from './browser'

const asset = '/assets/app-12345678.js'
const listing = '/api/v1/catalog/listings/sample-patio'
const networkOnly = ['/assets/app.js', '/api/v1/unit/me', listing, listing + '/media/public-photo-1']
const write = '/api/v1/auth/unit/sign-in'
const marker = 'synthetic-secret-marker'

async function bundleWorker() {
  const result = await build({
    configFile: false,
    logLevel: 'silent',
    build: {
      write: false,
      rolldownOptions: {
        input: resolve('src/pwa/service-worker.ts'),
        output: { format: 'iife' },
      },
    },
  })
  const bundle = Array.isArray(result) ? result[0] : result
  if (!('output' in bundle)) throw new Error('Expected an in-memory build')
  const worker = bundle.output.find(item => item.type === 'chunk' && item.isEntry)
  if (worker?.type !== 'chunk') throw new Error('No service worker entry point')
  return worker.code
}

async function checkStorage(page: Page) {
  const storage = await page.evaluate(async () => {
    const entries = []
    for (const name of await caches.keys()) {
      const cache = await caches.open(name)
      for (const request of await cache.keys()) {
        const response = await cache.match(request)
        entries.push({
          url: request.url,
          headers: [Array.from(request.headers), response && Array.from(response.headers)],
          body: await response?.text(),
        })
      }
    }
    const registration = await navigator.serviceWorker.ready
    const sync = (registration as ServiceWorkerRegistration & { sync?: { getTags(): Promise<string[]> } }).sync
    return { entries, tags: sync ? await sync.getTags() : [], session: JSON.stringify(sessionStorage) }
  })
  const persisted = await page.context().storageState({ indexedDB: true })
  const snapshot = JSON.stringify([storage, persisted])
  expect(snapshot.includes(marker)).toBe(false)
  expect(snapshot.includes(write)).toBe(false)
  expect(storage.tags).toEqual([])
  expect(storage.entries.map(entry => new URL(entry.url).pathname)).toEqual([asset])
  expect(storage.entries[0].body).toBe('versioned shell')
}

test('only versioned shell assets are cached and offline private writes are never queued', async ({ playwright }) => {
  const worker = await bundleWorker()
  let writes = 0
  const server = createServer((req, res) => {
    const path = req.url
    if (path === '/service-worker.js') {
      res.setHeader('Content-Type', 'text/javascript')
      res.end(worker)
      return
    }
    if (req.method === 'POST') {
      writes++
      res.setHeader('Content-Type', 'application/json')
      res.end(JSON.stringify({ csrf_token: marker }))
      return
    }
    if (path?.startsWith('/assets/')) res.setHeader('Content-Type', 'text/javascript')
    if (path === '/') res.end('<!doctype html><title>Shell</title>')
    else if (path === asset) res.end('versioned shell')
    else res.end('synthetic-response:' + path)
  })

  const browser = await launchBrowser(playwright.chromium, { headless: true })
  try {
    await new Promise<void>((done, reject) => {
      server.once('error', reject)
      server.listen(0, '127.0.0.1', done)
    })
    const address = server.address()
    if (!address || typeof address === 'string') throw new Error('Missing loopback address')
    const context = await browser.newContext()
    const page = await context.newPage()
    await page.goto(`http://127.0.0.1:${address.port}/`)
    await page.evaluate(async () => {
      await navigator.serviceWorker.register('/service-worker.js')
      await navigator.serviceWorker.ready
    })
    await page.reload()
    await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true)
    for (const path of [asset, ...networkOnly]) {
      const body = await page.evaluate(async url => (await fetch(url)).text(), path)
      expect(body).toBe(path === asset ? 'versioned shell' : 'synthetic-response:' + path)
    }
    await expect.poll(() => page.evaluate(async url => !!await caches.match(url), asset)).toBe(true)
    const submit = () => page.evaluate(async ({ write, marker }) => {
      const init = {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: 'PROP001-DEP101', password: marker, turnstile_token: marker }),
      }
      return fetch(write, init).then(response => response.ok, () => false)
    }, { write, marker })
    expect(await submit()).toBe(true)
    expect(writes).toBe(1)
    await checkStorage(page)

    await context.setOffline(true)
    expect(await submit()).toBe(false)
    await checkStorage(page)
    await context.setOffline(false)
    await page.reload()
    await checkStorage(page)
    expect(writes).toBe(1)
  } finally {
    await browser.close()
    if (server.listening) await new Promise<void>((done, reject) => server.close(error => error ? reject(error) : done()))
  }
})

