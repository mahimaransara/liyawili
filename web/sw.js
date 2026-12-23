// Change the version with every release, so that phones fetch the new files.
const V = 'liyawili-4';
const CORE = ['./', 'style.css', 'app.js', 'i18n.js', 'files.js', 'vault.js', 'privacy.js', 'worker.js', 'manifest.webmanifest', 'icon-192.png'];
self.addEventListener('install', e => e.waitUntil(caches.open(V).then(c => c.addAll(CORE)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n.startsWith('liyawili-') && n !== V).map(n => caches.delete(n)))).then(() => self.clients.claim())));
// The PDF reader (1.5 MB) is kept only once the person has used it.
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || !e.request.url.startsWith(self.registration.scope)) return;
  e.respondWith(caches.match(e.request, { ignoreSearch: true }).then(hit => hit || fetch(e.request).then(r => {
    if (r.ok) { const copy = r.clone(); e.waitUntil(caches.open(V).then(c => c.put(e.request, copy))); }
    return r;
  })));
});
