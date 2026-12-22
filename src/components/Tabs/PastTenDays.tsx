import { useCallback, useEffect, useRef, useState } from 'react';
import type { PastDaysResponse } from '../../services/weatherService';
import { getPastDaysData } from '../../services/weatherService';
import { WeatherIcon } from '../WeatherIcon';
import { getWeatherDescription } from '../../services/weatherService';
import { formatCalendarDate, parseCalendarDate } from '../../utils/calendar';
import type { Language } from '../../i18n/translations';

interface PastTenDaysProps {
  lat: number;
  lon: number;
  unit: 'celsius' | 'fahrenheit';
  lang: Language;
  activeTab: 'forecast' | 'past10' | 'history';
  t: {
    title: string;
    trend: string;
    today: string;
    precip: string;
    loading: string;
    empty: string;
    error: string;
  };
}

const convertTemp = (c: number, unit: 'celsius' | 'fahrenheit') =>
  unit === 'fahrenheit' ? c * 9 / 5 + 32 : c;

const unitSymbol = (unit: 'celsius' | 'fahrenheit') => (unit === 'fahrenheit' ? 'F' : 'C');

// Module-level cache per lat/lon so tab switches don't refetch the same location.
const pastCache = new Map<string, { data: PastDaysResponse; ts: number }>();
const PAST_CACHE_TTL = 5 * 60 * 1000;

const cachedPast = (key: string): PastDaysResponse | null => {
  const entry = pastCache.get(key);
  if (!entry) return null;
  if (Date.now() - entry.ts > PAST_CACHE_TTL) {
    pastCache.delete(key);
    return null;
  }
  return entry.data;
};

// Catmull-Rom spline through evenly spaced points.
const smoothPath = (points: { x: number; y: number }[]): string => {
  const getPoint = (i: number) => points[Math.max(0, Math.min(points.length - 1, i))];
  let path = `M ${points[0].x} ${points[0].y}`;
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = getPoint(i - 1);
    const p1 = getPoint(i);
    const p2 = getPoint(i + 1);
    const p3 = getPoint(i + 2);
    path += ` C ${p1.x + (p2.x - p0.x) / 6} ${p1.y + (p2.y - p0.y) / 6} ${p2.x - (p3.x - p1.x) / 6} ${p2.y - (p3.y - p1.y) / 6} ${p2.x} ${p2.y}`;
  }
  return path;
};

interface TrendPoint {
  date: string;
  maxTemp: number;
  minTemp: number;
}

