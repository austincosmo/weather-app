import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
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

const archiveResponse = (overrides: Record<string, (number | null)[]> = {}) => {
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
  return {
    latitude: 37.3382,
    longitude: -121.8863,
    timezone: 'America/Los_Angeles',
    daily: { ...base, ...overrides },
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
    // HistoryChart returns null when every temperature is null (no 680x300 chart svg).
    expect(container.querySelector('svg[viewBox="0 0 680 300"]')).toBeNull();
  });

  it('downloads actual CSV content produced by production logic', async () => {
    mockedGetArchiveData.mockResolvedValue(archiveResponse());

    render(<HistoryTab {...baseProps('2026-12-21')} />);

    await waitFor(() => {
      const btn = screen.getByText('Download CSV') as HTMLButtonElement;
      expect(btn.disabled).toBe(false);
    });

    let capturedBlob: Blob | null = null;
    const createObjectURL = vi
      .spyOn(URL, 'createObjectURL')
      .mockImplementation((blob: Blob | MediaSource) => {
        if (blob instanceof Blob) capturedBlob = blob;
        return 'mock-url';
      });

    fireEvent.click(screen.getByText('Download CSV'));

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
});
