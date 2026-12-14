/* জরিপ রেজিস্টার — Service Worker
   অ্যাপে কোনো বদল আনলে নিচের VERSION সংখ্যাটা বাড়িয়ে দিন (যেমন v1.0.1), তাহলে সবার ফোনে নতুন কপি যাবে। */
const VERSION = 'jorip-v1.0.0';
const CORE = ['./', 'index.html', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/icon-maskable-512.png', 'icons/apple-touch-icon.png', 'icons/favicon-32.png'];
const EXTERNAL = ['www.gstatic.com', 'fonts.googleapis.com', 'fonts.gstatic.com', 'cdnjs.cloudflare.com'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(CORE)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== VERSION && k.startsWith('jorip-')).map(k => caches.delete(k))))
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
        fetch(r).then(res => { if (res && res.ok) { const cp = res.clone(); caches.open(VERSION).then(c => c.put('index.html', cp)); } return res; })
                .catch(() => caches.match('index.html'))
      );
      return;
    }
    e.respondWith(                           // বাকি ফাইল: জমানো কপি দেখাও, পেছনে নতুনটা আনো
      caches.match(r).then(hit => {
        const net = fetch(r).then(res => { if (res && res.ok) { const cp = res.clone(); caches.open(VERSION).then(c => c.put(r, cp)); } return res; }).catch(() => hit);
        return hit || net;
      })
    );
    return;
  }
  if (EXTERNAL.includes(u.hostname)) {       // Firebase লাইব্রেরি, ফন্ট ইত্যাদি
    e.respondWith(
      caches.open(VERSION).then(async c => {
        const hit = await c.match(r);
        const net = fetch(r).then(res => { if (res && (res.ok || res.type === 'opaque')) c.put(r, res.clone()); return res; }).catch(() => hit);
        return hit || net;
      })
    );
  }
  /* Firebase লগইন/ডেটাবেসের অনুরোধ (googleapis.com) কখনো জমানো হয় না */
});