const TrendChart = ({ points, symbol }: { points: TrendPoint[]; symbol: string }) => {
  const n = points.length;
  if (n === 0) return null;

  const chartWidth = 520;
  const chartHeight = 150;
  const paddingLeft = 44;
  const paddingRight = 24;
  const paddingTop = 16;
  const plotBottom = 110;

  const allTemps = points.flatMap((p) => [p.maxTemp, p.minTemp]);
  const minTemp = Math.min(...allTemps);
  const maxTemp = Math.max(...allTemps);
  const span = maxTemp - minTemp || 1;
  const pad = span * 0.1;
  const tMin = minTemp - pad;
  const tMax = maxTemp + pad;
  const plotHeight = plotBottom - paddingTop;

  const getX = (index: number) => paddingLeft + index * ((chartWidth - paddingLeft - paddingRight) / Math.max(n - 1, 1));
  const getY = (temp: number) => plotBottom - ((temp - tMin) / (tMax - tMin)) * plotHeight;

  const maxPts = points.map((p, i) => ({ x: getX(i), y: getY(p.maxTemp) }));
  const minPts = points.map((p, i) => ({ x: getX(i), y: getY(p.minTemp) }));
  const midY = (plotBottom + paddingTop) / 2;

  return (
    <div className="mb-6">
      <svg
        width="100%"
        height={chartHeight}
        viewBox={`0 0 ${chartWidth} ${chartHeight}`}
        preserveAspectRatio="none"
        className="w-full"
        role="img"
        aria-label="Temperature trend"
      >
        <defs>
          <linearGradient id="trendRangeGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#ffd97a" />
            <stop offset="100%" stopColor="#8fd8f2" />
          </linearGradient>
        </defs>

        <g stroke="white" strokeOpacity="0.08" strokeWidth="1">
          <line x1={paddingLeft} y1={paddingTop} x2={chartWidth - paddingRight} y2={paddingTop} />
          <line x1={paddingLeft} y1={midY} x2={chartWidth - paddingRight} y2={midY} />
          <line x1={paddingLeft} y1={plotBottom} x2={chartWidth - paddingRight} y2={plotBottom} />
        </g>

        <g fontSize="10" fill="white" fillOpacity="0.5" fontFamily="system-ui" textAnchor="end">
          <text x={paddingLeft - 8} y={paddingTop + 4} dominantBaseline="hanging">
            {Math.round(maxTemp)}°{symbol}
          </text>
          <text x={paddingLeft - 8} y={midY + 4} dominantBaseline="middle">
            {Math.round((maxTemp + minTemp) / 2)}°{symbol}
          </text>
          <text x={paddingLeft - 8} y={plotBottom + 4} dominantBaseline="alphabetic">
            {Math.round(minTemp)}°{symbol}
          </text>
        </g>

        {/* High/low range band: max curve left→right then min curve right→left (reversed) so the
             path is one simple, non-self-intersecting region. */}
        <path
          d={`M ${maxPts.map((p) => `${p.x} ${p.y}`).join(' L ')} L ${minPts.slice().reverse().map((p) => `${p.x} ${p.y}`).join(' L ')} Z`}
          fill="url(#trendRangeGrad)"
          stroke="none"
        />
        <path
          d={smoothPath(maxPts)}
          fill="none"
          stroke="#ffd97a"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d={smoothPath(minPts)}
          fill="none"
          stroke="#8fd8f2"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />

        {/* Points */}
        <g>
          {points.map((p, i) => {
            const x = getX(i);
            return (
              <g key={i}>
                <circle cx={x} cy={getY(p.maxTemp)} r={2.5} fill="#ffd97a" stroke="white" strokeWidth={1} />
                <circle cx={x} cy={getY(p.minTemp)} r={2.5} fill="#8fd8f2" stroke="white" strokeWidth={1} />
              </g>
            );
          })}
        </g>

        {/* X-axis date labels */}
        <g fontSize="10" fill="white" fillOpacity="0.5" fontFamily="system-ui" textAnchor="middle">
          {points.map((p, i) => {
            const parsed = parseCalendarDate(p.date);
            const label = parsed ? `${String(parsed.month).padStart(2, '0')}/${String(parsed.day).padStart(2, '0')}` : p.date;
            return (
              <text key={i} x={getX(i)} y={chartHeight - 10} dominantBaseline="alphabetic">
                {label}
              </text>
            );
          })}
        </g>
      </svg>
    </div>
  );
};

