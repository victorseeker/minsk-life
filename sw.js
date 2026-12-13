// Keep private requests, community data and map tiles outside of the cache.
const version='ml-offline-1';
self.addEventListener('install',e=>e.waitUntil(caches.open(version).then(c=>c.add('/offline.html')).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()));
self.addEventListener('fetch',e=>{
 const r=e.request;
 if(r.mode==='navigate'&&r.method==='GET'&&new URL(r.url).origin===location.origin){
  e.respondWith(fetch(r).catch(()=>caches.match('/offline.html')));
 }
});
