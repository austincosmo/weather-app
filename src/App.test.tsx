import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { act, fireEvent, render, screen } from '@testing-library/react';
import App from './App';
import type { WeatherData } from './services/weatherService';

const weatherData: WeatherData = {
  latitude: 37.3382,
  longitude: -121.8863,
  timezone: 'America/Los_Angeles',
  utc_offset_seconds: -28800,
  current: {
    time: '2026-12-22T14:00:00',
    temperature_2m: 20,
    relative_humidity_2m: 50,
    apparent_temperature: 21,
    precipitation: 0,
    weather_code: 0,
    wind_speed_10m: 10,
    wind_direction_10m: 180,
    is_day: 1,
  },
  hourly: {
    time: Array.from({ length: 24 }, (_, i) => `2026-12-22T${String(14 + i).padStart(2, '0')}:00:00`),
    temperature_2m: Array(24).fill(20),
    precipitation_probability: Array(24).fill(0),
    weather_code: Array(24).fill(0),
    is_day: Array(24).fill(1),
  },
  daily: {
    time: ['2026-12-22'],
    temperature_2m_max: [22],
    temperature_2m_min: [12],
    precipitation_sum: [0],
    weather_code: [0],
    sunrise: ['2026-12-22T07:00:00'],
    sunset: ['2026-12-22T17:00:00'],
    uv_index_max: [3],
  },
};

let fetchMock: ReturnType<typeof vi.fn<typeof fetch>>;
let originalServiceWorker: PropertyDescriptor | undefined;

beforeEach(() => {
  window.history.replaceState({}, '', '/');
  localStorage.clear();
  originalServiceWorker = Object.getOwnPropertyDescriptor(navigator, 'serviceWorker');
  fetchMock = vi.fn<typeof fetch>(async (input) => {
    const url = String(input);
    if (url.includes('/air-quality')) {
      return new Response(JSON.stringify({ current: { us_aqi: 1, pm2_5: 5 } }));
    }
    if (url.includes('/city-photo')) return new Response(null, { status: 200 });
    return new Response(JSON.stringify(weatherData));
  });
  vi.stubGlobal('fetch', fetchMock);
});

afterEach(() => {
  vi.unstubAllGlobals();
  if (originalServiceWorker) {
    Object.defineProperty(navigator, 'serviceWorker', originalServiceWorker);
  } else {
    Object.defineProperty(navigator, 'serviceWorker', {
      value: undefined,
      configurable: true,
      writable: true,
    });
  }
});

