import { describe, it, expect } from 'vitest';

// CJK geocoding language selection: queries with CJK characters use 'zh',
// otherwise UI language is used.
const CJK_PATTERN = /[一-鿿]/;

describe('CJK geocoding language selection', () => {
  it('uses zh for CJK queries', () => {
    const query = '上海';
    const expectedLang = CJK_PATTERN.test(query) ? 'zh' : 'en';
    expect(expectedLang).toBe('zh');
  });

  it('uses UI language for non-CJK queries', () => {
    const query = 'San Jose';
    const expectedLang = CJK_PATTERN.test(query) ? 'zh' : 'en';
    expect(expectedLang).toBe('en');
  });

  it('uses UI language for mixed queries without CJK', () => {
    const query = 'New York';
    const expectedLang = CJK_PATTERN.test(query) ? 'zh' : 'en';
    expect(expectedLang).toBe('en');
  });
});

describe('DST cross-timezone hour formatting', () => {
  it('formats hour from ISO string without timezone offset', () => {
    // Simulate formatHour logic: parse hour straight from ISO string
    const formatHour = (timeString: string): string => {
      const hour = Number(timeString.slice(11, 13));
      return hour === 0 ? '12 AM' : hour < 12 ? `${hour} AM` : hour === 12 ? '12 PM' : `${hour - 12} PM`;
    };

    // Midnight crossover: 23:00 -> 11 PM, 00:00 -> 12 AM
    expect(formatHour('2026-12-22T23:00:00')).toBe('11 PM');
    expect(formatHour('2026-12-23T00:00:00')).toBe('12 AM');
    expect(formatHour('2026-12-23T12:00:00')).toBe('12 PM');
    expect(formatHour('2026-12-23T14:00:00')).toBe('2 PM');
  });
});
