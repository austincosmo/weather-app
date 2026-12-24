import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import {
  normalizeName,
  cacheKeyName,
  isWikimediaUpload,
  isNonPhotoLeadImage,
  lookupTitle,
  lookupSearch,
  resolve,
} from '../../functions/city-photo';

let fetchMock;

const jsonResponse = (data) =>
  new Response(JSON.stringify(data), { status: 200, headers: { 'content-type': 'application/json' } });

beforeEach(() => {
  fetchMock = vi.fn();
  vi.stubGlobal('fetch', fetchMock);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('name normalization and cache key (Batch 4.3 item 6)', () => {
  it('trims and collapses whitespace', () => {
    expect(normalizeName('  Paris   France  ')).toBe('paris france');
    expect(normalizeName('上海')).toBe('上海');
  });

  it('cache key is lowercase and whitespace-normalized', () => {
    expect(cacheKeyName('  Paris   France  ')).toBe('paris france');
    expect(cacheKeyName('Paris, France')).toBe(cacheKeyName('  paris  ,  france  '));
  });
});

describe('URL validation', () => {
  it('accepts only upload.wikimedia.org hosts', () => {
    expect(isWikimediaUpload('https://upload.wikimedia.org/wikipedia/commons/thumb/Paris.jpg')).toBe(true);
    expect(isWikimediaUpload('https://upload.wikimedia.org/wiki/Special:FilePath/Paris.jpg')).toBe(true);
    expect(isWikimediaUpload('https://en.wikipedia.org/wiki/Paris')).toBe(false);
    expect(isWikimediaUpload('https://evil.com/paris.jpg')).toBe(false);
    expect(isWikimediaUpload('not-a-url')).toBe(false);
    expect(isWikimediaUpload('')).toBe(false);
  });

  it('rejects non-photo lead images (SVG + filename keywords)', () => {
    expect(isNonPhotoLeadImage('https://upload.wikimedia.org/wikipedia/commons/thumb/Locator_map_of_Paris.png')).toBe(true);
    expect(isNonPhotoLeadImage('https://upload.wikimedia.org/wikipedia/commons/thumb/Flag_of_France.svg')).toBe(true);
    expect(isNonPhotoLeadImage('https://upload.wikimedia.org/wikipedia/commons/thumb/Paris_seal_of_approval.png')).toBe(true);
    expect(isNonPhotoLeadImage('https://upload.wikimedia.org/wikipedia/commons/thumb/image.svg')).toBe(true);
    expect(isNonPhotoLeadImage('https://upload.wikimedia.org/wikipedia/commons/thumb/image.SVG?x=1')).toBe(true);
    expect(isNonPhotoLeadImage('https://upload.wikimedia.org/wikipedia/commons/thumb/Paris_Main_Square.jpg')).toBe(false);
    expect(isNonPhotoLeadImage('https://upload.wikimedia.org/wikipedia/commons/thumb/Paris,_Texas.jpg')).toBe(false);
  });
});

describe('Wikipedia lookups', () => {
  const enData = { query: { pages: { '1': { thumbnail: { source: 'https://upload.wikimedia.org/wikipedia/commons/thumb/Paris.jpg' } } } } };

  it('lookupTitle returns the first Wikimedia-upload photo and skips SVG/keyword candidates', async () => {
    const dataWithSkip = {
      query: {
        pages: {
          '1': { thumbnail: { source: 'https://upload.wikimedia.org/wikipedia/commons/thumb/Locator_map_of_Paris.svg' } },
          '2': { thumbnail: { source: 'https://upload.wikimedia.org/wikipedia/commons/thumb/Paris.jpg' } },
          '3': { thumbnail: { source: 'https://en.wikipedia.org/wiki/Special:FilePath/Paris.jpg' } },
        },
      },
    };
    fetchMock.mockImplementation(async () => jsonResponse(dataWithSkip));
    const url = await lookupTitle('Paris');
    expect(url).toBe('https://upload.wikimedia.org/wikipedia/commons/thumb/Paris.jpg');
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('lookupTitle returns null when nothing is a usable photo', async () => {
    const data = {
      query: {
        pages: {
          '1': { thumbnail: { source: 'https://upload.wikimedia.org/wikipedia/commons/thumb/Paris_coat_of_arms.svg' } },
          '2': { thumbnail: { source: 'https://en.wikipedia.org/wiki/Paris' } },
        },
      },
    };
    fetchMock.mockImplementation(async () => jsonResponse(data));
    expect(await lookupTitle('Paris')).toBeNull();
  });

  it('lookupSearch prefers a title match and skips non-photo candidates', async () => {
    const data = {
      query: {
        pages: {
          '1': { index: 1, title: 'Paris, Texas', thumbnail: { source: 'https://upload.wikimedia.org/wikipedia/commons/thumb/Paris_Texas.jpg' } },
          '2': { index: 2, title: 'Paris', thumbnail: { source: 'https://upload.wikimedia.org/wikipedia/commons/thumb/Logo_of_Paris.png' } },
          '3': { index: 3, title: 'Paris', thumbnail: { source: 'https://upload.wikimedia.org/wikipedia/commons/thumb/Paris.jpg' } },
        },
      },
    };
    fetchMock.mockImplementation(async () => jsonResponse(data));
    // page 2 is a title match but a logo -> skipped; page 3 wins.
    expect(await lookupSearch('Paris')).toBe('https://upload.wikimedia.org/wikipedia/commons/thumb/Paris.jpg');
  });
});

describe('resolve', () => {
  const enData = { query: { pages: { '1': { thumbnail: { source: 'https://upload.wikimedia.org/wikipedia/commons/thumb/Paris.jpg' } } } } };

  beforeEach(() => {
    fetchMock.mockImplementation(async () => jsonResponse(enData));
  });

  it('returns the resolved Wikimedia upload URL', async () => {
    expect(await resolve('Paris')).toBe('https://upload.wikimedia.org/wikipedia/commons/thumb/Paris.jpg');
  });

  it('returns null when the resolved URL is not a Wikimedia upload', async () => {
    const bad = { query: { pages: { '1': { thumbnail: { source: 'https://en.wikipedia.org/wiki/Paris' } } } } };
    fetchMock.mockImplementation(async () => jsonResponse(bad));
    expect(await resolve('Paris')).toBeNull();
  });

  it('returns null when Wikipedia has no photo', async () => {
    fetchMock.mockImplementation(async () => jsonResponse({ query: { pages: {} } }));
    expect(await resolve('Nowhereville')).toBeNull();
  });

  it('CJK names also try zh.wikipedia', async () => {
    const zhData = {
      query: { pages: { '1': { thumbnail: { source: 'https://upload.wikimedia.org/wikipedia/commons/thumb/Shanghai.jpg' } } } },
    };
    fetchMock.mockImplementation(async (url) => {
      if (String(url).includes('zh.wikipedia.org')) return jsonResponse(zhData);
      return jsonResponse({ query: { pages: {} } });
    });
    const url = await resolve('\u4e0a\u6d77'); // 上海
    expect(url).toBe('https://upload.wikimedia.org/wikipedia/commons/thumb/Shanghai.jpg');
    expect(fetchMock.mock.calls.some((call) => String(call[0]).includes('zh.wikipedia.org'))).toBe(true);
  });
});