describe('App', () => {
  // Item 1: a missing Service Worker API must not crash rendering.
  it('does not crash when navigator.serviceWorker is unavailable', async () => {
    Object.defineProperty(navigator, 'serviceWorker', {
      value: undefined,
      configurable: true,
      writable: true,
    });

    expect(() => render(<App />)).not.toThrow();

    // Flush the mocked fetch (microtasks only).
    await act(async () => {
      for (let i = 0; i < 5; i++) await Promise.resolve();
    });

    expect(screen.queryByText('San Jose')).not.toBeNull();
  });

  it.each(['select again', 'refresh'])('retries a failed city via %s', async (method) => {
    const original = fetchMock.getMockImplementation()!;
    let attempts = 0;
    fetchMock.mockImplementation((input: RequestInfo | URL) => {
      const url = new URL(String(input));
      if (url.pathname === '/v1/search') {
        return Promise.resolve(Response.json({
          results: [{ name: 'Paris', latitude: 48.85, longitude: 2.35 }],
        }));
      }
      if (url.pathname === '/v1/forecast' && url.searchParams.get('latitude') === '48.85') {
        attempts++;
        if (attempts === 1) return Promise.resolve(new Response(null, { status: 503 }));
      }
      return original(input);
    });
    const selectParis = async () => {
      fireEvent.change(screen.getByRole('combobox'), { target: { value: 'Paris' } });
      fireEvent.click(await screen.findByRole('option', { name: 'Paris' }));
    };
    render(<App />);
    await screen.findByRole('heading', { name: 'San Jose' });
    await selectParis();
    await screen.findByText(/failed to fetch weather/i);
    expect(screen.getByRole('heading', { name: 'San Jose' })).toBeTruthy();
    if (method === 'refresh') fireEvent.click(screen.getAllByRole('button', { name: 'Refresh Data' })[0]);
    else await selectParis();
    await screen.findByRole('heading', { name: 'Paris' });
    expect(attempts).toBe(2);
  });

  // Item 5: staleness uses the observation's actual UTC offset and is
  // recomputed periodically so the badge appears ~30 minutes after the
  // observation even if the page stays open.
  it('staleness uses the observation UTC offset and refreshes periodically', async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-22T22:00:00Z'));

    render(<App />);

    // Observation: 14:00 local at UTC-08:00 => 22:00 UTC. "Now" is 22:00 UTC,
    // so the observation is fresh. Without the offset correction current.time
    // would read as 14:00 UTC and incorrectly look 8 hours stale.
    await act(async () => {
      for (let i = 0; i < 5; i++) await Promise.resolve();
    });
    expect(screen.queryByText('San Jose')).not.toBeNull();
    expect(screen.queryByText('Stale data')).toBeNull();

    act(() => vi.advanceTimersByTime(29 * 60 * 1000));
    expect(screen.queryByText('Stale data')).toBeNull();

    act(() => vi.advanceTimersByTime(2 * 60 * 1000));
    expect(screen.queryByText('Stale data')).not.toBeNull();

    vi.useRealTimers();
  });

  // Item 3: refetch on tab visibility regain only when data is stale (>30 min).
  it('refetches on visibility regain when data is stale, and not when fresh', async () => {
    try {
      Object.defineProperty(document, 'visibilityState', { value: 'visible', configurable: true });
    } catch { /* jsdom already exposes visibilityState */ }

    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-22T22:31:00Z')); // observation at 22:00 UTC is 31 minutes old

    const forecastUrls: string[] = [];
    fetchMock.mockImplementation(async (input) => {
      const url = String(input);
      if (url.includes('/air-quality')) {
        return new Response(JSON.stringify({ current: { us_aqi: 1, pm2_5: 5 } }));
      }
      if (url.includes('/v1/forecast')) forecastUrls.push(url);
      return new Response(JSON.stringify(weatherData));
    });

    render(<App />);
    await act(async () => {
      for (let i = 0; i < 5; i++) await Promise.resolve();
    });
    expect(screen.getByRole('heading', { name: 'San Jose' })).toBeTruthy();
    const initial = forecastUrls.length;
    expect(initial).toBeGreaterThanOrEqual(1);

    document.dispatchEvent(new Event('visibilitychange'));
    await act(async () => {
      for (let i = 0; i < 10; i++) await Promise.resolve();
    });
    expect(forecastUrls.length).toBe(initial + 1);

    // Fresh data: move the clock back and let the `now` interval tick, then
    // regaining visibility must not refetch.
    vi.setSystemTime(new Date('2026-12-22T22:00:00Z'));
    act(() => {
      vi.advanceTimersByTime(61_000);
    });
    await act(async () => {
      for (let i = 0; i < 5; i++) await Promise.resolve();
    });
    const afterRerender = forecastUrls.length;
    document.dispatchEvent(new Event('visibilitychange'));
    await act(async () => {
      for (let i = 0; i < 10; i++) await Promise.resolve();
    });
    expect(forecastUrls.length).toBe(afterRerender);

    vi.useRealTimers();
  });

  // Item 2: background 1h regression — regaining visibility after an hour in
  // the background refetches stale data (Date.now() read inside the handler).
  it('refetches on visibility regain after 1 hour in the background', async () => {
    try {
      Object.defineProperty(document, 'visibilityState', { value: 'visible', configurable: true });
    } catch { /* jsdom already exposes visibilityState */ }

    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-22T22:00:00Z'));

    const forecastUrls: string[] = [];
    fetchMock.mockImplementation(async (input) => {
      const url = String(input);
      if (url.includes('/air-quality')) {
        return new Response(JSON.stringify({ current: { us_aqi: 1, pm2_5: 5 } }));
      }
      if (url.includes('/v1/forecast')) forecastUrls.push(url);
      return new Response(JSON.stringify(weatherData));
    });

    render(<App />);
    await act(async () => {
      for (let i = 0; i < 5; i++) await Promise.resolve();
    });
    expect(screen.getByRole('heading', { name: 'San Jose' })).toBeTruthy();
    const initial = forecastUrls.length;
    expect(initial).toBeGreaterThanOrEqual(1);

    // Tab hidden for an hour: advance the clock without any visibility events.
    act(() => vi.advanceTimersByTime(60 * 60 * 1000));
    await act(async () => {
      for (let i = 0; i < 10; i++) await Promise.resolve();
    });

    document.dispatchEvent(new Event('visibilitychange'));
    await act(async () => {
      for (let i = 0; i < 10; i++) await Promise.resolve();
    });
    expect(forecastUrls.length).toBe(initial + 1);

    vi.useRealTimers();
  });

  const mockMatchMedia = (matches: boolean) => {
    const originalMatchMedia = window.matchMedia;
    Object.defineProperty(window, 'matchMedia', {
      writable: true,
      value: vi.fn(() => ({
        matches,
        media: '(prefers-reduced-motion: reduce)',
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
        dispatchEvent: vi.fn(),
      })),
    });
    return originalMatchMedia;
  };

  // Item 5: stars must not animate under prefers-reduced-motion: reduce.
  it('does not animate stars when prefers-reduced-motion is set', async () => {
    const originalMatchMedia = mockMatchMedia(true);
    try {
      const nightData = { ...weatherData, current: { ...weatherData.current, is_day: 0 } };
      fetchMock.mockImplementation(async (input) => {
        const url = String(input);
        if (url.includes('/air-quality')) return new Response(JSON.stringify({ current: { us_aqi: 1, pm2_5: 5 } }));
        return new Response(JSON.stringify(nightData));
      });
      const { container } = render(<App />);
      await act(async () => {
        for (let i = 0; i < 5; i++) await Promise.resolve();
      });
      const stars = container.querySelectorAll('.star');
      expect(stars.length).toBe(15);
      for (const star of stars) expect((star as HTMLElement).style.animation).toBe('');
    } finally {
      Object.defineProperty(window, 'matchMedia', { writable: true, value: originalMatchMedia });
    }
  });

  it('animates stars by default', async () => {
    const originalMatchMedia = mockMatchMedia(false);
    try {
      const nightData = { ...weatherData, current: { ...weatherData.current, is_day: 0 } };
      fetchMock.mockImplementation(async (input) => {
        const url = String(input);
        if (url.includes('/air-quality')) return new Response(JSON.stringify({ current: { us_aqi: 1, pm2_5: 5 } }));
        return new Response(JSON.stringify(nightData));
      });
      const { container } = render(<App />);
      await act(async () => {
        for (let i = 0; i < 5; i++) await Promise.resolve();
      });
      const stars = container.querySelectorAll('.star');
      expect(stars.length).toBe(15);
      for (const star of stars) expect((star as HTMLElement).style.animation).toContain('twinkle');
    } finally {
      Object.defineProperty(window, 'matchMedia', { writable: true, value: originalMatchMedia });
    }
  });
});