export const PastTenDays = ({ lat, lon, unit, lang, activeTab, t }: PastTenDaysProps) => {
  // Hooks run unconditionally; the early return happens below them.
  const [data, setData] = useState<PastDaysResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [errorDismissed, setErrorDismissed] = useState(false);

  // Request-id / AbortController guard: only the most recent load may update
  // state; a tab switch aborts in-flight requests and stale responses are ignored.
  const requestIdRef = useRef(0);
  const abortRef = useRef<AbortController | null>(null);

  const load = useCallback(async () => {
    // Reset dismissal on each load so a fresh failure can surface.
    setErrorDismissed(false);
    setLoading(true);

    if (abortRef.current) abortRef.current.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    const requestId = ++requestIdRef.current;

    const cacheKey = `${lat},${lon}`;
    const cached = cachedPast(cacheKey);
    if (cached) {
      if (requestId !== requestIdRef.current) return;
      setData(cached);
      setLoading(false);
      return;
    }

    try {
      setError(null);
      // Always fetch Celsius from the API and convert once in the component for display.
      // Fetching with `unit` and converting again would double-convert Fahrenheit values.
      const json = await getPastDaysData(lat, lon, 'celsius');
      if (requestId !== requestIdRef.current) return;
      if (controller.signal.aborted) return;
      pastCache.set(cacheKey, { data: json, ts: Date.now() });
      setData(json);
    } catch {
      if (requestId !== requestIdRef.current) return;
      if (controller.signal.aborted) return;
      setError(t.error);
    } finally {
      if (requestId === requestIdRef.current) setLoading(false);
    }
  }, [lat, lon, t.error]);

  useEffect(() => {
    if (activeTab !== 'past10') return;
    load();
  }, [activeTab, load]);

  if (activeTab !== 'past10') return null;

  const symbol = unitSymbol(unit);
  const entries = data
    ? data.daily.time.map((date, index) => ({
        date,
        maxTemp: convertTemp(data.daily.temperature_2m_max[index], unit),
        minTemp: convertTemp(data.daily.temperature_2m_min[index], unit),
        precipitation: data.daily.precipitation_sum[index],
        weatherCode: data.daily.weather_code[index],
      }))
    : [];

  // The final daily entry is today (forecast_days=1). Everything before it is the past.
  const todayEntry = entries.length ? entries[entries.length - 1] : null;
  const pastRows = todayEntry ? entries.filter((e) => e.date < todayEntry.date).slice(0, 10) : [];

  // Include today in the scale min/max so the today bar is never out of range.
  const allPastTemps = pastRows.flatMap((d) => [d.maxTemp, d.minTemp]);
  if (todayEntry) {
    allPastTemps.push(todayEntry.minTemp, todayEntry.maxTemp);
  }
  const pastMin = allPastTemps.length ? Math.min(...allPastTemps) : 0;
  const pastMax = allPastTemps.length ? Math.max(...allPastTemps) : 0;
  const pastSpan = pastMax - pastMin || 1;

  const rangeBar = (minTemp: number, maxTemp: number) => {
    let start = ((minTemp - pastMin) / pastSpan) * 100;
    let end = ((maxTemp - pastMin) / pastSpan) * 100;
    start = Math.min(Math.max(start, 0), 100);
    end = Math.min(Math.max(end, 0), 100);
    if (end < start) end = start;
    let width = end - start;
    // Clamp so marginLeft + width never exceeds 100%.
    if (start + width > 100) width = 100 - start;
    if (width < 0) width = 0;
    return { start, width };
  };

  const trendPoints: TrendPoint[] = [...pastRows];
  if (todayEntry) trendPoints.push(todayEntry);

  const todayBar = todayEntry ? rangeBar(todayEntry.minTemp, todayEntry.maxTemp) : null;

  if (error && !errorDismissed) {
    return (
      <div role="alert" className="glass-card p-6 mb-6 rounded-3xl bg-red-500/20 px-4 py-3 text-white text-sm flex items-center gap-3 animate-fade-in">
        <span className="flex-1 text-center">{error}</span>
        <button
          onClick={() => setErrorDismissed(true)}
          aria-label="Dismiss"
          className="glass-btn w-[44px] h-[44px] flex items-center justify-center shrink-0"
        >
          <span aria-hidden="true" className="text-white text-xl leading-none">×</span>
        </button>
      </div>
    );
  }

  if (!data) {
    return (
      <div className="glass-card p-6 mb-6 animate-fade-in">
        <h3 className="text-white text-2xl font-semibold mb-6">{t.title}</h3>
        <p className="text-white/70">{loading ? t.loading : t.empty}</p>
      </div>
    );
  }

  return (
    <div className="glass-card p-6 sm:p-8 animate-fade-in">
      <h3 className="text-white text-2xl font-semibold mb-6">{t.title}</h3>

      <TrendChart points={trendPoints} symbol={symbol} />

      <div className="space-y-2">
        {pastRows.map((day, index) => {
          const { start, width } = rangeBar(day.minTemp, day.maxTemp);
          return (
            <div
              key={index}
              className="flex items-center justify-between gap-3 px-3 py-3 sm:grid sm:grid-cols-[7.5rem_minmax(0,1fr)_auto_minmax(11rem,18rem)] sm:gap-5 sm:px-4 sm:py-3.5 bg-white/5 rounded-2xl backdrop-blur-sm border border-white/10"
            >
              <div className="flex items-center gap-2 sm:gap-3 min-w-0 min-w-0">
                <div className="text-white font-medium text-sm sm:text-base whitespace-nowrap shrink-0">
                  {formatCalendarDate(day.date, lang)}
                </div>
                <div className="flex items-center gap-2 sm:gap-3 min-w-0">
                  <WeatherIcon code={day.weatherCode} isDay={1} size={26} className="shrink-0" />
                  <span className="text-white/80 text-sm hidden sm:block whitespace-nowrap">
                    {getWeatherDescription(day.weatherCode, lang)}
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-3 sm:contents">
                {day.precipitation > 0 ? (
                  <div className="text-blue-200 text-xs sm:text-sm flex items-center gap-1">
                    <span className="text-current" aria-hidden="true">•</span>
                    <span>{day.precipitation.toFixed(1)} {t.precip}</span>
                  </div>
                ) : (
                  <span className="hidden sm:block" aria-hidden="true" />
                )}

                <div className="flex items-center gap-1.5 sm:gap-2 w-28 sm:w-full">
                  <span className="text-white/50 text-[10px] sm:text-sm text-right w-9 shrink-0">
                    {Math.round(day.minTemp)}°{symbol}
                  </span>
                  <div className="flex-1 h-1.5 rounded-full bg-white/10 overflow-hidden shrink-0 min-w-[20px]">
                    <div
                      className="h-full bg-gradient-to-r from-white via-white to-white drop-shadow-sm"
                      style={{ width: `${Math.max(width, 4)}%`, marginLeft: `${start}%` }}
                    />
                  </div>
                  <span className="text-white font-semibold text-[10px] sm:text-sm text-left w-9 shrink-0">
                    {Math.round(day.maxTemp)}°{symbol}
                  </span>
                </div>
              </div>
            </div>
          );
        })}

        {todayEntry && (
          <div className="flex items-center justify-between gap-3 px-3 py-3 sm:grid sm:grid-cols-[7.5rem_minmax(0,1fr)_auto_minmax(11rem,18rem)] sm:gap-5 sm:px-4 sm:py-3.5 bg-amber-500/10 rounded-2xl backdrop-blur-sm border border-amber-500/40 border-t-2 border-amber-400/90">
            <div className="flex items-center gap-2 sm:gap-3 min-w-0 min-w-0">
              <div className="text-amber-300 font-medium text-sm sm:text-base whitespace-nowrap shrink-0">
                {t.today}
              </div>
              <div className="flex items-center gap-2 sm:gap-3 min-w-0">
                <WeatherIcon code={todayEntry.weatherCode} isDay={1} size={26} className="shrink-0" />
                <span className="text-white/80 text-sm hidden sm:block whitespace-nowrap">
                  {getWeatherDescription(todayEntry.weatherCode, lang)}
                </span>
              </div>
            </div>
            <div className="flex items-center gap-3 sm:contents">
              {todayEntry.precipitation > 0 ? (
                <div className="text-blue-200 text-xs sm:text-sm flex items-center gap-1">
                  <span className="text-current" aria-hidden="true">•</span>
                  <span>{todayEntry.precipitation.toFixed(1)} {t.precip}</span>
                </div>
              ) : (
                <span className="hidden sm:block" aria-hidden="true" />
              )}
              {todayBar && (
                <div className="flex items-center gap-1.5 sm:gap-2 w-28 sm:w-full">
                  <span className="text-amber-200/90 text-[10px] sm:text-sm text-right w-9 shrink-0">
                    {Math.round(todayEntry.minTemp)}°{symbol}
                  </span>
                  <div className="flex-1 h-1.5 rounded-full bg-amber-500/30 overflow-hidden shrink-0 min-w-[20px]">
                    <div
                      className="h-full bg-gradient-to-r from-white via-white to-white drop-shadow-sm"
                      style={{ width: `${Math.max(todayBar.width, 4)}%`, marginLeft: `${todayBar.start}%` }}
                    />
                  </div>
                  <span className="text-amber-300 font-semibold text-[10px] sm:text-sm text-left w-9 shrink-0">
                    {Math.round(todayEntry.maxTemp)}°{symbol}
                  </span>
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {pastRows.length === 0 && !todayEntry && (
        <p className="mt-6 text-white/60 text-sm text-center">{t.empty}</p>
      )}
    </div>
  );
};
