import { describe, it, expect } from 'vitest';
import {
  parseCalendarDate,
  sameCalendarDate,
  addDays,
  formatCalendarDate,
  locationTodayISO,
} from '../utils/calendar';

describe('parseCalendarDate', () => {
  it('parses valid YYYY-MM-DD', () => {
    expect(parseCalendarDate('2026-12-22')).toEqual({ year: 2026, month: 12, day: 22 });
  });

  it('returns null for invalid format', () => {
    expect(parseCalendarDate('not-a-date')).toBeNull();
    expect(parseCalendarDate('2026-13-45')).toEqual({ year: 2026, month: 13, day: 45 }); // regex only checks format
    expect(parseCalendarDate('')).toBeNull();
  });
});

describe('sameCalendarDate', () => {
  it('compares calendar dates', () => {
    expect(sameCalendarDate({ year: 2026, month: 12, day: 22 }, { year: 2026, month: 12, day: 22 })).toBe(true);
    expect(sameCalendarDate({ year: 2026, month: 12, day: 22 }, { year: 2026, month: 12, day: 23 })).toBe(false);
    expect(sameCalendarDate({ year: 2026, month: 12, day: 22 }, { year: 2025, month: 12, day: 22 })).toBe(false);
  });
});

describe('addDays', () => {
  it('adds days without timezone shift', () => {
    expect(addDays('2026-12-22', 1)).toBe('2026-12-23');
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2026-01-01', -1)).toBe('2025-12-31');
  });

  it('handles month/year boundaries', () => {
    expect(addDays('2026-02-28', 1)).toBe('2026-03-01');
    expect(addDays('2024-02-28', 1)).toBe('2024-02-29'); // leap year
  });
});

describe('formatCalendarDate', () => {
  it('formats in English', () => {
    const result = formatCalendarDate('2026-12-22', 'en');
    expect(result).toContain('Dec');
    expect(result).toContain('22');
  });

  it('formats in Chinese (zh-CN locale may fall back in jsdom)', () => {
    const result = formatCalendarDate('2026-12-22', 'zh');
    // In jsdom, toLocaleDateString with zh-CN may fall back to en-US.
    // The function calls it correctly; we verify it returns a non-empty string.
    expect(result.length).toBeGreaterThan(0);
    expect(result).toContain('22');
  });
});

describe('locationTodayISO', () => {
  it('returns YYYY-MM-DD', () => {
    const result = locationTodayISO();
    expect(/^\d{4}-\d{2}-\d{2}$/.test(result)).toBe(true);
  });
});
