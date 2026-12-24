// Cloudflare Pages Function: city photo proxy (mirror of the Phoenix
// city-photo service). GET /city-photo?name=<city> -> image bytes or 404.
// Wikimedia is blocked in mainland China, so CN visitors get bytes served
// by us; everyone else is redirected straight to Wikimedia.
const UA = { 'User-Agent': 'weather.digitalenergy.work city-photo proxy (contact: kzheng@muse.ai)' };
const MAX_BYTES = 5000000;
const UPSTREAM_TIMEOUT_MS = 5000;
// Raster MIME allowlist only; image/svg+xml and everything else is rejected.
const RASTER_MIMES = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/gif']);

// Only lead images served from Wikimedia uploads are acceptable: a freshly
// resolved URL is validated against this host before any redirect or CN
// byte-serving, so a Wikipedia page or foreign host can never leak through.
const UPLOAD_HOSTS = new Set(['upload.wikimedia.org', 'thumb.wikimedia.org']);

// Referer allowlist (Batch 4.3b item 1): the main gate against bot
// hammering. The five hosts are the sites that embed this proxy; localhost
// / 127.0.0.1 cover local dev. Missing or non-allowlisted Referer => 403
// before any cache or upstream work.
const ALLOWED_REFERER_HOSTS = new Set([
  'weather.digitalenergy.work',
  'weather.kstudio.eu.org',
  'weather.wwxx.uk',
  'weather-app-45m.pages.dev',
  'weather-app-ku52fn.amplify.app',
  'localhost',
  '127.0.0.1',
]);

// Lead-image filename keywords that indicate a map, flag, seal, or logo
// rather than a photograph of the city. Any candidate whose URL carries one
// of these is skipped so the next candidate is tried instead.
const NON_PHOTO_KEYWORDS = [
  'locator',
  'location map',
  'map of',
  'flag of',
  'coat of arms',
  'seal of',
  'emblem',
  'logo',
];

