// Service Worker for বাঁশগাড়ি মানবতার ফেরিওয়ালা
// Strategy: Stale-While-Revalidate (Instant load from cache, silent background update)

const CACHE_NAME = 'bmf-cache-v1';
const APP_SHELL = [
  './',
  './index.html',
  './tailwind.min.css?v=20261224_1',
  './styles.css?v=20261224_3',
  './app.js?v=20261224_3',
  './logo.png',
  './logo.jpg',
  './rejaul.jpeg',
  './arman.jpg',
  './fayez.jpg',
  './faruk.jpg',
  './data.json'
];

// Install: pre-cache core shell silently
self.addEventListener('install', (event) => {
  self.skipWaiting();
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      return Promise.allSettled(
        APP_SHELL.map((url) =>
          cache.add(new Request(url, { cache: 'reload' })).catch(() => {})
        )
      );
    })
  );
});

// Activate: remove old caches and take control immediately
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key))
      )
    ).then(() => self.clients.claim())
  );
});

// Fetch: Stale-While-Revalidate for same-origin files (never cache live API calls)
self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);

  // Never intercept cross-origin APIs (Google Apps Script, visitor counter, fonts/CDNs)
  if (url.origin !== self.location.origin) return;

  // For HTML navigations, serve cached shell instantly & refresh in background
  if (req.mode === 'navigate') {
    event.respondWith(
      caches.open(CACHE_NAME).then(async (cache) => {
        const cached = (await cache.match('./index.html')) || (await cache.match('./'));
        const networkPromise = fetch(req)
          .then((res) => {
            if (res && res.ok) {
              cache.put('./index.html', res.clone());
            }
            return res;
          })
          .catch(() => null);

        return cached || (await networkPromise) || new Response('Offline', { status: 503 });
      })
    );
    return;
  }

  // Same-origin static assets & data.json: serve cache immediately, update cache in background
  event.respondWith(
    caches.open(CACHE_NAME).then(async (cache) => {
      const cached = await cache.match(req, { ignoreSearch: false }) ||
        (url.pathname.endsWith('/data.json') ? await cache.match('./data.json') : null);

      const networkPromise = fetch(req)
        .then((res) => {
          if (res && res.ok) {
            cache.put(url.pathname.endsWith('/data.json') ? './data.json' : req, res.clone());
          }
          return res;
        })
        .catch(() => null);

      if (cached) {
        event.waitUntil(networkPromise);
        return cached;
      }

      return (await networkPromise) || new Response('', { status: 504 });
    })
  );
});
