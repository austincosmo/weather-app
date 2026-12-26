import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

// functions/city-photo.js is an untyped Cloudflare Pages Function.
// @ts-expect-error - its imports are implicitly any.
import { onRequestGet, normalizeName } from '../../functions/city-photo.js';

const ALLOWED_HOSTS = [
  'weather.digitalenergy.work',
  'weather.kstudio.eu.org',
  'weather.wwxx.uk',
  'weather-app-45m.pages.dev',
  'weather-app-ku52fn.amplify.app',
  'localhost',
  '127.0.0.1',
];

const SOURCE_URL =
  'https://upload.wikimedia.org/wikipedia/commons/thumb/Paris.jpg/800px-Paris.jpg';

type FakeRequest = {
  url: string;
  headers: { get: (key: string) => string | null };
  cf?: { country: string };
};

let fetchMock: ReturnType<typeof vi.fn>;
let store: Map<string, Response>;

const jsonResponse = (pages: Record<string, unknown>) =>
  new Response(JSON.stringify({ query: { pages } }), {
    status: 200,
    headers: { 'content-type': 'application/json' },
  });

const imageResponse = () =>
  new Response(new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]), {
    headers: { 'content-type': 'image/png', 'content-length': '8' },
  });

const context = { waitUntil: vi.fn() };

const parisName = 'https://city-photo.internal/?name=Paris';

const request = (url: string, referer: string | null, country?: string): FakeRequest => {
  const headers: Record<string, string> = {};
  if (referer) headers.referer = referer;
  const req: FakeRequest = {
    url,
    headers: { get: (key: string) => headers[key.toLowerCase()] ?? null },
  };
  if (country) req.cf = { country };
  return req;
};