// Strict name validation (Batch 4.3b item 2): after normalization, names
// must be 2-100 chars, at most 5 comma-separated segments, and contain only
// Unicode letters/marks plus spaces, comma, hyphen, apostrophe, period and
// parentheses. Digits, control characters and URL-ish characters are rejected.
const MIN_NAME_LENGTH = 2;
const MAX_NAME_LENGTH = 100;
const MAX_NAME_SEGMENTS = 5;
const VALID_NAME_CHARS = /^[\p{L}\p{M}\s,'().-]+$/u;
const URL_LIKE = /:\/\//i;

const isWikimediaUpload = (url) => {
  try {
    return UPLOAD_HOSTS.has(new URL(url).hostname);
  } catch {
    return false;
  }
};

const isNonPhotoLeadImage = (url) => {
  const lower = (url ?? '').toLowerCase();
  if (NON_PHOTO_KEYWORDS.some((keyword) => lower.includes(keyword))) return true;
  // Reject SVG originals explicitly.
  return /\.svg(?:[?#]|$)/i.test(lower);
};

// NFC-normalize, trim, collapse internal whitespace, remove spaces around
// commas, lowercase. "Beijing ,  China" and "beijing,china" must share one
// cache entry.
const normalizeName = (name) =>
  name
    .normalize('NFC')
    .trim()
    .replace(/\s+/g, ' ')
    .replace(/\s*,\s*/g, ',')
    .toLowerCase();
const cacheKeyName = (name) => normalizeName(name);

const validateName = (name) => {
  if (name.length < MIN_NAME_LENGTH || name.length > MAX_NAME_LENGTH) return false;
  if (name.split(',').length > MAX_NAME_SEGMENTS) return false;
  if (!VALID_NAME_CHARS.test(name)) return false;
  if (URL_LIKE.test(name)) return false;
  return true;
};

const hasCJK = (name) => /[\u3040-\u30ff\u3400-\u4dbf\u4e00-\u9fff\uac00-\ud7af]/.test(name);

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

async function lookupTitle(titles, base = 'https://en.wikipedia.org/w/api.php') {
  const q = new URLSearchParams({
    action: 'query', titles, prop: 'pageimages', format: 'json', pithumbsize: '800',
  });
  const data = await fetchJson(`${base}?${q}`);
  for (const page of Object.values(data?.query?.pages ?? {})) {
    const source = page?.thumbnail?.source;
    if (source && isWikimediaUpload(source) && !isNonPhotoLeadImage(source)) return source;
  }
  return null;
}

async function lookupSearch(name, base = 'https://en.wikipedia.org/w/api.php') {
  const q = new URLSearchParams({
    action: 'query', generator: 'search', gsrsearch: name.replace(/,/g, ' '),
    gsrlimit: '3', prop: 'pageimages', format: 'json', pithumbsize: '800',
  });
  const data = await fetchJson(`${base}?${q}`);
  const pages = Object.values(data?.query?.pages ?? {}).sort(
    (a, b) => (a.index ?? 99) - (b.index ?? 99),
  );
  const city = name.split(',')[0].trim().toLowerCase();
  for (const page of pages) {
    const source = page?.thumbnail?.source;
    if (source && isWikimediaUpload(source) && !isNonPhotoLeadImage(source) && (page.title ?? '').toLowerCase().startsWith(city)) {
      return source;
    }
  }
  for (const page of pages) {
    const source = page?.thumbnail?.source;
    if (source && isWikimediaUpload(source) && !isNonPhotoLeadImage(source)) return source;
  }
  return null;
}

// Resolve a photo URL with a hard cap on upstream lookups (Batch 4.3b item
// 6): at most 4 Wikipedia/Wikimedia calls per uncached name, each with the
// existing 5s timeout, and early-exit on the first valid photo candidate.
async function resolve(name) {
  const normalized = normalizeName(name);
  const maxLookups = 4;
  let lookups = 0;
  const canLookup = () => lookups < maxLookups;

  const titled = async (titles, base) => {
    if (!canLookup()) return null;
    lookups += 1;
    return lookupTitle(titles, base);
  };
  const searched = async (name, base) => {
    if (!canLookup()) return null;
    lookups += 1;
    return lookupSearch(name, base);
  };

  let url = await titled(normalized);
  if (!url) {
    const before = normalized.split(',')[0].trim();
    if (before && before !== normalized) url = await titled(before);
  }
  if (!url) url = await searched(normalized);
  // CJK names also try Chinese Wikipedia, whose lead images fit CJK cities better.
  if (!url && hasCJK(normalized)) {
    url = await titled(normalized, 'https://zh.wikipedia.org/w/api.php');
    if (!url) url = await searched(normalized, 'https://zh.wikipedia.org/w/api.php');
  }
  // A freshly resolved URL must point at Wikimedia uploads before we redirect
  // to it (non-CN) or serve CN bytes from it.
  if (url && !isWikimediaUpload(url)) url = null;
  return url;
}

export {
  normalizeName,
  cacheKeyName,
  isWikimediaUpload,
  isNonPhotoLeadImage,
  lookupTitle,
  lookupSearch,
  resolve,
  validateName,
};

export async function onRequestGet(context) {
  const { request } = context;

  // 1. Referer gate: allow only the known embedding hosts (and localhost dev).
  // Anything else gets 403 before cache or upstream work.
  const referer = request.headers.get('Referer');
  let refererHost = null;
  if (referer) {
    try {
      refererHost = new URL(referer).hostname;
    } catch {
      refererHost = null;
    }
  }
  if (!refererHost || !ALLOWED_REFERER_HOSTS.has(refererHost)) {
    return new Response('forbidden', { status: 403 });
  }

  const name = normalizeName((new URL(request.url).searchParams.get('name') ?? '').trim());
  if (!name || !validateName(name)) return new Response('bad name', { status: 400 });

  const country = request.cf?.country ?? '';
  const cache = caches.default;
  const cacheKey = new Request(
    `https://city-photo.internal/${encodeURIComponent(cacheKeyName(name))}`,
  );

  let sourceUrl = null;
  const cached = await cache.match(cacheKey);
  if (cached) {
    // Negative-cached 404: long TTL now, return as-is for all visitors.
    if (cached.headers.get('x-negative') === '1') return cached;
    const cu = cached.headers.get('x-source-url');
    if (cu && isWikimediaUpload(cu)) sourceUrl = cu;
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
  if (cached && sourceUrl && country && country !== 'CN') {
    // Cached redirect stub: serve it as-is so the client gets its TTL.
    return cached;
  }

  if (!sourceUrl) {
    try {
      sourceUrl = await resolve(name);
    } catch {
      sourceUrl = null;
    }
    if (!sourceUrl) {
      // Negative-cache 404 with a long TTL so repeat hammering is free.
      const negative = new Response('no photo', {
        status: 404,
        headers: { 'Cache-Control': 'public, max-age=21600', 'x-negative': '1' },
      });
      context.waitUntil(cache.put(cacheKey, negative.clone()));
      return negative;
    }
  }

  // Non-CN visitors: resolve once, cache the source URL, then 302 to Wikimedia.
  // Return the stub itself so the client receives its Cache-Control TTL.
  if (country && country !== 'CN') {
    const stub = new Response(null, {
      status: 302,
      headers: {
        Location: sourceUrl,
        'x-source-url': sourceUrl,
        'Cache-Control': 'public, max-age=604800',
      },
    });
    context.waitUntil(cache.put(cacheKey, stub.clone()));
    return stub;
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
        'x-source-url': sourceUrl,
      },
    });
    context.waitUntil(cache.put(cacheKey, response.clone()));
    return response;
  } catch {
    return new Response('upstream error', { status: 502 });
  }
}
