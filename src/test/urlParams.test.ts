import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { parseUrlParams } from '../utils/urlParams';

describe('parseUrlParams', () => {
  const originalLocation = window.location;
  let mockSearch = '';

  beforeEach(() => {
    mockSearch = '';
    Object.defineProperty(window, 'location', {
      configurable: true,
      value: {
        ...originalLocation,
        get search() { return mockSearch; },
      },
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
    Object.defineProperty(window, 'location', {
      configurable: true,
      value: originalLocation,
    });
  });

  function setSearch(search: string) {
    mockSearch = search;
  }

  it('parses valid lat/lon/city/lang/unit', () => {
    setSearch('?lat=37.3382&lon=-121.8863&city=San%20Jose&lang=zh&unit=fahrenheit');
    const p = parseUrlParams();
    expect(p.lat).toBe(37.3382);
    expect(p.lon).toBe(-121.8863);
    expect(p.city).toBe('San Jose');
    expect(p.lang).toBe('zh');
    expect(p.unit).toBe('fahrenheit');
  });

  it('ignores invalid latitude', () => {
    setSearch('?lat=91&lon=0');
    expect(parseUrlParams().lat).toBeUndefined();
  });

  it('ignores invalid longitude', () => {
    setSearch('?lat=0&lon=181');
    expect(parseUrlParams().lon).toBeUndefined();
  });

  it('ignores empty lat/lon values', () => {
    setSearch('?lat=&lon=');
    expect(parseUrlParams().lat).toBeUndefined();
    expect(parseUrlParams().lon).toBeUndefined();
  });

  it('ignores invalid lang', () => {
    setSearch('?lang=fr');
    expect(parseUrlParams().lang).toBeUndefined();
  });

  it('ignores invalid unit', () => {
    setSearch('?unit=kelvin');
    expect(parseUrlParams().unit).toBeUndefined();
  });

  it('returns undefined for missing params', () => {
    setSearch('');
    const p = parseUrlParams();
    expect(p.lat).toBeUndefined();
    expect(p.lon).toBeUndefined();
    expect(p.city).toBeUndefined();
    expect(p.lang).toBeUndefined();
    expect(p.unit).toBeUndefined();
  });

  it('trims city to 200 chars', () => {
    const longCity = 'A'.repeat(250);
    setSearch(`?city=${encodeURIComponent(longCity)}`);
    expect(parseUrlParams().city).toHaveLength(200);
  });
});
