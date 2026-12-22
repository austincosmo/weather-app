import { describe, it, expect, beforeEach, vi } from 'vitest';

// sw.template.js references the build-injected placeholder `__STATIC_ASSETS__`
// and registers listeners on `self` at module level, so both must exist before
// the module is (dynamically) imported.
Object.defineProperty(globalThis, '__STATIC_ASSETS__', {
  value: ['/index.html'],
  configurable: true,
  writable: true,
});
Object.defineProperty(globalThis, 'self', {
  value: globalThis,
  configurable: true,
  writable: true,
});

// sw.template.js is an untyped build-time template; import it loosely.
let sw: {
  STATIC_CACHE_NAME: string;
  RUNTIME_CACHE_NAME: string;
  networkFirst(request: Request, cacheName: string): Promise<Response>;
  isWeatherAppCache(name: string): boolean;
};

beforeEach(async () => {
  // @ts-expect-error - the .js build template has no declaration file
  sw = (await import('../../sw.template')) as typeof sw;
});

describe('isWeatherAppCache (item 4: SW deletes only weather-app-owned caches)', () => {
  it('recognizes weather-app-owned cache names', () => {
    expect(sw.isWeatherAppCache('weather-app-static-abc1234')).toBe(true);
    expect(sw.isWeatherAppCache('weather-app-runtime')).toBe(true);
    expect(sw.isWeatherAppCache('weather-app-photos')).toBe(true);
  });

  it('rejects caches owned by other apps on the same origin', () => {
    expect(sw.isWeatherAppCache('other-app-cache')).toBe(false);
    expect(sw.isWeatherAppCache('fonts-v1')).toBe(false);
    expect(sw.isWeatherAppCache('')).toBe(false);
    expect(sw.isWeatherAppCache('weatherapp-static-foo')).toBe(false); // missing the hyphenated prefix
  });
});

describe('networkFirst offline navigation fallback (item 3)', () => {
  const stores = new Map<string, Map<string, Response>>();
  let opened: string[] = [];

  const cacheFor = (name: string) => {
    if (!stores.has(name)) stores.set(name, new Map());
    const store = stores.get(name)!;
    return {
      match: (request: Request | string) => {
        const key = typeof request === 'string' ? request : request.url;
        return Promise.resolve(store.get(key));
      },
      put: async (request: Request | string, response: Response) => {
        const key = typeof request === 'string' ? request : request.url;
        store.set(key, response);
      },
      delete: async () => true,
      keys: async () => [...store.keys()],
    } as unknown as Cache;
  };

  beforeEach(() => {
    stores.clear();
    opened = [];

    Object.defineProperty(globalThis, 'caches', {
      value: {
        open: async (name: string) => {
          opened.push(name);
          return cacheFor(name);
        },
        keys: async () => [...stores.keys()],
      } as unknown as CacheStorage,
      configurable: true,
      writable: true,
    });

    vi.stubGlobal(
      'fetch',
      vi.fn().mockRejectedValue(new TypeError('offline'))
    );
  });

  const navigateRequest = (url = 'https://example.com/') =>
    ({ mode: 'navigate' as const, url } as unknown as Request);

  it('prefers the installed shell to runtime HTML referencing a retired bundle', async () => {
    await cacheFor(sw.RUNTIME_CACHE_NAME).put('https://example.com/', new Response('old.js'));
    await cacheFor(sw.STATIC_CACHE_NAME).put('/index.html', new Response('current.js'));
    const response = await sw.networkFirst(navigateRequest(), sw.RUNTIME_CACHE_NAME);
    expect(await response.text()).toBe('current.js');
  });

  it('falls back to runtime HTML when the installed shell is missing', async () => {
    const runtime = cacheFor('weather-app-runtime');
    await runtime.put('https://example.com/', new Response('cached html', { status: 200 }));

    const response = await sw.networkFirst(navigateRequest(), 'weather-app-runtime');

    expect(response).not.toBeNull();
    expect(await response.text()).toBe('cached html');
    expect(opened).toContain(sw.STATIC_CACHE_NAME);
  });

  it('offline navigation reads /index.html from STATIC_CACHE_NAME instead of returning 503', async () => {
    const staticCache = cacheFor(sw.STATIC_CACHE_NAME);
    await staticCache.put(
      '/index.html',
      new Response('<!doctype html><html>app shell</html>', {
        status: 200,
        headers: { 'content-type': 'text/html' },
      })
    );

    const response = await sw.networkFirst(navigateRequest(), 'weather-app-runtime');

    // Fresh-install offline: /index.html was precached into the static cache
    // at install time but not into the runtime cache.
    expect(opened).toContain(sw.STATIC_CACHE_NAME);
    expect(response.status).toBe(200);
    expect(await response.text()).toContain('app shell');
  });

  it('offline navigation with no cached shell returns 503', async () => {
    const response = await sw.networkFirst(navigateRequest(), 'weather-app-runtime');

    expect(opened).toContain(sw.STATIC_CACHE_NAME);
    expect(response.status).toBe(503);
    expect(response.statusText).toBe('Service Unavailable');
  });
});
