// Service Worker for Weather App PWA
// Network-first for HTML/navigation, cache-first for hashed assets
// __BUILD_ID__ is replaced by a unique build id on every production build
// (see vite.config.ts) so cache names change byte-wise on every deploy.

const CACHE_NAME = 'weather-app-__BUILD_ID__';
const STATIC_CACHE_NAME = 'weather-app-static-__BUILD_ID__';

// Assets to cache on install.
// NOTE: '/' and '/index.html' are intentionally NOT precached here.
// HTML stays network-first and is cached at runtime after a first online
// visit, so returning visitors never get pinned to a stale HTML version.
const STATIC_ASSETS = [
  '/manifest.webmanifest',
  '/icon-192.svg',
  '/icon-512.svg',
];

// Install event - cache static assets
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(STATIC_CACHE_NAME).then((cache) => {
      return cache.addAll(STATIC_ASSETS);
    }).then(() => self.skipWaiting())
  );
});

// Activate event - clean up old caches and take control of clients
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((cacheNames) => {
      return Promise.all(
        cacheNames
          .filter((name) => name !== CACHE_NAME && name !== STATIC_CACHE_NAME)
          .map((name) => caches.delete(name))
      );
    }).then(() => self.clients.claim())
  );
});

// Fetch event - implement caching strategies
self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);

  // Skip non-GET requests
  if (request.method !== 'GET') {
    return;
  }

  // Skip cross-origin requests
  if (url.origin !== location.origin) {
    return;
  }

  // Network-first for HTML/navigation requests
  if (request.mode === 'navigate' ||
      (request.headers.get('accept') && request.headers.get('accept').includes('text/html'))) {
    event.respondWith(networkFirst(request));
    return;
  }

  // Cache-first for static assets (JS, CSS, images, fonts, manifest, icons)
  if (isStaticAsset(request)) {
    event.respondWith(cacheFirst(request));
    return;
  }

  // Network-first for API requests (weather data, search)
  if (isApiRequest(request)) {
    event.respondWith(networkFirst(request));
    return;
  }

  // Default: network-first
  event.respondWith(networkFirst(request));
});

// Network-first strategy
async function networkFirst(request) {
  const cache = await caches.open(CACHE_NAME);

  try {
    const response = await fetch(request);

    // Cache successful responses
    if (response.ok) {
      cache.put(request, response.clone());
    }

    return response;
  } catch (error) {
    // Fallback to cache
    const cachedResponse = await cache.match(request);

    if (cachedResponse) {
      return cachedResponse;
    }

    // For navigation requests, return cached index.html (cached after a first
    // online visit). Check both '/index.html' and '/' as appropriate.
    if (request.mode === 'navigate') {
      const indexResponse =
        (await cache.match('/index.html')) || (await cache.match('/'));
      if (indexResponse) {
        return indexResponse;
      }
    }

    // Return a basic offline response
    return new Response('Offline', {
      status: 503,
      statusText: 'Service Unavailable',
      headers: { 'Content-Type': 'text/plain' },
    });
  }
}

// Cache-first strategy
async function cacheFirst(request) {
  const cache = await caches.open(STATIC_CACHE_NAME);

  const cachedResponse = await cache.match(request);

  if (cachedResponse) {
    // Return cached response immediately
    // Optionally update cache in background
    fetch(request).then((response) => {
      if (response.ok) {
        cache.put(request, response);
      }
    }).catch(() => {
      // Ignore network errors for background update
    });

    return cachedResponse;
  }

  // Not in cache, fetch from network
  try {
    const response = await fetch(request);

    if (response.ok) {
      cache.put(request, response.clone());
    }

    return response;
  } catch (error) {
    return new Response('Offline', {
      status: 503,
      statusText: 'Service Unavailable',
      headers: { 'Content-Type': 'text/plain' },
    });
  }
}

// Check if request is for a static asset
function isStaticAsset(request) {
  const url = new URL(request.url);
  const pathname = url.pathname;

  // Check for hashed assets (Vite adds hashes to filenames)
  const hasHash = /\.[a-f0-9]{8,}\./.test(pathname);

  // Check for common static asset extensions
  const staticExtensions = /\.(js|css|png|jpg|jpeg|gif|webp|svg|ico|woff|woff2|ttf|eot|json|xml|txt)$/i;

  // Check for manifest and icons
  const isManifestOrIcon = pathname === '/manifest.webmanifest' ||
                           pathname.startsWith('/icon-');

  return hasHash || staticExtensions.test(pathname) || isManifestOrIcon;
}

// Check if request is for an API
function isApiRequest(request) {
  const url = new URL(request.url);

  // Open-Meteo API endpoints
  return url.hostname.includes('open-meteo.com') ||
         url.hostname.includes('nominatim.openstreetmap.org');
}
