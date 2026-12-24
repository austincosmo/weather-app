import { describe, it, expect } from 'vitest';
import { photoCityName, citySlug } from '../utils/cityPhoto';

describe('photoCityName (Batch 4.3 item 1)', () => {
  // Curated photo matches the FIRST address segment only, with a country
  // check where available.
  it('uses the curated photo when the first segment matches and country agrees', () => {
    expect(photoCityName('Paris, France')).toBe('Paris');
    expect(photoCityName('Paris')).toBe('Paris');
    expect(photoCityName('London, UK')).toBe('London');
    expect(photoCityName('Tokyo')).toBe('Tokyo');
    expect(photoCityName('Sydney, AU')).toBe('Sydney');
    expect(photoCityName('New York, NY, US')).toBe('New York');
  });

  it('rejects the curated photo when the country disagrees (Paris, Texas)', () => {
    // First segment "Paris" matches the curated set, but the country is US,
    // not France: fall through so the proxy resolves the actual city.
    expect(photoCityName('Paris, Texas')).toBe('Paris, Texas');
    expect(photoCityName('Paris, Texas, US')).toBe('Paris, Texas, US');
    expect(photoCityName('Paris, tx')).toBe('Paris, tx');
    expect(photoCityName('Paris, Ontario, Canada')).toBe('Paris, Ontario, Canada');
    expect(citySlug(photoCityName('Paris, Texas'))).not.toBe('paris');
  });

  it('never matches curated photos on non-first segments (Rochester NY != NYC)', () => {
    // "New York" appears as a later segment; it must not trigger the NYC photo.
    expect(photoCityName('Rochester, New York, US')).toBe('Rochester, New York, US');
    expect(photoCityName('Rochester, NY, US')).toBe('Rochester, NY, US');
    expect(citySlug(photoCityName('Rochester, New York, US'))).not.toBe('new-york');
  });

  it('keeps the existing fallback for long reverse-geocoded addresses (curated only on first segment)', () => {
    // First segment is not a curated city, so the curated lookup is skipped
    // entirely and the fallback path applies.
    expect(
      photoCityName('Shenzheng Automotive Maintenance Tower, 42, Maling, Shenzhen, Guangdong, 518000, China'),
    ).toBe('Shenzheng Automotive Maintenance Tower, 42, Maling, Shenzhen, Guangdong, 518000, China');
    expect(photoCityName('Somewhere, Unknown Region, XX')).toBe('Somewhere, Unknown Region, XX');
  });
});
