// Solo se precargan recursos públicos de la pantalla de contingencia.
const shell='bh-offline-v1'
const publicFiles=['/sin-conexion.html','/brand.svg','/portal/casa.webp']
self.addEventListener('install',event=>event.waitUntil(caches.open(shell).then(cache=>cache.addAll(publicFiles))))
self.addEventListener('activate',event=>event.waitUntil((async()=>{
 for(const name of await caches.keys())if(name.startsWith('bh-offline-')&&name!==shell)await caches.delete(name)
 await self.clients.claim()
})()))
self.addEventListener('fetch',event=>{
 const req=event.request,url=new URL(req.url)
 if(req.method!=='GET'||url.origin!==location.origin)return
 if(req.mode==='navigate'&&/^\/(?:$|admin\/|mi\/)/.test(url.pathname)){
 event.respondWith(fetch(req).catch(async()=> (await caches.match('/sin-conexion.html'))||Response.error()))
 }else if(publicFiles.includes(url.pathname)&&!url.search){
 event.respondWith(caches.open(shell).then(async cache=> (await cache.match(req))||fetch(req)))
 }
})
