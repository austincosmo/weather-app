// Service Worker for Weather App PWA
//
// Cache layout:
//   STATIC_CACHE_NAME  - versioned (per build), app shell + hashed assets.
//   PHOTO_CACHE_NAME   - stable (NOT per-build) cache for /cities/*.jpg photos,
//                        so deploys don't re-download the ~3.8 MB photo set.
//   RUNTIME_CACHE_NAME - same-origin runtime cache, capped at RUNTIME_MAX_ENTRIES
//                        entries and pruning the oldest on insert.
//
// /city-photo responses are intentionally never cached (the edge cache handles
// them). Cross-origin requests (weather/geocoding APIs) are network-only.
//
// __BUILD_ID__ is replaced by a unique build id on every production build
// (see vite.config.ts) so the static cache name changes byte-wise on deploy.

const BUILD_ID = '__BUILD_ID__';
export const STATIC_CACHE_NAME = `weather-app-static-${BUILD_ID}`;
const PHOTO_CACHE_NAME = 'weather-app-photos';
export const RUNTIME_CACHE_NAME = 'weather-app-runtime';
const RUNTIME_MAX_ENTRIES = 60;

// Assets to precache on install (app shell). Populated by the build plugin with
// /index.html plus the hashed entry JS/CSS so the app works offline after a
// fresh install.
const STATIC_ASSETS = __STATIC_ASSETS__;

// Prune the oldest entries so a runtime cache never exceeds maxEntries.
async function pruneCache(cacheName, maxEntries) {
  const cache = await caches.open(cacheName);
  const keys = await cache.keys();
  if (keys.length > maxEntries) {
    await Promise.all(
      keys.slice(0, keys.length - maxEntries).map((key) => cache.delete(key))
    );
  }
}

async function cachePut(cacheName, request, response) {
  const cache = await caches.open(cacheName);
  await cache.put(request, response.clone());
  if (cacheName === RUNTIME_CACHE_NAME) await pruneCache(cacheName, RUNTIME_MAX_ENTRIES);
}

// Install event - precache the app shell and take control immediately.
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(STATIC_CACHE_NAME).then((cache) => cache.addAll(STATIC_ASSETS)).then(() => self.skipWaiting())
  );
});

// Whether a cache name belongs to this app (all our caches are prefixed with
// 'weather-app-'). Activate only deletes weather-app-owned caches that are no
// longer current, so caches belonging to other apps on the same origin are
// never touched.
export function isWeatherAppCache(name) {
  return name.startsWith('weather-app-');
}

// Activate event - remove obsolete caches and take control of clients.
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((cacheNames) => {
      return Promise.all(
        cacheNames
          .filter(
            (name) =>
              isWeatherAppCache(name) &&
              name !== STATIC_CACHE_NAME && name !== PHOTO_CACHE_NAME && name !== RUNTIME_CACHE_NAME
          )
          .map((name) => caches.delete(name))
      );
    }).then(() => self.clients.claim())
  );
});

// Let the page ask the waiting worker to activate now (e.g. from a "Reload"
// button on the update banner) without losing in-progress input.
self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') self.skipWaiting();
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);
  const { origin, pathname } = url;

  // Skip non-GET and cross-origin requests.
  if (request.method !== 'GET' || origin !== location.origin) return;

  // City photos: stable cache-first, never versioned by build id.
  if (pathname.startsWith('/cities/') && pathname.endsWith('.jpg')) {
    event.respondWith(photoCacheFirst(request));
    return;
  }

  // City-photo proxy responses are never cached by the SW (edge cache handles it).
  if (pathname === '/city-photo') return;

  // Navigation / HTML: network-first, cached in the capped runtime cache so
  // returning visitors (and offline) get the app shell.
  if (request.mode === 'navigate' || (request.headers.get('accept') || '').includes('text/html')) {
    event.respondWith(networkFirst(request, RUNTIME_CACHE_NAME));
    return;
  }

  // Hashed static assets (JS, CSS, icons, manifest): cache-first in the
  // versioned static cache.
  if (isStaticAsset(request)) {
    event.respondWith(cacheFirst(request, STATIC_CACHE_NAME));
    return;
  }

  // Same-origin runtime: network-first, capped.
  event.respondWith(networkFirst(request, RUNTIME_CACHE_NAME));
});

// Cache-first for immutable versioned assets.
async function cacheFirst(request, cacheName) {
  const cache = await caches.open(cacheName);
  const cached = await cache.match(request);
  if (cached) {
    fetch(request).then((response) => {
      if (response.ok) cache.put(request, response);
    }).catch(() => {});
    return cached;
  }
  try {
    const response = await fetch(request);
    if (response.ok) await cachePut(cacheName, request, response);
    return response;
  } catch {
    return new Response('Offline', { status: 503, statusText: 'Service Unavailable', headers: { 'Content-Type': 'text/plain' } });
  }
}

// Network-first with runtime cache cap. Used for HTML and same-origin runtime.
export async function networkFirst(request, cacheName) {
  const cache = await caches.open(cacheName);
  try {
    const response = await fetch(request);
    if (response.ok) await cachePut(cacheName, request, response);
    return response;
  } catch {
    const cached = await cache.match(request);
    if (cached) return cached;
    if (request.mode === 'navigate') {
      // Fresh-install offline: /index.html was precached into STATIC_CACHE_NAME
      // at install time, but may not be in the runtime cache yet. Fall back to
      // the static cache so offline navigation returns the app shell (not 503).
      const staticCache = await caches.open(STATIC_CACHE_NAME);
      const index = await staticCache.match('/index.html');
      if (index) return index;
    }
    return new Response('Offline', { status: 503, statusText: 'Service Unavailable', headers: { 'Content-Type': 'text/plain' } });
  }
}

// Cache-first for the stable photo cache.
async function photoCacheFirst(request) {
  const cache = await caches.open(PHOTO_CACHE_NAME);
  const cached = await cache.match(request);
  if (cached) return cached;
  try {
    const response = await fetch(request);
    if (response.ok) await cache.put(request, response.clone());
    return response;
  } catch {
    return new Response('Offline', { status: 503, statusText: 'Service Unavailable', headers: { 'Content-Type': 'text/plain' } });
  }
}

// Check if request is for a static asset.
function isStaticAsset(request) {
  const pathname = new URL(request.url).pathname;
  const hasHash = /\.[a-f0-9]{8,}\./.test(pathname);
  const staticExtensions = /\.(js|css|png|jpg|jpeg|gif|webp|svg|ico|woff|woff2|ttf|eot|json|xml|txt)$/i;
  const isManifestOrIcon = pathname === '/manifest.webmanifest' || pathname.startsWith('/icon-');
  return hasHash || staticExtensions.test(pathname) || isManifestOrIcon;
}
