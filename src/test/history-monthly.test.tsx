import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { waitFor } from '@testing-library/react';
import { HistoryTab } from '../components/Tabs/HistoryTab';
import type { TabId } from '../components/Tabs/TabBar';
import { translations } from '../i18n/translations';
import type { HistoryTabProps } from '../components/Tabs/HistoryTab';
import type { ArchiveResponse } from '../services/weatherService';

const t = translations['en'].history as HistoryTabProps['t'];
const today = '2026-12-23';

let fetchMock: ReturnType<typeof vi.fn>;

const archiveResponse = (start: string, end: string): ArchiveResponse => {
  const days: string[] = [];
  const cursor = new Date(start);
  const endDate = new Date(end);
  while (cursor <= endDate) {
    days.push(
      `${cursor.getFullYear()}-${String(cursor.getMonth() + 1).padStart(2, '0')}-${String(cursor.getDate()).padStart(2, '0')}`
    );
    cursor.setDate(cursor.getDate() + 1);
  }
  const fill = (value: number) => days.map(() => value);
  return {
    latitude: 37.3382,
    longitude: -121.8863,
    timezone: 'UTC',
    daily: {
      time: days,
      temperature_2m_max: fill(12),
      temperature_2m_mean: fill(8),
      temperature_2m_min: fill(4),
      relative_humidity_2m_mean: fill(70),
      relative_humidity_2m_max: fill(85),
      relative_humidity_2m_min: fill(55),
      precipitation_sum: fill(0),
      wind_speed_10m_max: fill(10),
    },
  };
};

beforeEach(() => {
  fetchMock = vi.fn().mockImplementation((input) => {
    const url = String(input);
    if (url.includes('/v1/archive')) {
      const u = new URL(url);
      return new Response(JSON.stringify(archiveResponse(u.searchParams.get('start_date')!, u.searchParams.get('end_date')!)));
    }
    return new Response(JSON.stringify({}));
  });
  vi.stubGlobal('fetch', fetchMock);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

const renderHistory = (activeTab: TabId = 'history') =>
  render(
    <HistoryTab lat={37.3382} lon={-121.8863} unit="celsius" lang="en" activeTab={activeTab} today={today} city="San Jose" t={t} />
  );

const monthYearLabels = (): string[] => {
  const chart = screen.getByRole('img', { name: /^History\./ });
  return Array.from(chart.querySelectorAll('text')).map((el) => el.textContent ?? '').filter(Boolean);
};

describe('HistoryTab monthly aggregation (Batch 4.3 item 4)', () => {
  it('aggregates a custom range over 180 days to monthly: month-year labels + HDD/CDD', async () => {
    renderHistory();
    // Wait for the default range to load so the preset chips are on screen.
    await waitFor(() => expect(screen.getByRole('button', { name: 'Last 30 days' })).toBeTruthy());

    fireEvent.click(screen.getByRole('button', { name: 'Custom range' }));
    fireEvent.change(screen.getByLabelText('Start date'), { target: { value: '2024-01-01' } });
    fireEvent.change(screen.getByLabelText('End date'), { target: { value: '2024-12-31' } });
    fireEvent.click(screen.getByRole('button', { name: 'Load' }));

    await waitFor(() => expect(screen.getByText(/Heating Degree Days/)).toBeTruthy());
    // Monthly mode replaces the coldest tile with heating/cooling degree days.
    expect(screen.queryByText('Coldest')).toBeNull();

    // Chart x labels are month-year (e.g. "Jan 24"), never month-day.
    const labels = monthYearLabels();
    const monthYear = labels.filter((label) => /^(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec) \d{2}$/.test(label));
    expect(monthYear.length).toBeGreaterThanOrEqual(2);
    expect(monthYear.every((label) => /^(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec) \d{2}$/.test(label))).toBe(true);
  });

  it('keeps daily mode (and the coldest tile) for a custom range of 180 days or less', async () => {
    renderHistory();
    await waitFor(() => expect(screen.getByRole('button', { name: 'Last 30 days' })).toBeTruthy());

    fireEvent.click(screen.getByRole('button', { name: 'Custom range' }));
    fireEvent.change(screen.getByLabelText('Start date'), { target: { value: '2025-11-01' } });
    fireEvent.change(screen.getByLabelText('End date'), { target: { value: '2025-11-30' } });
    fireEvent.click(screen.getByRole('button', { name: 'Load' }));

    await waitFor(() => expect(screen.getByText('Coldest')).toBeTruthy());
    expect(screen.queryByText(/Heating Degree Days/)).toBeNull();

    // Daily mode: month-day labels (e.g. "Nov 1"), never month-year.
    const labels = monthYearLabels();
    const monthDay = labels.filter((label) => /^(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec) \d{1,2}$/.test(label));
    expect(monthDay.length).toBeGreaterThanOrEqual(1);
    expect(monthDay.some((label) => /^(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec) \d$/.test(label))).toBe(true);
  });
});
