import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { act, render, screen, fireEvent, waitFor } from '@testing-library/react';
import { HistoryTab, type HistoryTabProps } from './HistoryTab';
import { getArchiveData } from '../../services/weatherService';
import { translations } from '../../i18n/translations';

const t = translations['en'].history as unknown as HistoryTabProps['t'];

// Mock the archive fetch so the component exercises production parsing,
// aggregation, and download logic without hitting the network or the
// module-level archiveCache (which would leak data between tests).
vi.mock('../../services/weatherService', async () => {
  const actual = await vi.importActual('../../services/weatherService');
  return {
    ...actual,
    getArchiveData: vi.fn(),
  };
});

const mockedGetArchiveData = getArchiveData as ReturnType<typeof vi.fn>;

const archiveResponse = (overrides: Record<string, (number | null)[]> = {}, timeOverride?: string[]) => {
  // Fresh arrays on every call so tests never share array references.
  const base = {
    time: ['2026-12-18', '2026-12-19'],
    temperature_2m_max: [10, 12],
    temperature_2m_mean: [8, 10],
    temperature_2m_min: [5, 7],
    relative_humidity_2m_mean: [60, 65],
    relative_humidity_2m_max: [70, 75],
    relative_humidity_2m_min: [50, 55],
    precipitation_sum: [0, 2],
    wind_speed_10m_max: [10, 15],
  };
  const daily = timeOverride ? { ...base, ...overrides, time: timeOverride } : { ...base, ...overrides };
  return {
    latitude: 37.3382,
    longitude: -121.8863,
    timezone: 'America/Los_Angeles',
    daily,
  };
};

const baseProps = (today: string): HistoryTabProps => ({
  lat: 37.3382,
  lon: -121.8863,
  unit: 'celsius',
  lang: 'en',
  activeTab: 'history',
  today,
  city: 'San Jose',
  t,
});

