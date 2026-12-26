import { describe, it, expect, vi } from 'vitest';
import {
  combineSignals,
  convertTemp,
  getWeatherData,
  parseArchiveDays,
  WEATHER_FETCH_TIMEOUT_MS,
} from '../services/weatherService';
import { classifyWeatherCode } from '../domain/weatherCodes';

// --- convertTemp (B2-02: imperial null stays null, never 32F) ---

describe('convertTemp', () => {
  it('converts Celsius to Fahrenheit', () => {
    expect(convertTemp(0, 'fahrenheit')).toBe(32);
    expect(convertTemp(100, 'fahrenheit')).toBe(212);
    expect(convertTemp(-40, 'fahrenheit')).toBe(-40);
  });

  it('keeps Celsius unchanged', () => {
    expect(convertTemp(25, 'celsius')).toBe(25);
    expect(convertTemp(0, 'celsius')).toBe(0);
  });

  it('returns null for null input (never 32F)', () => {
    expect(convertTemp(null, 'fahrenheit')).toBeNull();
    expect(convertTemp(null, 'celsius')).toBeNull();
  });
});

// --- WMO classification (headline bugs: all codes) ---

describe('classifyWeatherCode', () => {
  it('classifies clear sky (0)', () => {
    expect(classifyWeatherCode(0)).toBe('clear');
  });

  it('classifies cloudy (1-3)', () => {
    expect(classifyWeatherCode(1)).toBe('cloudy');
    expect(classifyWeatherCode(2)).toBe('cloudy');
    expect(classifyWeatherCode(3)).toBe('cloudy');
  });

  it('classifies fog (45, 48) with no rain overlay', () => {
    expect(classifyWeatherCode(45)).toBe('fog');
    expect(classifyWeatherCode(48)).toBe('fog');
  });

  it('classifies snow 71-77, 85, 86', () => {
    expect(classifyWeatherCode(71)).toBe('snow');
    expect(classifyWeatherCode(73)).toBe('snow');
    expect(classifyWeatherCode(75)).toBe('snow');
    expect(classifyWeatherCode(77)).toBe('snow');
    expect(classifyWeatherCode(85)).toBe('snow');
    expect(classifyWeatherCode(86)).toBe('snow');
  });

  it('classifies thunderstorm rain (95, 96, 99)', () => {
    expect(classifyWeatherCode(95)).toBe('thunderstorm');
    expect(classifyWeatherCode(96)).toBe('thunderstorm');
    expect(classifyWeatherCode(99)).toBe('thunderstorm');
  });

  it('classifies drizzle/rain/showers as rain', () => {
    expect(classifyWeatherCode(51)).toBe('rain');
    expect(classifyWeatherCode(61)).toBe('rain');
    expect(classifyWeatherCode(80)).toBe('rain');
  });

  it('returns cloudy for unknown codes', () => {
    // Code 4 matches none of the specific ranges, falls through to cloudy.
    expect(classifyWeatherCode(4)).toBe('cloudy');
  });
});

// --- combineSignals + fetch timeout (Batch 4.3 item 3) ---

describe('combineSignals', () => {
  it('aborts when either input signal aborts', () => {
    const a = new AbortController();
    const b = new AbortController();
    const combined = combineSignals(a.signal, b.signal)!;
    expect(combined.aborted).toBe(false);
    let aborted = false;
    combined.addEventListener('abort', () => { aborted = true; });
    b.abort();
    expect(combined.aborted).toBe(true);
    expect(aborted).toBe(true);
  });

  it('aborts when the caller aborts even if the timeout has not fired', () => {
    const a = new AbortController();
    const b = new AbortController();
    const combined = combineSignals(a.signal, b.signal)!;
    a.abort();
    expect(combined.aborted).toBe(true);
    expect(b.signal.aborted).toBe(false);
  });

  it('passes through a single signal and returns undefined when none are given', () => {
    const a = new AbortController();
    expect(combineSignals(a.signal)).toBe(a.signal);
    expect(combineSignals()).toBeUndefined();
    expect(combineSignals(undefined, undefined)).toBeUndefined();
    // Already-aborted signals are ignored.
    const dead = new AbortController();
    dead.abort();
    expect(combineSignals(dead.signal, a.signal)).toBe(a.signal);
  });
});

describe('getWeatherData abort', () => {
  it('rejects immediately when the caller signal is already aborted, without fetching', async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    try {
      const controller = new AbortController();
      controller.abort();
      await expect(
        getWeatherData(37.3382, -121.8863, 'celsius', controller.signal),
      ).rejects.toThrow();
      expect(fetchMock).not.toHaveBeenCalled();
    } finally {
      vi.unstubAllGlobals();
    }
  });
});

describe('WEATHER_FETCH_TIMEOUT_MS', () => {
  it('is ~15 seconds', () => {
    expect(WEATHER_FETCH_TIMEOUT_MS).toBe(15000);
  });
});

// --- parseArchiveDays null preservation ---

describe('parseArchiveDays', () => {
  const makeResponse = (overrides: Partial<{
    temperature_2m_max: (number | null)[];
    temperature_2m_mean: (number | null)[];
    temperature_2m_min: (number | null)[];
    relative_humidity_2m_mean: (number | null)[];
    precipitation_sum: (number | null)[];
    wind_speed_10m_max: (number | null)[];
  }> = {}) => {
    const base: Record<string, (number | null)[] | string[]> = {
      time: ['2026-01-01', '2026-01-02', '2026-01-03'],
      temperature_2m_max: [10, 12, 14],
      temperature_2m_mean: [8, 10, 12],
      temperature_2m_min: [5, 7, 9],
      relative_humidity_2m_max: [70, 75, 80],
      relative_humidity_2m_mean: [60, 65, 70],
      relative_humidity_2m_min: [50, 55, 60],
      precipitation_sum: [0, 1, 2],
      wind_speed_10m_max: [10, 15, 20],
    };
    return {
      latitude: 37.3382,
      longitude: -121.8863,
      timezone: 'America/Los_Angeles',
      daily: { ...base, ...overrides },
    };
  };

  it('preserves null values instead of converting to 0', () => {
    const data = makeResponse({
      temperature_2m_max: [10, null, 14],
      temperature_2m_mean: [8, null, 12],
      temperature_2m_min: [5, null, 9],
    });
    const days = parseArchiveDays(data as unknown as import('../services/weatherService').ArchiveResponse);
    expect(days[1].tempMax).toBeNull();
    expect(days[1].tempMean).toBeNull();
    expect(days[1].tempMin).toBeNull();
    expect(days[0].tempMax).toBe(10);
    expect(days[2].tempMax).toBe(14);
  });

  it('preserves null for all fields', () => {
    const data = makeResponse({
      temperature_2m_max: [null, null, null],
      temperature_2m_mean: [null, null, null],
      temperature_2m_min: [null, null, null],
      relative_humidity_2m_mean: [null, null, null],
      precipitation_sum: [null, null, null],
      wind_speed_10m_max: [null, null, null],
    });
    const days = parseArchiveDays(data as unknown as import('../services/weatherService').ArchiveResponse);
    for (const day of days) {
      expect(day.tempMax).toBeNull();
      expect(day.tempMean).toBeNull();
      expect(day.tempMin).toBeNull();
      expect(day.rhMean).toBeNull();
      expect(day.precip).toBeNull();
      expect(day.windMax).toBeNull();
    }
  });
});