beforeEach(() => {
  fetchMock = vi.fn();
  vi.stubGlobal('fetch', fetchMock);

  store = new Map();
  const cache = {
    match: async (req: Request | string) =>
      store.get(typeof req === 'string' ? req : req.url),
    put: async (_req: Request | string, res: Response) => {
      store.set(typeof _req === 'string' ? _req : _req.url, res);
    },
  };
  Object.defineProperty(globalThis, 'caches', {
    value: { default: cache },
    configurable: true,
    writable: true,
  });
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('Referer allowlist (Batch 4.3b item 1)', () => {
  it.each(ALLOWED_HOSTS)('allows %s and proceeds to upstream', async (host) => {
    const scheme = host === 'localhost' || host === '127.0.0.1' ? 'http' : 'https';
    // resolve() does an en.wikipedia title lookup followed by a search lookup.
    fetchMock.mockImplementation(async () => jsonResponse({}));
    const res = await onRequestGet({
      request: request(`https://city-photo.internal/?name=Paris`, `${scheme}://${host}/`),
      ...context,
    });
    expect(res.status).toBe(404); // mock upstream has no photo -> negative cache
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(store.size).toBe(1);
    fetchMock.mockClear();
  });

  it('missing Referer => 403, upstream and cache untouched', async () => {
    const res = await onRequestGet({
      request: request('https://city-photo.internal/?name=Paris', null),
      ...context,
    });
    expect(res.status).toBe(403);
    expect(fetchMock).not.toHaveBeenCalled();
    expect(store.size).toBe(0);
  });

  it('foreign Referer => 403, upstream never called', async () => {
    fetchMock.mockImplementation(async () => jsonResponse({}));
    const res = await onRequestGet({
      request: request('https://city-photo.internal/?name=Paris', 'https://evil.example.com/'),
      ...context,
    });
    expect(res.status).toBe(403);
    expect(fetchMock).not.toHaveBeenCalled();
    expect(store.size).toBe(0);
  });

  it('malformed Referer => 403', async () => {
    const res = await onRequestGet({
      request: request('https://city-photo.internal/?name=Paris', 'not a url'),
      ...context,
    });
    expect(res.status).toBe(403);
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

describe('Strict name validation (Batch 4.3b item 2)', () => {
  it.each([
    '金溪县, 江西省, 中国',
    'San Jose, California, United States',
    'Stratford-upon-Avon',
    "L'Hospitalet de Llobregat",
    "L’Hospitalet de Llobregat", // Unicode apostrophe ’ is accepted
  ])('allows %s', async (name) => {
    fetchMock.mockImplementation(async () => jsonResponse({}));
    const res = await onRequestGet({
      request: request(
        `https://city-photo.internal/?name=${encodeURIComponent(name)}`,
        'https://weather.digitalenergy.work/',
      ),
      ...context,
    });
    expect(res.status).toBe(404); // validation passed, upstream consulted
    expect(fetchMock).toHaveBeenCalled(); // title + search (+ zh for CJK)
    fetchMock.mockClear();
  });

  it.each([
    'https://en.wikipedia.org/wiki/Paris',
    'Paris 123',
    'a'.repeat(101),
    'a,b,c,d,e,f',
    'Paris\u0001',
    'Paris,,France',      // empty segment
    '.,-',                // pure punctuation, no letter
    "''",                 // pure punctuation, no letter
  ])('rejects %j => 400, upstream never called', async (name) => {
    const res = await onRequestGet({
      request: request(
        `https://city-photo.internal/?name=${encodeURIComponent(name)}`,
        'https://weather.digitalenergy.work/',
      ),
      ...context,
    });
    expect(res.status).toBe(400);
    expect(fetchMock).not.toHaveBeenCalled();
    expect(store.size).toBe(0);
  });
});

describe('Normalization for cache key (Batch 4.3b item 3)', () => {
  it('NFC-normalizes, trims, collapses whitespace, unspaces commas, lowercases', () => {
    expect(normalizeName('Beijing ,  China')).toBe('beijing,china');
    expect(normalizeName('beijing,china')).toBe('beijing,china');
    expect(normalizeName('  Paris  ')).toBe('paris');
  });

  it('"Beijing ,  China" and "beijing,china" share one cache entry', async () => {
    fetchMock.mockImplementation(async () => jsonResponse({}));
    await onRequestGet({
      request: request(
        'https://city-photo.internal/?name=Beijing%20%2C%20%20China',
        'https://weather.digitalenergy.work/',
      ),
      ...context,
    });
    // First call: titled + search (no bare-city fallback when a region is
    // given). The second is a cache hit, so no additional upstream call.
    expect(fetchMock).toHaveBeenCalledTimes(2);
    await onRequestGet({
      request: request(
        'https://city-photo.internal/?name=beijing%2Cchina',
        'https://weather.digitalenergy.work/',
      ),
      ...context,
    });
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
});

describe('Cache TTLs (Batch 4.3b item 4)', () => {
  it('negative response carries max-age=21600 (6 hours)', async () => {
    fetchMock.mockImplementation(async () => jsonResponse({}));
    const res = await onRequestGet({
      request: request(
        'https://city-photo.internal/?name=Nowheresville',
        'https://weather.digitalenergy.work/',
      ),
      ...context,
    });
    expect(res.status).toBe(404);
    expect(res.headers.get('cache-control')).toBe('public, max-age=21600');
    expect(res.headers.get('x-negative')).toBe('1');
  });

  it('redirect stub (non-CN) carries max-age=604800 (7 days)', async () => {
    fetchMock.mockImplementation(async () =>
      jsonResponse({ '1': { thumbnail: { source: SOURCE_URL } } }),
    );
    const res = await onRequestGet({
      request: request(
        'https://city-photo.internal/?name=Paris',
        'https://weather.digitalenergy.work/',
        'US',
      ),
      ...context,
    });
    expect(res.status).toBe(302);
    expect(res.headers.get('location')).toBe(SOURCE_URL);
    expect(res.headers.get('cache-control')).toBe('public, max-age=604800');
  });
});

describe('CN bytes response (Batch 4.3b item 5)', () => {
  it('has no Access-Control-Allow-Origin header', async () => {
    fetchMock
      .mockResolvedValueOnce(
        jsonResponse({ '1': { thumbnail: { source: SOURCE_URL } } }),
      )
      .mockResolvedValueOnce(imageResponse());
    const res = await onRequestGet({
      request: request(
        'https://city-photo.internal/?name=Paris',
        'https://weather.digitalenergy.work/',
        'CN',
      ),
      ...context,
    });
    expect(res.status).toBe(200);
    expect(res.headers.get('access-control-allow-origin')).toBeNull();
    expect(res.headers.get('cache-control')).toBe(
      'public, max-age=2592000, immutable',
    );
  });
});

describe('Upstream lookup cap (Batch 4.3b item 6)', () => {
  it('makes at most 4 Wikipedia lookups per uncached name', async () => {
    // CJK name with region: en title, en search, zh title, zh search;
    // no bare-city fallback when a region is given, so exactly 4 lookups.
    fetchMock.mockImplementation(async () => jsonResponse({}));
    await onRequestGet({
      request: request(
        'https://city-photo.internal/?name=金溪县, 江西省, 中国',
        'https://weather.digitalenergy.work/',
      ),
      ...context,
    });
    expect(fetchMock).toHaveBeenCalledTimes(4);
  });
});

describe('Error classification (Batch 4.4 item 3)', () => {
  it('upstream 5xx while resolving => 502, max-age=60, NOT a 6h negative cache', async () => {
    fetchMock.mockImplementation(async () =>
      new Response(JSON.stringify({ query: { pages: {} } }), { status: 500 }),
    );
    const res = await onRequestGet({
      request: request(parisName, 'https://weather.digitalenergy.work/', 'US'),
      ...context,
    });
    expect(res.status).toBe(502);
    expect(res.headers.get('cache-control')).toBe('public, max-age=60');
    // Not negative-cached: store stays empty.
    expect(store.size).toBe(0);
  });

  it('upstream timeout while resolving => 502, max-age=60', async () => {
    // Simulate a stalled upstream that aborts on timeout.
    fetchMock.mockImplementation(async () => {
      throw new Error('AbortError: The operation aborted.');
    });
    const res = await onRequestGet({
      request: request(parisName, 'https://weather.digitalenergy.work/', 'US'),
      ...context,
    });
    expect(res.status).toBe(502);
    expect(res.headers.get('cache-control')).toBe('public, max-age=60');
    expect(store.size).toBe(0);
  });

  it('network error while resolving => 502, max-age=60', async () => {
    fetchMock.mockRejectedValue(new Error('network down'));
    const res = await onRequestGet({
      request: request(parisName, 'https://weather.digitalenergy.work/', 'US'),
      ...context,
    });
    expect(res.status).toBe(502);
    expect(res.headers.get('cache-control')).toBe('public, max-age=60');
    expect(store.size).toBe(0);
  });

  it('confirmed no-photo still => 404 cached 6h (not 502)', async () => {
    fetchMock.mockImplementation(async () => jsonResponse({}));
    const res = await onRequestGet({
      request: request(
        'https://city-photo.internal/?name=Nowheresville',
        'https://weather.digitalenergy.work/',
        'US',
      ),
      ...context,
    });
    expect(res.status).toBe(404);
    expect(res.headers.get('cache-control')).toBe('public, max-age=21600');
    expect(res.headers.get('x-negative')).toBe('1');
  });
});

describe('CN image byte serving (Batch 4.4 item 3 + 4)', () => {
  it('upstream 5xx while fetching image bytes => 502, max-age=60', async () => {
    fetchMock
      .mockResolvedValueOnce(jsonResponse({ '1': { thumbnail: { source: SOURCE_URL } } }))
      .mockResolvedValueOnce(new Response(null, { status: 500 }));
    const res = await onRequestGet({
      request: request(parisName, 'https://weather.digitalenergy.work/', 'CN'),
      ...context,
    });
    expect(res.status).toBe(502);
    expect(res.headers.get('cache-control')).toBe('public, max-age=60');
  });

  it('network error while fetching image bytes => 502, max-age=60', async () => {
    fetchMock
      .mockResolvedValueOnce(jsonResponse({ '1': { thumbnail: { source: SOURCE_URL } } }))
      .mockRejectedValue(new Error('network down'));
    const res = await onRequestGet({
      request: request(parisName, 'https://weather.digitalenergy.work/', 'CN'),
      ...context,
    });
    expect(res.status).toBe(502);
    expect(res.headers.get('cache-control')).toBe('public, max-age=60');
  });
});

describe('Cache-hit redirect (Batch 4.4 item 5 P2)', () => {
  it('cache-hit 302 returns the same Cache-Control as the first response', async () => {
    fetchMock.mockImplementation(async () =>
      jsonResponse({ '1': { thumbnail: { source: SOURCE_URL } } }),
    );
    const first = await onRequestGet({
      request: request(parisName, 'https://weather.digitalenergy.work/', 'US'),
      ...context,
    });
    expect(first.status).toBe(302);
    expect(first.headers.get('cache-control')).toBe('public, max-age=604800');

    // Cache hit: no additional upstream call, same Cache-Control as first.
    const second = await onRequestGet({
      request: request(parisName, 'https://weather.digitalenergy.work/', 'US'),
      ...context,
    });
    expect(second.status).toBe(302);
    expect(second.headers.get('cache-control')).toBe(first.headers.get('cache-control'));
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});
