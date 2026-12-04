// Service worker: keeps the app itself available with no signal.
// Opens instantly from the phone's saved copy, then quietly refreshes the saved copy when there is signal.
// Bump VERSION every time you upload new app files so phones pick up the update.
const VERSION = 'io-tickets-v8';
const SHELL = [
  './',
  './index.html',
  './app.js',
  './styles.css',
  './manifest.webmanifest',
  './icon-v4-192.png',
  './icon-v4-512.png',
  './apple-touch-icon-v4.png'
];

self.addEventListener('install', (e) => {
  e.waitUntil(
    caches.open(VERSION)
      .then((c) => Promise.all(SHELL.map((u) => c.add(new Request(u, { cache: 'reload' })).catch(() => {}))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  const url = new URL(req.url);
  // Never touch Airtable API calls; the app handles offline data itself.
  if (url.origin !== self.location.origin || req.method !== 'GET') return;
  e.respondWith(handle(e, req));
});

async function handle(e, req) {
  const cache = await caches.open(VERSION);
  const isNav = req.mode === 'navigate';
  const key = isNav ? './index.html' : req;
  const hit = await cache.match(key, { ignoreSearch: true, ignoreVary: true });
  const refresh = fetch(isNav ? './index.html' : req.url, { cache: 'no-store' })
    .then((res) => { if (res.ok && !res.redirected) cache.put(key, res.clone()); return res; });
  if (hit) { e.waitUntil(refresh.catch(() => {})); return hit; }
  try { return await refresh; } catch (err) { return Response.error(); }
}
