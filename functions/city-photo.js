// Cloudflare Pages Function: city photo proxy (mirror of the Phoenix
// city-photo service). GET /city-photo?name=<city> -> image bytes or 404.
// Wikimedia is blocked in mainland China, so CN visitors get bytes served
// by us; everyone else is redirected straight to Wikimedia.
const UA = { 'User-Agent': 'weather.digitalenergy.work city-photo proxy (contact: kzheng@muse.ai)' };
const MAX_BYTES = 5_000_000;
const UPSTREAM_TIMEOUT_MS = 5000;
// Raster MIME allowlist only; image/svg+xml and everything else is rejected.
const RASTER_MIMES = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/gif']);

// Upstream fetch with a hard timeout so a stalled Wikimedia/Wikipedia call
// cannot hang the function indefinitely.
async function fetchWithTimeout(url, opts = {}) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), UPSTREAM_TIMEOUT_MS);
  try {
    return await fetch(url, { ...opts, signal: controller.signal });
  } finally {
    clearTimeout(timeout);
  }
}

async function fetchJson(url) {
  const r = await fetchWithTimeout(url, { headers: UA });
  if (!r.ok) throw new Error(`upstream ${r.status}`);
  return r.json();
}

async function lookupTitle(titles) {
  const q = new URLSearchParams({
    action: 'query', titles, prop: 'pageimages', format: 'json', pithumbsize: '800',
  });
  const data = await fetchJson(`https://en.wikipedia.org/w/api.php?${q}`);
  for (const page of Object.values(data?.query?.pages ?? {})) {
    if (page?.thumbnail?.source) return page.thumbnail.source;
  }
  return null;
}

async function lookupSearch(name) {
  const q = new URLSearchParams({
    action: 'query', generator: 'search', gsrsearch: name.replace(/,/g, ' '),
    gsrlimit: '3', prop: 'pageimages', format: 'json', pithumbsize: '800',
  });
  const data = await fetchJson(`https://en.wikipedia.org/w/api.php?${q}`);
  const pages = Object.values(data?.query?.pages ?? {}).sort(
    (a, b) => (a.index ?? 99) - (b.index ?? 99),
  );
  const city = name.split(',')[0].trim().toLowerCase();
  for (const page of pages) {
    if (page?.thumbnail?.source && (page.title ?? '').toLowerCase().startsWith(city)) {
      return page.thumbnail.source;
    }
  }
  for (const page of pages) {
    if (page?.thumbnail?.source) return page.thumbnail.source;
  }
  return null;
}

async function resolve(name) {
  let url = await lookupTitle(name);
  if (!url) {
    const before = name.split(',')[0].trim();
    if (before && before !== name) url = await lookupTitle(before);
  }
  if (!url) url = await lookupSearch(name);
  return url;
}

export async function onRequestGet(context) {
  const { request } = context;
  const name = (new URL(request.url).searchParams.get('name') ?? '').trim();
  if (!name || name.length > 120) return new Response('bad name', { status: 400 });

  const country = request.cf?.country ?? '';
  const cache = caches.default;
  const cacheKey = new Request(
    `https://city-photo.internal/${encodeURIComponent(name.toLowerCase())}`,
  );

  let sourceUrl = null;
  const cached = await cache.match(cacheKey);
  if (cached) {
    // Negative-cached 404: short TTL, return as-is for all visitors.
    if (cached.headers.get('x-negative') === '1') return cached;
    const cu = cached.headers.get('x-source-url');
    if (cu && cu.startsWith('https://upload.wikimedia.org/')) sourceUrl = cu;
    // CN serves bytes from cache; non-CN redirects to the source URL.
    if (sourceUrl) {
      if (!country || country === 'CN') {
        if (cached.status === 200) return cached;
        // CN reached a non-CN stub: fall through to fetch bytes from sourceUrl.
      } else {
        return Response.redirect(sourceUrl, 302);
      }
    }
    // Cached source URL invalid or CN needs bytes: re-resolve / fetch below.
  }

  if (!sourceUrl) {
    try {
      sourceUrl = await resolve(name);
    } catch {
      sourceUrl = null;
    }
    if (!sourceUrl) {
      // Negative-cache 404 with a short TTL.
      const negative = new Response('no photo', {
        status: 404,
        headers: { 'Cache-Control': 'public, max-age=60', 'x-negative': '1' },
      });
      context.waitUntil(cache.put(cacheKey, negative.clone()));
      return negative;
    }
  }

  // Non-CN visitors: resolve once, cache the source URL, then 302 to Wikimedia.
  if (country && country !== 'CN') {
    const stub = new Response(null, {
      status: 302,
      headers: {
        Location: sourceUrl,
        'x-source-url': sourceUrl,
        'Cache-Control': 'public, max-age=3600',
      },
    });
    context.waitUntil(cache.put(cacheKey, stub.clone()));
    return Response.redirect(sourceUrl, 302);
  }

  // CN visitors: serve image bytes, validating MIME allowlist and size.
  try {
    const img = await fetchWithTimeout(sourceUrl, { headers: UA });
    if (!img.ok) return new Response('upstream error', { status: 502 });

    // Content-length early reject before buffering.
    const contentLength = img.headers.get('content-length');
    if (contentLength !== null && Number(contentLength) > MAX_BYTES) {
      return new Response('image too large', { status: 502 });
    }

    const ctype = img.headers.get('content-type') ?? '';
    if (!RASTER_MIMES.has(ctype)) return new Response('bad image', { status: 502 });

    const body = await img.arrayBuffer();
    if (body.byteLength > MAX_BYTES) return new Response('image too large', { status: 502 });

    const response = new Response(body, {
      headers: {
        'Content-Type': ctype,
        'X-Content-Type-Options': 'nosniff',
        'Cache-Control': 'public, max-age=2592000, immutable',
        'Access-Control-Allow-Origin': '*',
        'x-source-url': sourceUrl,
      },
    });
    context.waitUntil(cache.put(cacheKey, response.clone()));
    return response;
  } catch {
    return new Response('upstream error', { status: 502 });
  }
}