describe('HistoryTab (production behavior)', () => {
  beforeEach(() => {
    mockedGetArchiveData.mockReset();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('renders all-null archive values as — with an empty chart', async () => {
    mockedGetArchiveData.mockResolvedValue(
      archiveResponse({
        temperature_2m_max: [null, null],
        temperature_2m_mean: [null, null],
        temperature_2m_min: [null, null],
        relative_humidity_2m_mean: [null, null],
        precipitation_sum: [null, null],
        wind_speed_10m_max: [null, null],
      })
    );

    const { container } = render(<HistoryTab {...baseProps('2026-12-22')} />);

    // All stats have no valid data, so they render "—" instead of 0.
    await waitFor(() => expect(screen.getAllByText('—').length).toBeGreaterThan(0));
    expect(screen.getByText('— Rainy Days')).toBeTruthy();
    // HistoryChart returns null when every temperature is null (no 680x300 chart svg).
    expect(container.querySelector('svg[viewBox="0 0 680 300"]')).toBeNull();
  });

  it('distinguishes observed dry days from missing precipitation', async () => {
    mockedGetArchiveData.mockResolvedValue(archiveResponse({ precipitation_sum: [0, 0] }));
    render(<HistoryTab {...baseProps('2026-11-12')} />);
    expect(await screen.findByText('0 Rainy Days')).toBeTruthy();
  });

  it('downloads actual CSV content produced by production logic', async () => {
    mockedGetArchiveData.mockResolvedValue(archiveResponse());

    render(<HistoryTab {...baseProps('2026-12-21')} />);

    await waitFor(() => {
      const btn = screen.getByText('Download CSV') as HTMLButtonElement;
      expect(btn.disabled).toBe(false);
    });

    const download = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
    let capturedBlob: Blob | null = null;
    const createObjectURL = vi
      .spyOn(URL, 'createObjectURL')
      .mockImplementation((blob: Blob | MediaSource) => {
        if (blob instanceof Blob) capturedBlob = blob;
        return 'mock-url';
      });

    fireEvent.click(screen.getByText('Download CSV'));

    expect(download).toHaveBeenCalledOnce();
    expect(capturedBlob).not.toBeNull();
    const csv = await capturedBlob!.text();

    createObjectURL.mockRestore();

    expect(csv).toContain('date,temp_max_c,temp_mean_c,temp_min_c,rh_max_pct,rh_mean_pct,rh_min_pct,precip_mm,wind_max_kmh');
    expect(csv).toContain('2026-12-18,10,8,5,70,60,50,0,10');
    expect(csv).toContain('2026-12-19,12,10,7,75,65,55,2,15');
  });

  it('shows the failed-request state with a retry button', async () => {
    mockedGetArchiveData.mockRejectedValue(new Error('archive down'));

    render(<HistoryTab {...baseProps('2026-12-20')} />);

    await waitFor(() => screen.getByText('Failed to load history data. Please try again.'));
    expect(screen.getByRole('button', { name: 'Try Again' })).toBeDefined();
  });

  // Item 6: a cache hit must not leave `loading` true and must not refetch.
  it('serves a cached range from the module cache without refetching or a loading flash', async () => {
    mockedGetArchiveData.mockResolvedValue(archiveResponse());
    const { container } = render(<HistoryTab {...baseProps('2026-12-23')} />);

    await waitFor(() => expect(container.querySelector('svg[viewBox="0 0 680 300"]')).not.toBeNull());
    expect(mockedGetArchiveData).toHaveBeenCalledTimes(1);

    // Remount: same range → module cache hit, data renders synchronously from
    // the cache with no refetch and no loading state.
    await act(async () => {
      render(<HistoryTab {...baseProps('2026-12-23')} />);
    });
    expect(container.querySelector('svg[viewBox="0 0 680 300"]')).not.toBeNull();
    expect(screen.queryByText(t.loading)).toBeNull();
    expect(mockedGetArchiveData).toHaveBeenCalledTimes(1);
  });

  // Item 7: Last 12 Months must cover exactly 12 calendar months, not 13.
  it('Last 12 Months spans exactly 12 calendar months', async () => {
    mockedGetArchiveData.mockResolvedValue(archiveResponse());
    render(<HistoryTab {...baseProps('2026-12-24')} />);
    await waitFor(() => expect(mockedGetArchiveData).toHaveBeenCalled());

    fireEvent.click(screen.getByRole('button', { name: 'Last 12 months' }));
    await waitFor(() => expect(mockedGetArchiveData).toHaveBeenCalledTimes(2));

    const lastCall = mockedGetArchiveData.mock.calls.at(-1)!;
    expect(lastCall.slice(0, 2)).toEqual([37.3382, -121.8863]);
    expect(lastCall[2]).toBe('2026-01-01');
    expect(lastCall[3]).toBe('2026-12-19'); // end = today-5, mid-month → 12 months Jan..Dec
  });

  // Item 7: monthly aggregation preserves nulls for empty measurement arrays.
  it('keeps all-null months null in monthly aggregation (no invented 0°C point)', async () => {
    const janDays = Array.from({ length: 30 }, (_, i) => `2026-01-${String(i + 1).padStart(2, '0')}`);
    const febDays = Array.from({ length: 28 }, (_, i) => `2026-02-${String(i + 1).padStart(2, '0')}`);
    const janHighs = Array.from({ length: 30 }, (_, i) => 10 + (i % 5));
    const nulls = Array.from({ length: 28 }, () => null);

    mockedGetArchiveData.mockResolvedValue(
      archiveResponse(
        {
          temperature_2m_max: [...janHighs, ...nulls],
          temperature_2m_mean: [...janHighs.map((h) => h - 2), ...nulls],
          temperature_2m_min: [...janHighs.map((h) => h - 5), ...nulls],
          relative_humidity_2m_mean: nulls,
          precipitation_sum: nulls,
          wind_speed_10m_max: nulls,
        },
        [...janDays, ...febDays]
      )
    );

    const { container } = render(<HistoryTab {...baseProps('2026-12-25')} />);
    // Wait for the default range to load so the preset chips are on screen.
    await waitFor(() => expect(container.querySelector('svg[viewBox="0 0 680 300"]')).not.toBeNull());
    fireEvent.click(screen.getByRole('button', { name: 'Custom range' }));
    fireEvent.change(screen.getByLabelText('Start date'), { target: { value: '2026-01-01' } });
    fireEvent.change(screen.getByLabelText('End date'), { target: { value: '2026-07-01' } });
    fireEvent.click(screen.getByRole('button', { name: 'Load' }));

    await waitFor(() => expect(screen.queryByText('Jan 26')).not.toBeNull());

    // 181 days > 180 → monthly aggregation: chart labels are month-year
    // ('Jan 26', 'Feb 26'), not month-day ('Jan 1', 'Feb 1'). February has no
    // temperatures, so its aggregates stay null and the chart axis must not
    // invent a 0°C point (the bug made mean() of an empty array return 0).
    expect(screen.queryByText('0°C')).toBeNull();
    expect(screen.queryByText('Feb 26')).not.toBeNull();
  });
});
