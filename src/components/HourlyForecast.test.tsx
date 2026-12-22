import { describe, it, expect } from 'vitest';
import { render } from '@testing-library/react';
import type { WeatherData } from '../services/weatherService';
import { HourlyForecast } from './HourlyForecast';

const makeWeatherData = (overrides: Partial<WeatherData> = {}): WeatherData => {
  const baseHour = '2026-12-22T14:00:00';
  const hourlyTimes = Array.from({ length: 24 }, (_, i) => {
    const h = (14 + i) % 24;
    const d = 14 + Math.floor((14 + i) / 24);
    return `2026-12-${String(d).padStart(2, '0')}T${String(h).padStart(2, '0')}:00:00`;
  });
  return {
    latitude: 37.3382,
    longitude: -121.8863,
    timezone: 'America/Los_Angeles',
  utc_offset_seconds: -28800,
    current: {
      time: baseHour,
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
      time: hourlyTimes,
      temperature_2m: hourlyTimes.map(() => 20),
      precipitation_probability: hourlyTimes.map(() => 0),
      weather_code: hourlyTimes.map(() => 0),
      is_day: hourlyTimes.map(() => 1),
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
    ...overrides,
  };
};

describe('HourlyForecast', () => {
  it('starts the hourly window at the current hour', () => {
    const data = makeWeatherData({
      current: { ...makeWeatherData().current, time: '2026-12-22T14:00:00' },
    });
    const { container } = render(
      <HourlyForecast data={data} t="Hourly Forecast" temperatureUnit="celsius" lang="en" />,
    );
    // First hour card should show 2 PM
    const cards = container.querySelectorAll('div');
    const firstHour = Array.from(cards).find((c) => c.textContent?.includes('PM') || c.textContent?.includes('AM'))?.textContent ?? '';
    expect(firstHour).toContain('2 PM');
  });

  it('handles midnight crossover', () => {
    const data = makeWeatherData({
      current: { ...makeWeatherData().current, time: '2026-12-22T22:00:00' },
    });
    const { container } = render(
      <HourlyForecast data={data} t="Hourly Forecast" temperatureUnit="celsius" lang="en" />,
    );
    const text = container.textContent ?? '';
    // Should wrap past midnight to next day
    expect(text).toContain('10 PM');
    expect(text).toContain('11 PM');
    expect(text).toContain('12 AM');
    expect(text).toContain('1 AM');
  });

  it('displays temperature in Fahrenheit when unit is fahrenheit', () => {
    const data = makeWeatherData();
    const { container } = render(
      <HourlyForecast data={data} t="Hourly Forecast" temperatureUnit="fahrenheit" lang="en" />,
    );
    const text = container.textContent ?? '';
    expect(text).toContain('°F');
  });

  it('displays temperature in Celsius when unit is celsius', () => {
    const data = makeWeatherData();
    const { container } = render(
      <HourlyForecast data={data} t="Hourly Forecast" temperatureUnit="celsius" lang="en" />,
    );
    const text = container.textContent ?? '';
    expect(text).toContain('°C');
  });

  // Item 1: Fahrenheit temperature markers/text must be positioned on converted
  // (F) coordinates, not raw Celsius values.
  it('positions Fahrenheit temperature labels on converted coordinates', () => {
    const data = makeWeatherData({
      hourly: {
        ...makeWeatherData().hourly,
        temperature_2m: makeWeatherData().hourly.temperature_2m.map((_, i) => 10 + i), // 10..33 C
      },
    });
    const { container } = render(
      <HourlyForecast data={data} t="Hourly Forecast" temperatureUnit="fahrenheit" lang="en" />,
    );
    const svg = container.querySelector('svg');
    expect(svg).not.toBeNull();

    // Point circles are r="4"; min/max markers are r="6". Match each temperature
    // label to its dot by render order and assert the label sits 12px above its dot,
    // which only holds when both use the same (converted F) coordinate scale.
    const pointCircles = Array.from(svg!.querySelectorAll('circle')).filter((c) => c.getAttribute('r') === '4');
    const tempLabels = Array.from(svg!.querySelectorAll('.temp-label'));
    expect(tempLabels.length).toBe(pointCircles.length);
    for (let i = 0; i < tempLabels.length; i++) {
      const cy = Number(pointCircles[i].getAttribute('cy'));
      const y = Number(tempLabels[i].getAttribute('y'));
      expect(y).toBeCloseTo(cy - 12, 0.1);
    }
  });

  it('keeps the hourly plot scrollable and keyboard accessible on narrow screens', () => {
    const { getByRole } = render(
      <HourlyForecast data={makeWeatherData()} t="Hourly Forecast" temperatureUnit="celsius" lang="en" />
    );
    const region = getByRole('region', { name: 'Hourly Forecast' });
    expect(region.tabIndex).toBe(0);
    expect(region.classList.contains('overflow-x-auto')).toBe(true);
    expect(region.querySelector('svg')?.classList.contains('min-w-[960px]')).toBe(true);
  });

  // Item 8: x-axis hour labels stay sparse and readable on narrow screens.
  it('renders sparse x-axis hour labels (every 6 hours + final point)', () => {
    const data = makeWeatherData();
    const { container } = render(
      <HourlyForecast data={data} t="Hourly Forecast" temperatureUnit="celsius" lang="en" />
    );
    const svg = container.querySelector('svg');
    expect(svg).not.toBeNull();

    const xLabels = Array.from(svg!.querySelectorAll('text')).filter((t) => t.getAttribute('y') === '178');
    expect(xLabels.map((t) => t.textContent)).toEqual(['2 PM', '8 PM', '2 AM', '8 AM', '1 PM']);
  });

  // Item 8: per-point temperature labels are hidden on narrow screens so the
  // densely spaced dots stay readable (shown again from sm up).
  it('hides per-point temperature labels below the sm breakpoint', () => {
    const data = makeWeatherData();
    const { container } = render(
      <HourlyForecast data={data} t="Hourly Forecast" temperatureUnit="celsius" lang="en" />
    );
    const svg = container.querySelector('svg');
    expect(svg).not.toBeNull();

    const tempLabels = Array.from(svg!.querySelectorAll('.temp-label'));
    expect(tempLabels.length).toBe(24);
    for (const label of tempLabels) {
      expect(label.classList.contains('hidden')).toBe(true);
      expect(label.classList.contains('sm:block')).toBe(true);
    }
  });
});
