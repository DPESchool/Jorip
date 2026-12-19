/* Service worker: app install and offline support.
   Bump VERSION on every release so that clients pick up the new build. */
const VERSION = 'v2.8.0';
const PREFIX = 'school-app::' + self.registration.scope + '::';
const CACHE = PREFIX + VERSION;
/* Core files only; install does not fail if an optional file is missing. */
const CORE = ['./', 'index.html'];
const EXTERNAL = ['www.gstatic.com', 'fonts.googleapis.com', 'fonts.gstatic.com', 'cdnjs.cloudflare.com'];

self.addEventListener('install', e => {
  e.waitUntil(
    caches.open(CACHE)
      .then(c => Promise.allSettled(CORE.map(u => c.add(u))))
      .then(() => self.skipWaiting())
  );
});
self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k.startsWith(PREFIX) && k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});
self.addEventListener('fetch', e => {
  const r = e.request;
  if (r.method !== 'GET') return;
  const u = new URL(r.url);
  if (u.origin === location.origin) {
    if (r.mode === 'navigate') {            // Navigation: network first, cached copy when offline
      e.respondWith(
        fetch(r).then(res => { if (res && res.ok) { const cp = res.clone(); caches.open(CACHE).then(c => c.put('index.html', cp)); } return res; })
                .catch(() => caches.match('index.html').then(h => h || caches.match('./')))
      );
      return;
    }
    e.respondWith(                           // Other assets: serve from cache and refresh in the background
      caches.match(r).then(hit => {
        const net = fetch(r).then(res => { if (res && res.ok) { const cp = res.clone(); caches.open(CACHE).then(c => c.put(r, cp)); } return res; }).catch(() => hit);
        return hit || net;
      })
    );
    return;
  }
  if (EXTERNAL.includes(u.hostname)) {       // Firebase SDK, fonts, etc.
    e.respondWith(
      caches.open(CACHE).then(async c => {
        const hit = await c.match(r);
        const net = fetch(r).then(res => { if (res && (res.ok || res.type === 'opaque')) c.put(r, res.clone()); return res; }).catch(() => hit);
        return hit || net;
      })
    );
  }
  /* Firebase auth and database requests (googleapis.com) are never cached */
});
