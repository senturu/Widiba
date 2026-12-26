// Prima la rete, poi la copia salvata: così gli aggiornamenti arrivano subito e l'app si apre anche offline.
const C='beat-duel-v6',F=['./','app.js','net.js','sign.min.js','style.css','manifest.webmanifest','mqtt.min.js','qrcode.js','bebas.woff2','montserrat.woff2','icon.svg','icon-192.png'];
self.addEventListener('install',e=>{self.skipWaiting();e.waitUntil(caches.open(C).then(c=>c.addAll(F)))});
self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()));
self.addEventListener('fetch',e=>{const u=new URL(e.request.url);if(e.request.method!=='GET'||u.origin!==location.origin)return;
 e.respondWith(fetch(e.request).then(r=>{if(r.ok){const k=r.clone();caches.open(C).then(c=>c.put(e.request,k))}return r}).catch(()=>caches.match(e.request,{ignoreSearch:true})))});
