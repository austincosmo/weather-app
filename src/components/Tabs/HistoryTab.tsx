import { useCallback, useEffect, useMemo, useState } from 'react';
import type { ArchiveDay } from '../../services/weatherService';
import { getArchiveData, parseArchiveDays } from '../../services/weatherService';
import { addDays, formatCalendarDate, parseCalendarDate } from '../../utils/calendar';
import { convertTemp, convertWind } from '../../utils/units';
import { HistoryChart } from './HistoryChart';
import type { TabId } from './TabBar';
import type { Language } from '../../i18n/translations';

export interface HistoryTabProps {
  lat: number;
  lon: number;
  unit: 'celsius' | 'fahrenheit';
  lang: Language;
  activeTab: TabId;
  today: string; // location-local YYYY-MM-DD
  city: string;
  t: {
    title: string;
    presets: {
      last30: string;
      last90: string;
      last12Months: string;
      sameMonthLastYear: string;
      custom: string;
    };
    startDate: string;
    endDate: string;
    load: string;
    loading: string;
    errorFetch: string;
    coverage: string;
    common: {
      dismiss: string;
    };
    errors: {
      invalidRange: string;
      futureEnd: string;
      startTooEarly: string;
      retry: string;
    };
    summary: {
      title: string;
      avgHigh: string;
      avgLow: string;
      avgHumidity: string;
      avgMean: string;
      maxWind: string;
      rainTotal: string;
      rainyDays: string;
      hottest: string;
      coldest: string;
      hdd: string;
      cdd: string;
      degreeDays: string;
      base: string;
    };
    output: {
      downloadCsv: string;
      downloadJson: string;
      copySummary: string;
      copied: string;
      exportUnits: string;
      metric: string;
      imperial: string;
      source: string;
      range: string;
      on: string;
    };
    legend: {
      meanTemp: string;
      range: string;
      rain: string;
      humidity: string;
    };
  };
}

type PresetId = 'last30' | 'last90' | 'last12months' | 'sameMonthLastYear' | 'custom';

const PRESETS: { id: PresetId; labelKey: keyof HistoryTabProps['t']['presets'] }[] = [
  { id: 'last30', labelKey: 'last30' },
  { id: 'last90', labelKey: 'last90' },
  { id: 'last12months', labelKey: 'last12Months' },
  { id: 'sameMonthLastYear', labelKey: 'sameMonthLastYear' },
  { id: 'custom', labelKey: 'custom' },
];

const unitSymbol = (unit: 'celsius' | 'fahrenheit') => (unit === 'fahrenheit' ? 'F' : 'C');

const mean = (values: number[]) =>
  values.length ? values.reduce((a, b) => a + b, 0) / values.length : 0;

// Mean of a measurement array, or null when the array is empty (all values
// null for that month) — empty months must stay null, not become 0.
const meanOrNull = (values: number[]): number | null => (values.length ? mean(values) : null);

const addMonths = (year: number, month: number, n: number): { year: number; month: number } => {
  const total = year * 12 + (month - 1) + n;
  return { year: Math.floor(total / 12), month: (total % 12 + 12) % 12 + 1 };
};

const daysInMonth = (year: number, month: number) => new Date(year, month, 0).getDate();

