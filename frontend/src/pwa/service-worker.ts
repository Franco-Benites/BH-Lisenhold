/// <reference lib="webworker" />

const worker = self as unknown as ServiceWorkerGlobalScope
const cachePrefix = 'bh-lisenhold-static-'
const cacheName = cachePrefix + 'v1'
const versionedAsset = /^\/assets\/[^/]+-[A-Za-z0-9_-]{8,}\.(?:js|css|woff2?|png|svg|webp)$/

worker.addEventListener('install', event => {
  event.waitUntil(worker.skipWaiting())
})

worker.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const names = await caches.keys()
    await Promise.all(names.filter(name => name.startsWith(cachePrefix) && name !== cacheName).map(name => caches.delete(name)))
    await worker.clients.claim()
  })())
})

worker.addEventListener('fetch', event => {
  const request = event.request
  const url = new URL(request.url)
  if (request.method !== 'GET' || url.origin !== worker.location.origin || url.search ||
      !versionedAsset.test(url.pathname) || request.headers.has('Authorization')) return

  event.respondWith((async () => {
    const cache = await caches.open(cacheName)
    const cached = await cache.match(request)
    if (cached) return cached
    const response = await fetch(request)
    const policy = response.headers.get('Cache-Control') ?? ''
    if (response.status === 200 && !response.redirected && !/\b(?:private|no-store|no-cache)\b/i.test(policy)) {
      try { await cache.put(request, response.clone()) } catch { /* Storage may be unavailable. */ }
    }
    return response
  })())
})

export {}
