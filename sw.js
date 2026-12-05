// Install each release as a complete set so the stage player starts immediately offline.
const prefix = 'lyric-scroller:' + self.registration.scope + ':';
const CACHE = prefix + 'v3';
const assets = ['index.html', 'style.css', 'word-reader.js', 'config.js', 'store.js',
  'drive.js', 'player.js', 'license.js', 'app.js', 'manifest.webmanifest', 'icon.svg',
  'icon-192.png', 'icon-512.png'];
const urls = new Set(assets.map(path => new URL(path, self.registration.scope).href));
self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(assets.map(path => new Request(path, {cache:'reload'})))));
});
self.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(key => key.startsWith(prefix) && key !== CACHE)
    .map(key => caches.delete(key)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', event => {
  const url = new URL(event.request.url);
  url.search = '';
  const root = self.registration.scope;
  const target = url.href === root ? new URL('index.html', root).href : url.href;
  if (event.request.method === 'GET' && urls.has(target)) {
    event.respondWith(caches.open(CACHE).then(cache => cache.match(target)).then(hit => hit || fetch(event.request)));
  }
});