const fmtIso = (year: number, month: number, day: number) =>
  `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;

const computePresetRange = (id: PresetId, today: string): { start: string; end: string } => {
  const parsed = parseCalendarDate(today);
  if (!parsed) return { start: today, end: today };
  const { year: y, month: m, day: d } = parsed;
  const todayDate = new Date(y, m - 1, d, 12);

  const shift = (date: Date, n: number) => {
    date.setDate(date.getDate() + n);
    return date;
  };
  const toIso = (date: Date) =>
    `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;

  switch (id) {
    case 'last30': {
      const end = shift(new Date(todayDate), -5);
      const start = shift(new Date(end), -29);
      return { start: toIso(start), end: toIso(end) };
    }
    case 'last90': {
      const end = shift(new Date(todayDate), -5);
      const start = shift(new Date(end), -89);
      return { start: toIso(start), end: toIso(end) };
    }
    case 'last12months': {
      const endDate = shift(new Date(todayDate), -5);
      const monthEnd = new Date(endDate.getFullYear(), endDate.getMonth() + 1, 0);
      const end = monthEnd > endDate ? endDate : monthEnd;
      // 12 calendar months inclusive: start is the first day of the month 11
      // months before end's month (end's month makes the 12th). -12 would
      // touch 13 calendar months when end sits mid-month.
      const { year: sy, month: sm } = addMonths(end.getFullYear(), end.getMonth() + 1, -11);
      return { start: fmtIso(sy, sm, 1), end: toIso(end) };
    }
    case 'sameMonthLastYear': {
      return { start: fmtIso(y - 1, m, 1), end: fmtIso(y - 1, m, daysInMonth(y - 1, m)) };
    }
    case 'custom':
      // Archive lags ~5 days, so the default custom window ends 6 days ago
      // and spans 30 days (start = end - 29), never today..today.
      return computeCustomDefaultRange(today);
  }
};

// Default custom range: end = today-6 days, start = end-29 days.
const computeCustomDefaultRange = (today: string): { start: string; end: string } =>
  ({ start: addDays(addDays(today, -6), -29), end: addDays(today, -6) });

const validateRange = (start: string, end: string, today: string, t: HistoryTabProps['t']): string | null => {
  if (start > end) return t.errors.invalidRange;
  if (end > today) return t.errors.futureEnd;
  if (start < '1940-01-01') return t.errors.startTooEarly;
  return null;
};

// Module-level cache keyed by lat/lon/start/end so re-opening the tab doesn't
// refetch the same archive window.
const archiveCache = new Map<string, { data: ArchiveDay[]; ts: number }>();
const CACHE_TTL = 5 * 60 * 1000; // 5 minutes

const cachedArchive = (key: string): ArchiveDay[] | null => {
  const entry = archiveCache.get(key);
  if (!entry) return null;
  if (Date.now() - entry.ts > CACHE_TTL) {
    archiveCache.delete(key);
    return null;
  }
  return entry.data;
};

