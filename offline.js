'use strict';
const cacheName = 'restoranus-client-mobile-v21';
const files = ['./index.html','./style.css?v=21','./catalog.js?v=21','./service.js?v=18','./app.js?v=21','./install.js',
  './manifest.webmanifest','./icon-192.png','./icon-512.png','./hero.jpg','./plov.jpg','./pizza.jpg','./sushi.jpg','./hummus.jpg','./room.jpg','./mobile.js?v=21','./jsQR.js','./leaflet.js','./leaflet.css',
  './guest-safran.jpg','./guest-forno.jpg','./feed-evos.jpg','./feed-oqtepa.jpg','./safran-table.jpg','./guest-nori.jpg','./forno-oven.jpg','./sumac-mezze.jpg','./guest-oqtepa.jpg','./feedup-counter.jpg',
  './guest-dining-7444736.jpg','./guest-dining-8775040.jpg','./guest-dining-1267321.jpg','./guest-dining-7444129.jpg','./guest-dining-16311689.jpg','./guest-dining-8921578.jpg'];
const known = new Set(files.map(file => new URL(file,self.registration.scope).href));

self.addEventListener('install', event => {
  event.waitUntil(caches.open(cacheName).then(cache => cache.addAll(files)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(keys
    .filter(key => key.startsWith('restoranus-client-mobile-') && key !== cacheName)
    .map(key => caches.delete(key)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', event => {
  const {request} = event;
  if (request.method !== 'GET' || !request.url.startsWith(self.registration.scope)) return;
  if (request.mode === 'navigate') {
    event.respondWith(fetch(request).catch(() => caches.open(cacheName).then(cache => cache.match('./index.html'))));
    return;
  }
  if (known.has(request.url)) event.respondWith(caches.open(cacheName).then(cache => cache.match(request)).then(hit => hit || fetch(request)));
});
