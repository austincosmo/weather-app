// Cloudflare Pages Function: city photo proxy (mirror of the Phoenix
// city-photo service). GET /city-photo?name=<city> -> image bytes or 404.
// Wikimedia is blocked in mainland China, so CN visitors get bytes served
// by us; everyone else is redirected straight to Wikimedia.
const UA = { 'User-Agent': 'weather.digitalenergy.work city-photo proxy (contact: kzheng@muse.ai)' };

async function fetchJson(url) {
  const r = await fetch(url, { headers: UA });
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
    sourceUrl = cached.headers.get('x-source-url');
    if (!sourceUrl || !country || country === 'CN') return cached;
    return Response.redirect(sourceUrl, 302);
  }

  try {
    sourceUrl = await resolve(name);
    if (!sourceUrl) return new Response('no photo', { status: 404 });
    if (country && country !== 'CN') return Response.redirect(sourceUrl, 302);
    const img = await fetch(sourceUrl, { headers: UA });
    if (!img.ok) return new Response('upstream error', { status: 502 });
    const ctype = img.headers.get('content-type') ?? '';
    const body = await img.arrayBuffer();
    if (!ctype.startsWith('image/') || body.byteLength > 5_000_000) {
      return new Response('bad image', { status: 502 });
    }
    const response = new Response(body, {
      headers: {
        'Content-Type': ctype,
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
