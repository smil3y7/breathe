// Najprej omrežje, brez povezave iz predpomnilnika
const CACHE = 'breathe-v1.2.0';
self.addEventListener('install', e => e.waitUntil((async () => {
  const c = await caches.open(CACHE);
  const langs = await (await fetch('lang/index.json')).json();
  await c.addAll(['./','index.html','style.css','app.js','manifest.webmanifest','lang/index.json',
    'icons/favicon.svg','icons/icon-192.png','icons/icon-512.png', ...langs.map(l => `lang/${l.code}.json`)]);
  self.skipWaiting();
})()));
self.addEventListener('activate', e => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k !== CACHE) await caches.delete(k);
  await clients.claim();
})()));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || !e.request.url.startsWith(self.location.origin)) return;
  e.respondWith(fetch(e.request).then(r => {
    if (r.ok) { const copy = r.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)) }
    return r;
  }).catch(() => caches.match(e.request)));
});
