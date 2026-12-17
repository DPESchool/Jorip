/* Service Worker — অ্যাপ ইনস্টল ও অফলাইনে খোলার জন্য
   অ্যাপে কোনো বদল আনলে নিচের VERSION সংখ্যাটা বাড়িয়ে দিন (যেমন v2.0.1), তাহলে সবার ফোনে নতুন কপি যাবে। */
const VERSION = 'v2.5.0';
const PREFIX = 'school-app::' + self.registration.scope + '::';
const CACHE = PREFIX + VERSION;
/* শুধু এই দুটো জরুরি। অন্য ফাইল না থাকলেও ইনস্টল আটকাবে না। */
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
    if (r.mode === 'navigate') {            // পেজ খোলা: আগে ইন্টারনেট, না থাকলে জমানো কপি
      e.respondWith(
        fetch(r).then(res => { if (res && res.ok) { const cp = res.clone(); caches.open(CACHE).then(c => c.put('index.html', cp)); } return res; })
                .catch(() => caches.match('index.html').then(h => h || caches.match('./')))
      );
      return;
    }
    e.respondWith(                           // বাকি ফাইল: জমানো কপি দেখাও, পেছনে নতুনটা আনো
      caches.match(r).then(hit => {
        const net = fetch(r).then(res => { if (res && res.ok) { const cp = res.clone(); caches.open(CACHE).then(c => c.put(r, cp)); } return res; }).catch(() => hit);
        return hit || net;
      })
    );
    return;
  }
  if (EXTERNAL.includes(u.hostname)) {       // Firebase লাইব্রেরি, ফন্ট ইত্যাদি
    e.respondWith(
      caches.open(CACHE).then(async c => {
        const hit = await c.match(r);
        const net = fetch(r).then(res => { if (res && (res.ok || res.type === 'opaque')) c.put(r, res.clone()); return res; }).catch(() => hit);
        return hit || net;
      })
    );
  }
  /* Firebase লগইন/ডেটাবেসের অনুরোধ (googleapis.com) কখনো জমানো হয় না */
});
