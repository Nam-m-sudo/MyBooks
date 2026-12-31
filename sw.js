// Lets MyBooks open without internet.
const APP = 'mybooks-app-1', COVERS = 'mybooks-covers-1';
const FILES = ['./', 'manifest.webmanifest', 'icon-180.png', 'icon-192.png', 'icon-512.png'];
const COVER_SITES = ['covers.openlibrary.org', 'books.google.com'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(APP).then((c) => c.addAll(FILES)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys()
    .then((keys) => Promise.all(keys.filter((k) => k.startsWith('mybooks-') && k !== APP && k !== COVERS).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});

// the page itself: newest version if online, saved version if not
async function page(req) {
  const cache = await caches.open(APP);
  try {
    const res = await Promise.race([fetch(req), new Promise((_, no) => setTimeout(() => no(new Error('slow')), 4000))]);
    if (res.ok) { await cache.put('./', res.clone()); return res; }
    return (await cache.match('./')) || res;
  } catch (e) { return (await cache.match('./')) || Response.error(); }
}
// covers and fonts: saved copy first
async function saved(req, name) {
  const cache = await caches.open(name), hit = await cache.match(req.url);
  if (hit) return hit;
  const res = await fetch(req);
  if (res.ok || res.type === 'opaque') cache.put(req.url, res.clone()).catch(() => {});
  return res;
}
self.addEventListener('fetch', (e) => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== 'GET') return;
  if (req.mode === 'navigate') return e.respondWith(page(req));
  if (url.origin === location.origin) return e.respondWith(saved(req, APP));
  if (/^fonts\.(googleapis|gstatic)\.com$/.test(url.hostname)) return e.respondWith(saved(req, APP));
  if (COVER_SITES.includes(url.hostname) || url.hostname.endsWith('.mzstatic.com')) return e.respondWith(saved(req, COVERS));
});
