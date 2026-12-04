const CACHE_NAME = 'mts-pwa-v3';
const STATIC_ASSETS = [
  '/',
  '/offline',
  '/login',
  '/trees',
  '/trees/capture',
  '/map',
  '/reminders',
  '/seeds',
  '/seeds/collect',
  '/seeds/issue',
  '/nurseries',
  '/saplings',
  '/reports',
  '/sync',
  '/profile',
  '/admin/species',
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
  '/api/seeds/issues',
  '/api/saplings',
  '/api/dashboard',
  '/api/thresholds',
  '/api/users/approvals',
  '/api/admin/users',
];

function offlineJsonResponse() {
  return new Response(
    JSON.stringify({ offline: true, error: 'You are offline. Showing cached data if available.' }),
    {
      status: 503,
      headers: { 'Content-Type': 'application/json' },
    }
  );
}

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

  // Network-first with cache fallback (and safe 503 JSON fallback) for read APIs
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
        .catch(async () => {
          const cached = await caches.match(request);
          return cached || offlineJsonResponse();
        })
    );
    return;
  }

  // Cache-first / stale-while-revalidate for Next.js static chunks, icons, and OSM map tiles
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
          .catch(() => cached || new Response('', { status: 504 }));
        return cached || networkFetch;
      })
    );
    return;
  }

  // Handle Next.js RSC client navigation requests (?_rsc=...) so <Link> navigation works offline
  const isRsc = request.headers.get('RSC') === '1' || url.searchParams.has('_rsc');
  if (url.origin === self.location.origin && isRsc) {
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
          const cachedRsc = await caches.match(request);
          if (cachedRsc) return cachedRsc;
          return new Response('', { status: 503 });
        })
    );
    return;
  }

  // Network-first for full HTML page navigations with cached page -> /offline fallback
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
          const cachedPage =
            (await caches.match(request)) || (await caches.match(url.pathname));
          return cachedPage || caches.match('/offline');
        })
    );
  }
});