export const HistoryTab = ({ lat, lon, unit, lang, activeTab, today, city, t }: HistoryTabProps) => {
  // Hooks run unconditionally; the early return happens below them.
  const symbol = unitSymbol(unit);
  const [exportUnit, setExportUnit] = useState<'metric' | 'imperial'>(
    unit === 'fahrenheit' ? 'imperial' : 'metric'
  );
  useEffect(() => {
    setExportUnit(unit === 'fahrenheit' ? 'imperial' : 'metric');
  }, [unit]);
  const [range, setRange] = useState<{ start: string; end: string } | null>(null);
  const [preset, setPreset] = useState<PresetId | null>(null);
  const [customStart, setCustomStart] = useState('');
  const [customEnd, setCustomEnd] = useState('');
  const [data, setData] = useState<ArchiveDay[] | null>(null);
  // The range + city the current `data` was fetched for. Exports are only
  // allowed when the current selection matches the committed result (B2-01).
  const [committedRange, setCommittedRange] = useState<{ start: string; end: string } | null>(null);
  const [committedCity, setCommittedCity] = useState<string>('');
  const [loadFailed, setLoadFailed] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [validationError, setValidationError] = useState<string | null>(null);
  const [errorDismissed, setErrorDismissed] = useState(false);
  const [showRh, setShowRh] = useState(true);
  const [copiedAt, setCopiedAt] = useState<number | null>(null);

  // Clear the copied feedback after 2 seconds; respects no animation needs (state only).
  useEffect(() => {
    if (!copiedAt) return;
    const timer = setTimeout(() => setCopiedAt(null), 2000);
    return () => clearTimeout(timer);
  }, [copiedAt]);

  // Lazy-load: only when the history tab is open, and only when the range,
  // city, or location changes. Re-opening the tab reuses the cached data.
  useEffect(() => {
    if (activeTab !== 'history') return;
    if (!range) {
      const defaultRange = computePresetRange('last30', today);
      setPreset('last30');
      setRange(defaultRange);
      return;
    }
    // Reset dismissal on each (re)load so a fresh failure can surface.
    setErrorDismissed(false);
    setError(null);
    setValidationError(null);
    // A new range/city selection invalidates the committed result until the
    // new fetch succeeds (B2-01). Disable exports until then.
    setCommittedRange(null);
    setCommittedCity('');
    setLoadFailed(false);

    const cacheKey = `${lat},${lon},${range.start},${range.end}`;
    const cached = cachedArchive(cacheKey);
    if (cached) {
      setData(cached);
      setCommittedRange(range);
      setCommittedCity(city);
      setLoading(false);
      setLoadFailed(false);
      setError(null);
      return;
    }

    let requestId = 0;
    let cancelled = false;
    (async () => {
      setLoading(true);
      try {
        requestId = ++requestId;
        const json = await getArchiveData(lat, lon, range.start, range.end);
        if (cancelled) return;
        const parsed = parseArchiveDays(json);
        archiveCache.set(cacheKey, { data: parsed, ts: Date.now() });
        if (requestId === 1 && !cancelled) {
          setData(parsed);
          setCommittedRange(range);
          setCommittedCity(city);
          setLoadFailed(false);
        }
      } catch {
        if (cancelled) return;
        setError(t.errorFetch);
        setLoadFailed(true);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [activeTab, lat, lon, range, today, t.errorFetch, city]);

  // Prefill custom range inputs with the default custom range when switching to custom.
  useEffect(() => {
    if (preset === 'custom' && !customStart && !customEnd) {
      const def = computeCustomDefaultRange(today);
      setCustomStart(def.start);
      setCustomEnd(def.end);
    }
  }, [preset, customStart, customEnd, today]);

  const selectPreset = useCallback((id: PresetId) => {
    setPreset(id);
    setError(null);
    setValidationError(null);
    // Custom only opens the draft inputs; no fetch happens until the user
    // clicks Load (which calls loadCustom and sets range).
    if (id !== 'custom') {
      setRange(computePresetRange(id, today));
    }
  }, [today]);

  const loadCustom = useCallback(() => {
    setValidationError(null);
    const err = validateRange(customStart, customEnd, today, t);
    if (err) {
      setValidationError(err);
      return;
    }
    // Archive lags ~5 days; the UI allows the selection and the source note
    // explains that recent days may be missing.
    setPreset('custom');
    setRange({ start: customStart, end: customEnd });
    setError(null);
  }, [customStart, customEnd, today, t]);

  const retry = useCallback(() => {
    if (!range) return;
    setErrorDismissed(false);
    setError(null);
    // Bump range to re-trigger the load effect.
    setRange({ start: range.start, end: range.end });
  }, [range]);

  const monthlyAggregate = useCallback((days: ArchiveDay[]): ArchiveDay[] => {
    const groups = new Map<string, ArchiveDay[]>();
    for (const day of days) {
      const key = day.date.slice(0, 7);
      const bucket = groups.get(key);
      if (bucket) bucket.push(day);
      else groups.set(key, [day]);
    }
    return [...groups.entries()].map(([key, ds]) => {
      const nonNullTemps = ds.filter((d) => d.tempMean !== null);
      return {
        date: `${key}-01`,
        tempMax: meanOrNull(ds.filter((d) => d.tempMax !== null).map((d) => d.tempMax!)),
        tempMean: meanOrNull(nonNullTemps.map((d) => d.tempMean!)),
        tempMin: meanOrNull(ds.filter((d) => d.tempMin !== null).map((d) => d.tempMin!)),
        rhMax: meanOrNull(ds.filter((d) => d.rhMax !== null).map((d) => d.rhMax!)),
        rhMean: meanOrNull(ds.filter((d) => d.rhMean !== null).map((d) => d.rhMean!)),
        rhMin: meanOrNull(ds.filter((d) => d.rhMin !== null).map((d) => d.rhMin!)),
        precip:
          ds.filter((d) => d.precip !== null).length > 0
            ? ds.filter((d) => d.precip !== null).reduce((a, d) => a + d.precip!, 0)
            : null,
        windMax: meanOrNull(ds.filter((d) => d.windMax !== null).map((d) => d.windMax!)),
      };
    });
  }, []);

  // Aggregate long custom ranges (>180 days) to monthly points so the chart
  // stays performant (the 12-month preset already aggregates monthly).
  const rangeDays = range
    ? Math.ceil((new Date(range.end).getTime() - new Date(range.start).getTime()) / 86400000)
    : 0;
  const shouldAggregate = preset === 'last12months' || (preset === 'custom' && rangeDays > 180);

  const chartPoints = useMemo(() => {
    if (!data) return [];
    return shouldAggregate ? monthlyAggregate(data) : data;
  }, [data, shouldAggregate, monthlyAggregate]);

  // Custom ranges over 180 days are aggregated monthly just like the
  // 12-month preset, so the chart mode and labels say monthly (month-year).
  const isMonthly = shouldAggregate;

  // Summary statistics (metric raw values, converted for display).
  // Nulls are excluded from averages, extremes, HDD/CDD. When a stat has no
  // valid data at all (entirely unavailable range), it is null so the UI can
  // render "—" instead of 0 (B2-03).
  const summary = useMemo(() => {
    if (!data || data.length === 0) return null;
    const withMax = data.filter((d) => d.tempMax !== null);
    const withMin = data.filter((d) => d.tempMin !== null);
    const withMean = data.filter((d) => d.tempMean !== null);
    const withRh = data.filter((d) => d.rhMean !== null);
    const withWind = data.filter((d) => d.windMax !== null);

    const avgHigh = withMax.length ? mean(withMax.map((d) => d.tempMax!)) : null;
    const avgLow = withMin.length ? mean(withMin.map((d) => d.tempMin!)) : null;
    const avgHumidity = withRh.length ? mean(withRh.map((d) => d.rhMean!)) : null;
    const avgMean = withMean.length ? mean(withMean.map((d) => d.tempMean!)) : null;

    const windiest = withWind.length
      ? withWind.reduce((a, b) => (b.windMax! > a.windMax! ? b : a))
      : null;

    const rainValues = data.filter((d) => d.precip !== null).map((d) => d.precip!);
    const rainTotal = rainValues.length > 0 ? rainValues.reduce((a, b) => a + b, 0) : null;
    const rainyDays = rainValues.length ? rainValues.filter((v) => v > 0).length : null;

    const hottest = withMax.length
      ? withMax.reduce((a, b) => (b.tempMax! > a.tempMax! ? b : a))
      : null;
    const coldest = withMin.length
      ? withMin.reduce((a, b) => (b.tempMin! < a.tempMin! ? b : a))
      : null;

    const meanValues = withMean.map((d) => d.tempMean!);
    const hdd = meanValues.length > 0 ? meanValues.reduce((a, d) => a + Math.max(0, 18 - d), 0) : null;
    const cdd = meanValues.length > 0 ? meanValues.reduce((a, d) => a + Math.max(0, d - 18), 0) : null;

    return { avgHigh, avgLow, avgHumidity, avgMean, windiest, rainTotal, rainyDays, hottest, coldest, hdd, cdd };
  }, [data]);

  // Coverage: how many days have usable data vs total days.
  const coveredDays = useMemo(() => {
    if (!data) return { covered: 0, total: 0 };
    const covered = data.filter((d) => d.tempMax !== null || d.tempMean !== null || d.tempMin !== null).length;
    return { covered, total: data.length };
  }, [data]);

  const formatTemp = (celsius: number | null) =>
    celsius === null ? '—' : `${Math.round(convertTemp(celsius, unit) as number)}°${symbol}`;
  const formatNumber = (value: number) => new Intl.NumberFormat(lang).format(Math.round(value));
  const precipUnit = unit === 'fahrenheit' ? 'in' : 'mm';
  const windUnit = unit === 'fahrenheit' ? 'mph' : 'km/h';
  // Precipitation comes in mm from the archive; show inches in imperial mode.
  const formatPrecip = (mm: number) => {
    const value = unit === 'fahrenheit' ? mm / 25.4 : mm;
    return value < 10 ? value.toFixed(1) : Math.round(value).toString();
  };

  const downloadFile = (content: string, type: string, filename: string) => {
    const blob = new Blob([content], { type });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = filename;
    document.body.appendChild(anchor);
    anchor.click();
    document.body.removeChild(anchor);
    URL.revokeObjectURL(url);
  };

  // Exports are only allowed when the committed result matches the current
  // city/range selection and the last load did not fail (B2-01).
  const canExport = useMemo(() => {
    if (!data?.length) return false;
    if (!committedRange || !range) return false;
    if (committedRange.start !== range.start || committedRange.end !== range.end) return false;
    if (committedCity !== city) return false;
    if (loadFailed || error) return false;
    return true;
  }, [data, committedRange, committedCity, range, city, loadFailed, error]);

  const slug = (value: string) =>
    String(value).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'weather';
  const fileBase = `weather-${slug(city)}-${range?.start ?? ''}-${range?.end ?? ''}`;

  const handleDownloadCsv = useCallback(() => {
    if (!canExport || !data) return;
    const cell = (value: number | null): string => (value === null ? '' : value.toString());
    const imp = exportUnit === 'imperial';
    const headers = imp
      ? ['date', 'temp_max_f', 'temp_mean_f', 'temp_min_f', 'rh_max_pct', 'rh_mean_pct', 'rh_min_pct', 'precip_in', 'wind_max_mph']
      : ['date', 'temp_max_c', 'temp_mean_c', 'temp_min_c', 'rh_max_pct', 'rh_mean_pct', 'rh_min_pct', 'precip_mm', 'wind_max_kmh'];
    const rows = data.map((d) => [
      d.date,
      cell(imp ? (convertTemp(d.tempMax, 'fahrenheit') ?? null) : (d.tempMax ?? null)),
      cell(imp ? (convertTemp(d.tempMean, 'fahrenheit') ?? null) : (d.tempMean ?? null)),
      cell(imp ? (convertTemp(d.tempMin, 'fahrenheit') ?? null) : (d.tempMin ?? null)),
      cell(d.rhMax),
      cell(d.rhMean),
      cell(d.rhMin),
      imp ? cell(d.precip !== null ? d.precip / 25.4 : null) : cell(d.precip),
      imp ? cell(d.windMax !== null ? d.windMax * 0.621371 : null) : cell(d.windMax),
    ].join(','));
    downloadFile([headers.join(','), ...rows].join('\n'), 'text/csv', `${fileBase}.csv`);
  }, [data, fileBase, exportUnit, canExport]);

  const handleDownloadJson = useCallback(() => {
    if (!canExport || !data) return;
    const imp = exportUnit === 'imperial';
    const payload = {
      city,
      unit: imp ? 'imperial (°F, inches, mph)' : 'metric (°C, mm, km/h)',
      start_date: range?.start,
      end_date: range?.end,
      source: 'Open-Meteo archive (ERA5 reanalysis)',
      daily: imp
        ? data.map((d) => ({
            ...d,
            tempMax: d.tempMax !== null ? Number(convertTemp(d.tempMax, 'fahrenheit')!.toFixed(1)) : null,
            tempMean: d.tempMean !== null ? Number(convertTemp(d.tempMean, 'fahrenheit')!.toFixed(1)) : null,
            tempMin: d.tempMin !== null ? Number(convertTemp(d.tempMin, 'fahrenheit')!.toFixed(1)) : null,
            precip: d.precip !== null ? Number((d.precip / 25.4).toFixed(2)) : null,
            windMax: d.windMax !== null ? Number((d.windMax * 0.621371).toFixed(1)) : null,
          }))
        : data,
    };
    downloadFile(JSON.stringify(payload, null, 2), 'application/json', `${fileBase}.json`);
  }, [data, city, range, fileBase, exportUnit, canExport]);

  const handleCopySummary = async () => {
    const s = summary;
    if (!s || !range) return;
    const n = data?.length ?? 0;
    const lines: string[] = [];
    lines.push(t.summary.title);
    lines.push(city);
    lines.push(`${t.output.range}: ${formatCalendarDate(range.start, lang)} – ${formatCalendarDate(range.end, lang)} (${n} days)`);
    lines.push(`${t.summary.avgHigh}: ${formatTemp(s.avgHigh)}`);
    lines.push(`${t.summary.avgLow}: ${formatTemp(s.avgLow)}`);
    lines.push(`${t.summary.avgHumidity}: ${s.avgHumidity === null ? '—' : Math.round(s.avgHumidity)}%`);
    lines.push(`${t.summary.rainTotal}: ${s.rainTotal === null ? '—' : `${formatPrecip(s.rainTotal)} ${precipUnit}`} (${s.rainyDays ?? '—'} ${t.summary.rainyDays})`);
    lines.push(
      `${t.summary.hottest}: ${formatTemp(s.hottest?.tempMax ?? null)} ${t.output.on} ${
        s.hottest ? formatCalendarDate(s.hottest.date, lang) : '--'
      }`
    );
    if (!isMonthly) {
      lines.push(
        `${t.summary.coldest}: ${formatTemp(s.coldest?.tempMin ?? null)} ${t.output.on} ${
          s.coldest ? formatCalendarDate(s.coldest.date, lang) : '--'
        }`
      );
    } else {
      lines.push(`${t.summary.hdd}: ${s.hdd === null ? '—' : formatNumber(s.hdd)} ${t.summary.degreeDays}`);
      lines.push(`${t.summary.cdd}: ${s.cdd === null ? '—' : formatNumber(s.cdd)} ${t.summary.degreeDays}`);
    }
    lines.push('');
    lines.push(t.output.source);
    const text = lines.join('\n');
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      // Clipboard unavailable; no execCommand/alert fallback.
    }
    setCopiedAt(Date.now());
  };

  const renderTile = (label: string, value: React.ReactNode, sub: string, wide?: boolean) => (
    <div className={`glass-card p-5 sm:p-6 flex flex-col ${wide ? 'lg:col-span-2' : ''}`}>
      <div className="text-white/50 text-[10px] uppercase tracking-wider font-medium mb-1.5">{label}</div>
      <div className="text-2xl sm:text-3xl font-light text-white leading-none">{value}</div>
      <div className="text-white/40 text-xs mt-1.5 leading-snug">{sub}</div>
    </div>
  );

  if (activeTab !== 'history') return null;

  // Fetch failure: show an error card with a retry button (not a permanent empty card).
  if (error && !errorDismissed) {
    return (
      <div role="alert" className="glass-card p-6 mb-6 rounded-3xl bg-red-500/20 text-white text-sm flex items-center gap-3 animate-fade-in">
        <span className="flex-1">{error}</span>
        <div className="flex gap-2 shrink-0">
          <button
            onClick={retry}
            aria-label={t.errors.retry}
            className="glass-btn w-[44px] h-[44px] flex items-center justify-center shrink-0"
          >
            <span aria-hidden="true" className="text-white text-xl leading-none">⟳</span>
          </button>
          <button
            onClick={() => setErrorDismissed(true)}
            aria-label={t.common.dismiss}
            className="glass-btn w-[44px] h-[44px] flex items-center justify-center shrink-0"
          >
            <span aria-hidden="true" className="text-white text-xl leading-none">×</span>
          </button>
        </div>
      </div>
    );
  }

  if (!data) {
    return (
      <div className="glass-card p-6 sm:p-8 animate-fade-in">
        <h3 className="text-white text-2xl font-semibold mb-6">{t.title}</h3>
        <p className="text-white/70">{loading ? t.loading : ''}</p>
      </div>
    );
  }

  return (
    <div className="glass-card p-6 sm:p-8 animate-fade-in">
      <h3 className="text-white text-2xl font-semibold mb-6">{t.title}</h3>

      {/* Coverage note when some days are missing data. */}
      {coveredDays.total > 0 && coveredDays.covered < coveredDays.total && (
        <p className="text-white/60 text-sm mb-4">
          {t.coverage.replace('{covered}', String(coveredDays.covered)).replace('{total}', String(coveredDays.total))}
        </p>
      )}

      {/* Preset chips */}
      <div role="group" aria-label={t.title} className="flex flex-wrap gap-2 sm:gap-3 mb-4">
        {PRESETS.map((p) => (
          <button
            key={p.id}
            onClick={() => selectPreset(p.id)}
            aria-pressed={preset === p.id}
            className={`min-h-[44px] flex items-center px-3 py-2 rounded-full border border-white/20 bg-white/10 text-sm font-medium text-white/60 hover:text-white transition-colors duration-200 ${
              preset === p.id ? 'bg-white/30 text-white shadow-sm border-transparent' : ''
            }`}
          >
            {t.presets[p.labelKey]}
          </button>
        ))}
      </div>

      {/* Custom range inputs */}
      {preset === 'custom' && (
        <div className="flex flex-wrap items-end gap-3 sm:gap-4 mb-6">
          <div className="flex flex-col gap-1">
            <label htmlFor="history-start-date" className="text-white/70 text-xs sm:text-sm">
              {t.startDate}
            </label>
            <input
              id="history-start-date"
              type="date"
              value={customStart}
              onChange={(event) => setCustomStart(event.target.value)}
              className="w-40 sm:w-48 bg-white/10 border border-white/20 rounded-xl text-white text-sm px-3 py-2 focus:outline-none focus:ring-2 focus:ring-white/50"
            />
          </div>
          <div className="flex flex-col gap-1">
            <label htmlFor="history-end-date" className="text-white/70 text-xs sm:text-sm">
              {t.endDate}
            </label>
            <input
              id="history-end-date"
              type="date"
              value={customEnd}
              onChange={(event) => setCustomEnd(event.target.value)}
              className="w-40 sm:w-48 bg-white/10 border border-white/20 rounded-xl text-white text-sm px-3 py-2 focus:outline-none focus:ring-2 focus:ring-white/50"
            />
          </div>
          {validationError && (
            <span className="text-red-300 text-xs sm:text-sm self-end whitespace-pre-wrap">{validationError}</span>
          )}
          <button onClick={loadCustom} disabled={loading} className="glass-btn px-4 py-2 text-sm font-medium">
            {t.load}
          </button>
        </div>
      )}

      {/* Chart */}
      <HistoryChart points={chartPoints} unit={unit} lang={lang} mode={isMonthly ? 'monthly' : 'daily'} showRh={showRh} />

      {/* Chart legend (RH line toggles on/off) */}
      <div className="flex flex-wrap gap-5 sm:gap-8 mt-6 mb-8 text-xs sm:text-sm">
        <div className="flex items-center gap-2 text-white/70">
          <svg width="18" height="18" aria-hidden="true">
            <line x1="2" y1="9" x2="16" y2="9" stroke="white" strokeWidth="2.5" strokeLinecap="round" />
          </svg>
          {t.legend.meanTemp}
        </div>
        <div className="flex items-center gap-2 text-white/70">
          <div className="w-12 h-1 rounded-full bg-gradient-to-r from-[#ffd97a] to-[#8fd8f2]" aria-hidden="true" />
          {t.legend.range}
        </div>
        <div className="flex items-center gap-2 text-white/70">
          <div className="w-12 h-1.5 rounded-full bg-[#22d3ee]" style={{ opacity: 0.85 }} aria-hidden="true" />
          {t.legend.rain}
        </div>
        <button
          onClick={() => setShowRh((prev) => !prev)}
          aria-pressed={showRh}
          aria-label={t.legend.humidity}
          className="flex items-center gap-2 text-sm font-medium transition-opacity duration-200"
        >
          <svg width="18" height="18" aria-hidden="true">
            <line x1="2" y1="9" x2="16" y2="9" stroke="#7fe8c9" strokeWidth="2" strokeLinecap="round" strokeDasharray="5 4" />
          </svg>
          <span className={showRh ? 'text-white/70' : 'text-white/40'}>
            {t.legend.humidity}
          </span>
        </button>
      </div>

      {/* Summary tiles */}
      {summary && (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4 mb-6">
          {renderTile(t.summary.avgMean, formatTemp(summary.avgMean), '')}
          {renderTile(t.summary.avgHigh, formatTemp(summary.avgHigh), '')}
          {renderTile(t.summary.avgLow, formatTemp(summary.avgLow), '')}
          {renderTile(
            t.summary.avgHumidity,
            summary.avgHumidity === null ? '--' : `${Math.round(summary.avgHumidity)}%`,
            ''
          )}
          {renderTile(
            t.summary.maxWind,
            summary.windiest
              ? `${Math.round(convertWind(summary.windiest.windMax, unit) ?? 0)} ${windUnit}`
              : '—',
            summary.windiest ? `${t.output.on} ${formatCalendarDate(summary.windiest.date, lang)}` : ''
          )}
          {renderTile(
            t.summary.rainTotal,
            summary.rainTotal === null ? '—' : `${formatPrecip(summary.rainTotal)} ${precipUnit}`,
            `${summary.rainyDays ?? '—'} ${t.summary.rainyDays}`
          )}
          {renderTile(
            t.summary.hottest,
            formatTemp(summary.hottest?.tempMax ?? null),
            `${t.output.on} ${summary.hottest ? formatCalendarDate(summary.hottest.date, lang) : '--'}`
          )}
          {isMonthly ? (
            renderTile(
              `${t.summary.hdd} / ${t.summary.cdd}`,
              summary.hdd === null || summary.cdd === null ? '—' : `${formatNumber(summary.hdd)} · ${formatNumber(summary.cdd)}`,
              `${t.summary.degreeDays} ${t.summary.base}`
            )
          ) : (
            renderTile(
              t.summary.coldest,
              formatTemp(summary.coldest?.tempMin ?? null),
              `${t.output.on} ${summary.coldest ? formatCalendarDate(summary.coldest.date, lang) : '--'}`
            )
          )}
        </div>
      )}

      {/* Output: download / copy */}
      <div className="glass-card p-5 sm:p-6 mb-6">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-3 mr-2">
          <span className="text-white/50 text-xs sm:text-sm">{t.output.exportUnits}</span>
          <div className="segmented-control" role="group" aria-label={t.output.exportUnits}>
            {(['metric', 'imperial'] as const).map((u) => (
              <button
                key={u}
                onClick={() => setExportUnit(u)}
                aria-pressed={exportUnit === u}
                className={`segment-btn min-h-[36px] transition-colors duration-200 ${
                  exportUnit === u ? 'bg-white/30 text-white shadow-sm' : 'text-white/60 hover:text-white'
                }`}
              >
                {u === 'metric' ? t.output.metric : t.output.imperial}
              </button>
            ))}
          </div>
          </div>
          <button onClick={handleDownloadCsv} disabled={loading || !canExport} className="glass-btn px-4 py-2 text-sm font-medium">
            {t.output.downloadCsv}
          </button>
          <button onClick={handleDownloadJson} disabled={loading || !canExport} className="glass-btn px-4 py-2 text-sm font-medium">
            {t.output.downloadJson}
          </button>
          <button onClick={handleCopySummary} disabled={loading || !canExport || !summary} className="glass-btn px-4 py-2 text-sm font-medium">
            {t.output.copySummary}
          </button>
          {copiedAt && <span className="text-green-400 text-xs sm:text-sm self-center">{t.output.copied}</span>}
        </div>
      </div>
    </div>
  );
};
