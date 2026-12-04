const CACHE_NAME = 'mts-pwa-v4';
const PRECACHE_ROUTES = [
  '/',
  '/offline',
  '/login',
  '/trees',
  '/trees/capture',
  '/map',
  '/reminders',
  '/seeds',
  '/seeds/collect',
  '/saplings',
  '/sync',
  '/profile',
  '/admin/species',
];

const STATIC_ASSETS = [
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

function extractNextStaticAssets(html) {
  const found = new Set();
  const regex = /(?:src|href)=["']([^"']*\/_next\/static\/[^"']+)["']/g;
  let match;
  while ((match = regex.exec(html)) !== null) {
    found.add(match[1].replace(/&amp;/g, '&'));
  }
  return Array.from(found);
}

async function precacheRoutesAndChunks() {
  const cache = await caches.open(CACHE_NAME);
  await Promise.allSettled(STATIC_ASSETS.map((u) => cache.add(u)));

  const assetUrls = new Set();
  await Promise.allSettled(
    PRECACHE_ROUTES.map(async (route) => {
      try {
        const res = await fetch(route, { credentials: 'same-origin' });
        if (res.ok) {
          const html = await res.clone().text();
          await cache.put(route, res);
          for (const assetUrl of extractNextStaticAssets(html)) {
            assetUrls.add(assetUrl);
          }
        }
      } catch {
        // skip route on transient error
      }
    })
  );

  await Promise.allSettled(
    Array.from(assetUrls).map(async (assetUrl) => {
      try {
        const existing = await cache.match(assetUrl);
        if (!existing) {
          await cache.add(assetUrl);
        }
      } catch {
        // skip
      }
    })
  );
}

self.addEventListener('install', (event) => {
  event.waitUntil(precacheRoutesAndChunks());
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

  // Cache-first for Next.js static JS/CSS chunks, icons, and OSM map tiles
  if (
    url.pathname.startsWith('/_next/static/') ||
    url.pathname.startsWith('/icon') ||
    url.pathname === '/apple-touch-icon.png' ||
    url.hostname.includes('tile.openstreetmap.org')
  ) {
    event.respondWith(
      caches.match(request).then(async (cached) => {
        if (cached) return cached;
        const looseCached = await caches.match(request, { ignoreSearch: true });
        if (looseCached) return looseCached;

        try {
          const res = await fetch(request);
          if (res.ok) {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
          }
          return res;
        } catch {
          return new Response('', { status: 504 });
        }
      })
    );
    return;
  }

  // Handle Next.js RSC client navigation requests (?_rsc=...)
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
          const cachedRsc =
            (await caches.match(request)) ||
            (await caches.match(request, { ignoreSearch: true }));
          return cachedRsc || new Response('', { status: 503 });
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
