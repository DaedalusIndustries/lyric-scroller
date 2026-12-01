// Offline support. App files: use the network when online (so updates show up),
// fall back to the saved copy when offline. Google sign-in and Drive calls are never cached.
const CACHE = 'lyric-scroller-v1';
const APP_FILES = ['./', 'index.html', 'style.css', 'config.js', 'store.js', 'drive.js', 'player.js', 'app.js',
  'manifest.webmanifest', 'icon.svg',
  'https://cdnjs.cloudflare.com/ajax/libs/mammoth/1.6.0/mammoth.browser.min.js'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(APP_FILES)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET') return;
  const ownFile = url.origin === location.origin;
  const mammoth = url.hostname === 'cdnjs.cloudflare.com';
  if (!ownFile && !mammoth) return;   // Google APIs etc. go straight to the network
  if (mammoth) {   // never changes: saved copy first
    e.respondWith(caches.match(e.request).then(r => r || fetch(e.request)));
    return;
  }
  e.respondWith(
    fetch(e.request).then(res => {
      const copy = res.clone();
      caches.open(CACHE).then(c => c.put(e.request, copy));
      return res;
    }).catch(() => caches.match(e.request, { ignoreSearch: true }))
  );
});
