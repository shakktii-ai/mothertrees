const CACHE_NAME = 'mts-pwa-v2';
const STATIC_ASSETS = [
  '/offline',
  '/trees/capture',
  '/trees',
  '/seeds/collect',
  '/saplings',
  '/sync',
  '/manifest.webmanifest',
  '/icon-192.png',
  '/icon-512.png',
  '/icon-maskable-512.png',
  '/apple-touch-icon.png',
  '/icon.svg',
];

const CACHEABLE_READ_API_PREFIXES = [
  '/api/species',
  '/api/boundaries',
  '/api/trees',
  '/api/reminders',
  '/api/nurseries',
  '/api/seeds/lots',
  '/api/saplings',
  '/api/dashboard',
  '/api/thresholds',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) =>
      Promise.allSettled(STATIC_ASSETS.map((url) => cache.add(url)))
    )
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
      )
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);

  // Never cache auth or export endpoints
  if (url.pathname.startsWith('/api/auth/') || url.pathname.startsWith('/api/reports/')) {
    return;
  }

  // Network-first with cache fallback for read-only reference/list APIs
  if (url.origin === self.location.origin && url.pathname.startsWith('/api/')) {
    const canCacheApi = CACHEABLE_READ_API_PREFIXES.some((p) => url.pathname.startsWith(p));
    if (!canCacheApi) return;

    event.respondWith(
      fetch(request)
        .then((res) => {
          if (res.ok) {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
          }
          return res;
        })
        .catch(() => caches.match(request))
    );
    return;
  }

  // Stale-while-revalidate for Next.js static bundles, icons, and OSM map tiles
  if (
    url.pathname.startsWith('/_next/static/') ||
    url.pathname.startsWith('/icon') ||
    url.pathname === '/apple-touch-icon.png' ||
    url.hostname.includes('tile.openstreetmap.org')
  ) {
    event.respondWith(
      caches.match(request).then((cached) => {
        const networkFetch = fetch(request)
          .then((res) => {
            if (res.ok) {
              const copy = res.clone();
              caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
            }
            return res;
          })
          .catch(() => cached);
        return cached || networkFetch;
      })
    );
    return;
  }

  // Network-first for page navigations with offline fallback
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then((res) => {
          if (res.ok) {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
          }
          return res;
        })
        .catch(async () => {
          const cachedPage = await caches.match(request);
          return cachedPage || caches.match('/offline');
        })
    );
  }
});
