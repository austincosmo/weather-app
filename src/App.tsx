import { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import type { TemperatureUnit, WeatherData, LocationData } from './services/weatherService';
import { getCurrentLocation, getWeatherData, getAirQualityData, getWeatherDescription, getAQICategory } from './services/weatherService';
import { convertTemp, convertWind } from './utils/units';
import { storage, isValidCoordinate } from './utils/storage';
import { HourlyForecast } from './components/HourlyForecast';
import { DailyForecast } from './components/DailyForecast';
import { Loading } from './components/Loading';
import { ErrorDisplay } from './components/ErrorDisplay';
import { LocationSearch } from './components/LocationSearch';
import { WeatherIcon } from './components/WeatherIcon';
import { CityPhoto } from './components/CityPhoto';
import { TabBar } from './components/Tabs/TabBar';
import { PastTenDays } from './components/Tabs/PastTenDays';
import { HistoryTab } from './components/Tabs/HistoryTab';
import type { TabId } from './components/Tabs/TabBar';
import { translations } from './i18n/translations';
import type { Language, Translations } from './i18n/translations';
import { parseUrlParams } from './utils/urlParams';
import { bgCondition, weatherOverlay } from './domain/weatherCodes';

const DEFAULT_LOCATION: LocationData = { latitude: 37.3382, longitude: -121.8863 };
const STORAGE_KEYS = { location: 'weather-location', language: 'weather-language', unit: 'weather-temperature-unit' };

interface SelectedLocation {
  latitude: number;
  longitude: number;
  name: string | null;
}

const getStoredLocation = (): SelectedLocation => {
  try {
    const location = storage.get<SelectedLocation | null>(STORAGE_KEYS.location, null);
    if (
      location &&
      isValidCoordinate(location.latitude, location.longitude) &&
      (typeof location.name === 'string' || location.name === null)
    )
      return location;
  } catch { /* Use the default location when storage is unavailable or invalid. */ }
  return { ...DEFAULT_LOCATION, name: null };
};

const updateUrl = (location: SelectedLocation, lang: Language, unit: TemperatureUnit) => {
  const params = new URLSearchParams();
  // Round to 2 decimals in the URL only; full precision stays in state/storage.
  params.set('lat', location.latitude.toFixed(2));
  params.set('lon', location.longitude.toFixed(2));
  if (location.name) params.set('city', location.name);
  params.set('lang', lang);
  params.set('unit', unit);
  const newUrl = `${window.location.pathname}?${params.toString()}`;
  window.history.replaceState({}, '', newUrl);
};


function App() {
  const urlParams = useMemo(() => parseUrlParams(), []);
  const initialLocation: SelectedLocation = useMemo(() => {
    if (urlParams.lat !== undefined && urlParams.lon !== undefined && Number.isFinite(urlParams.lat) && Number.isFinite(urlParams.lon)) {
      return { latitude: urlParams.lat, longitude: urlParams.lon, name: urlParams.city ?? null };
    }
    return getStoredLocation();
  }, [urlParams]);

  const [weatherData, setWeatherData] = useState<WeatherData | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [fetching, setFetching] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [locationError, setLocationError] = useState<string | null>(null);
  const [errorDismissed, setErrorDismissed] = useState(false);
  // Committed display location: the city/coords whose weather is currently
  // shown. Only updated on a successful fetch, so a failed city change never
  // relabels previous weather (no "Paris heading + Beijing data").
  const [location, setLocation] = useState<SelectedLocation>(initialLocation);
  // Each selection creates a new request, including a retry of the same city.
  const [fetchCoords, setFetchCoords] = useState<SelectedLocation>(initialLocation);
  const [lang, setLang] = useState<Language>(() => urlParams.lang ?? ((storage.get(STORAGE_KEYS.language, 'en') as string) === 'zh' ? 'zh' : 'en'));
  // Reflect the UI language on the document element (en/zh) for i18n and CSS.
  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);
  const [temperatureUnit, setTemperatureUnit] = useState<TemperatureUnit>(() => urlParams.unit ?? ((storage.get(STORAGE_KEYS.unit, 'celsius') as string) === 'fahrenheit' ? 'fahrenheit' : 'celsius'));
  const [activeTab, setActiveTab] = useState<TabId>('forecast');
  const [updateAvailable, setUpdateAvailable] = useState(false);
  const city = location.name ?? (lang === 'zh' ? '圣何塞' : 'San Jose');
  const [photoShown, setPhotoShown] = useState(true);
  const [copiedAt, setCopiedAt] = useState<number | null>(null);
  // Respect prefers-reduced-motion: the CSS media query cannot override the
  // inline `animation` style, so gate it here too. Listen live so the UI
  // updates when the user toggles reduce motion without reloading.
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(() => {
    if (typeof matchMedia === 'undefined') return false;
    return Boolean(matchMedia('(prefers-reduced-motion: reduce)').matches);
  });
  useEffect(() => {
    if (typeof matchMedia === 'undefined') return;
    const mql = matchMedia('(prefers-reduced-motion: reduce)');
    const handler = () => setPrefersReducedMotion(mql.matches);
    mql.addEventListener('change', handler);
    return () => mql.removeEventListener('change', handler);
  }, []);

  // Format a location-local ISO time (HH:mm) without applying the browser's
  // timezone offset via new Date(...).toLocaleTimeString.
  const formatApiTime = (timeString: string) => {
    const match = /T(\d{2}):(\d{2})/.exec(timeString);
    if (!match) return timeString;
    const hour = Number(match[1]);
    const minute = Number(match[2]);
    if (lang === 'zh') return `${hour}:${String(minute).padStart(2, '0')}`;
    return `${hour % 12 || 12}:${String(minute).padStart(2, '0')} ${hour >= 12 ? 'PM' : 'AM'}`;
  };

  // Convert a stored Celsius temperature for display in the selected unit.
  const displayTemp = (c: number | null | undefined) => {
    if (c === null || c === undefined) return '--';
    return Math.round(convertTemp(c, temperatureUnit) as number);
  };
  const displayWind = (kmh: number | null | undefined) => {
    if (kmh === null || kmh === undefined) return '--';
    return Math.round(convertWind(kmh, temperatureUnit) as number);
  };
  const precipSymbol = temperatureUnit === 'fahrenheit' ? ' in' : ' mm';

  // Clear the inline "copied" feedback after 2 seconds.
  useEffect(() => {
    if (!copiedAt) return;
    const timer = setTimeout(() => setCopiedAt(null), 2000);
    return () => clearTimeout(timer);
  }, [copiedAt]);

  // Recompute staleness periodically so the "stale data" badge appears about
  // 30 minutes after the observation even if the page is left open.
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 60 * 1000);
    return () => clearInterval(timer);
  }, []);

  const t: Translations = translations[lang];
  const fetchFailedMessage = useRef(t.errors.fetchFailed);
  fetchFailedMessage.current = t.errors.fetchFailed;

  const bgClass = weatherData?.current ? bgCondition(weatherData.current.weather_code, weatherData.current.is_day) : 'bg-clear-day';
  const overlay = weatherData?.current ? weatherOverlay(weatherData.current.weather_code) : 'none';
  const isClearNight = weatherData?.current ? weatherData.current.weather_code === 0 && weatherData.current.is_day === 0 : false;

  // Request-id / AbortController guard: only the most recent fetch may update
  // state. New location/unit changes abort in-flight requests, and stale
  // responses are ignored.
  const requestIdRef = useRef(0);
  const abortRef = useRef<AbortController | null>(null);
  // Tracks whether we have ever successfully loaded data, so a city/unit change
  // shows a loading indicator without blanking old data (no need to read
  // weatherData here, which would break the callback's dependency array).
  const loadedRef = useRef(false);

  const fetchWeather = useCallback(async (latitude: number, longitude: number, name: string | null, isRefresh = false) => {
    // Abort any in-flight request for the previous location.
    if (abortRef.current) abortRef.current.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    const requestId = ++requestIdRef.current;

    const initialLoad = !loadedRef.current;
    if (isRefresh) {
      setRefreshing(true);
    } else if (!initialLoad) {
      setFetching(true);
    } else {
      setLoading(true);
    }
    setError(null);
    setErrorDismissed(false);

    try {
      // Always fetch metric; temperatureUnit is converted at render (B2-04).
      // Unit toggles must not refetch.
      const data = await getWeatherData(latitude, longitude, undefined, controller.signal);
      // Ignore stale responses (a newer request started while this was in flight).
      if (requestId !== requestIdRef.current) return;
      loadedRef.current = true;
      setWeatherData(data);
      // AQI loads independently; forecast renders without waiting for it.
      void getAirQualityData(latitude, longitude, controller.signal).then((aqi) => {
        if (!aqi || requestId !== requestIdRef.current) return;
        setWeatherData((prev) =>
          prev ? { ...prev, current: { ...prev.current, us_aqi: aqi.us_aqi, pm2_5: aqi.pm2_5 } } : prev
        );
      });
      setError(null);
      // Commit the display location only after a successful fetch, so a failed
      // city change never relabels previous weather (no "Paris heading +
      // Beijing data").
      setLocation({ latitude, longitude, name });
    } catch {
      if (requestId !== requestIdRef.current) return;
      if (controller.signal.aborted) return;
      // Keep old data + show banner on failure.
      setError(fetchFailedMessage.current);
    } finally {
      if (requestId === requestIdRef.current) {
        setLoading(false);
        setRefreshing(false);
        setFetching(false);
      }
    }
  }, []);

  useEffect(() => {
    fetchWeather(fetchCoords.latitude, fetchCoords.longitude, fetchCoords.name);
  }, [fetchWeather, fetchCoords]);

  // Retry the requested city even while the last successful city is on screen.
  const handleRefresh = useCallback(() => fetchWeather(fetchCoords.latitude, fetchCoords.longitude, fetchCoords.name, true), [
    fetchWeather,
    fetchCoords,
  ]);

  // Auto-dismiss the location error banner after ~8 seconds; manual dismissal remains available.
  useEffect(() => {
    if (!locationError) return;
    const timer = setTimeout(() => setLocationError(null), 8000);
    return () => clearTimeout(timer);
  }, [locationError]);

  // Persist location/language/unit and keep the URL in sync (single effect).
  useEffect(() => {
    storage.set(STORAGE_KEYS.location, location);
    storage.set(STORAGE_KEYS.language, lang);
    storage.set(STORAGE_KEYS.unit, temperatureUnit);
    updateUrl(location, lang, temperatureUnit);
  }, [location, lang, temperatureUnit]);

  // Service worker updates: a new worker taking over only auto-reloads when the
  // tab is hidden or no input is focused (so in-progress input isn't dropped);
  // otherwise an update banner is shown the user can trigger reload from.
  const isReloadingRef = useRef(false);
  // Guard the Service Worker API: browsers without it (or jsdom/test envs)
  // must not crash rendering on `navigator.serviceWorker.controller`.
  const hadControllerRef = useRef(Boolean(navigator.serviceWorker?.controller));

  const installUpdate = useCallback(() => {
    isReloadingRef.current = true;
    window.location.reload();
  }, []);

  useEffect(() => {
    const worker = navigator.serviceWorker;
    if (!import.meta.env.PROD || !worker) return;

    const updateServiceWorker = async () => {
      try {
        // sw.js is an ES module (it exports functions shared with tests), so it
        // must be registered as a module worker.
        const registration = await worker.register('/sw.js', {
          updateViaCache: 'none',
          type: 'module',
        });
        await registration.update();
      } catch {
        // Service worker registration/update failures are non-fatal.
      }
    };

    const onControllerChange = () => {
      if (isReloadingRef.current || !worker.controller) return;
      if (!hadControllerRef.current) {
        hadControllerRef.current = true;
        return;
      }
      const inputFocused = document.activeElement !== document.body;
      if (document.hidden || !inputFocused) {
        isReloadingRef.current = true;
        window.location.reload();
      } else {
        setUpdateAvailable(true);
      }
    };
    const onVisibilityChange = () => {
      if (document.visibilityState === 'visible') void updateServiceWorker();
    };

    worker.addEventListener('controllerchange', onControllerChange);
    if (document.readyState === 'complete') void updateServiceWorker();
    else window.addEventListener('load', updateServiceWorker);
    document.addEventListener('visibilitychange', onVisibilityChange);
    return () => {
      worker.removeEventListener('controllerchange', onControllerChange);
      window.removeEventListener('load', updateServiceWorker);
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }, []);

  // Regain focus: refetch when the shown observations are stale (>30 min) so a
  // returning visitor never stares at outdated weather. Read Date.now() inside
  // the handler (not from a stale closure) and refresh `now` so the staleness
  // badge stays accurate even if the tab was left open for a long time.
  useEffect(() => {
    const onVisibilityChange = () => {
      if (document.visibilityState !== 'visible' || !weatherData) return;
      const now = Date.now();
      setNow(now);
      const { current } = weatherData;
      const observationTime = new Date(`${current.time}Z`).getTime() - ((weatherData.utc_offset_seconds ?? 0) * 1000);
      if (now - observationTime > 30 * 60 * 1000) void handleRefresh();
    };
    document.addEventListener('visibilitychange', onVisibilityChange);
    return () => document.removeEventListener('visibilitychange', onVisibilityChange);
  }, [weatherData, handleRefresh]);

  const handleLocationSelect = (latitude: number, longitude: number, cityName: string) => {
    setLocationError(null);
    // Target the new coords for the fetch, but don't relabel the committed
    // display location until the fetch succeeds (see fetchWeather success path).
    setFetchCoords({ latitude, longitude, name: cityName });
  };

  const handleCurrentLocation = async () => {
    try {
      setLocationError(null);
      const currentLocation = await getCurrentLocation();
      let name = t.search.myLocation;
      try {
        const response = await fetch(`https://nominatim.openstreetmap.org/reverse?format=json&lat=${currentLocation.latitude}&lon=${currentLocation.longitude}&accept-language=${lang}`);
        if (response.ok) {
          const result = await response.json();
          name = result.address?.city ?? result.address?.town ?? result.address?.village ?? result.display_name?.split(',')[0] ?? name;
        }
      } catch { /* The localized fallback label remains usable. */ }
      handleLocationSelect(currentLocation.latitude, currentLocation.longitude, name);
    } catch {
      setLocationError(t.errors.locationFailed);
    }
  };

  const handleShare = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopiedAt(Date.now());
    } catch {
      // Clipboard unavailable; no alert()/execCommand fallback.
    }
  };

  if (loading && !weatherData) return <Loading t={t.loading} />;
  if (error && !weatherData) return <ErrorDisplay message={error} onRetry={handleRefresh} disabled={refreshing} t={t.errors} />;
  if (!weatherData) return <ErrorDisplay message={t.errors.noData} onRetry={handleRefresh} t={t.errors} />;

  const { current } = weatherData;
  const temperatureSymbol = temperatureUnit === 'fahrenheit' ? 'F' : 'C';
  const todayStr = current.time.slice(0, 10);
  const windUnit = temperatureUnit === 'fahrenheit' ? 'mph' : 'km/h';
  const hasAQI =
    current.us_aqi !== undefined &&
    current.us_aqi !== null &&
    current.pm2_5 !== undefined &&
    current.pm2_5 !== null;

// Precipitation: 1 decimal when under 10, otherwise rounded to a whole number.
// In imperial units, convert mm to inches.
const formatPrecip = (mm: number): string => {
  const value = temperatureUnit === 'fahrenheit' ? mm / 25.4 : mm;
  return value < 10 ? value.toFixed(1) : Math.round(value).toString();
};
  const tempStr = displayTemp(current.temperature_2m);
  const high = displayTemp(weatherData.daily.temperature_2m_max[0]);
  const low = displayTemp(weatherData.daily.temperature_2m_min[0]);

  // Observation time as an absolute UTC instant. current.time is the
  // location's wall-clock time with no zone offset, so apply the observation's
  // actual UTC offset from the API (utc_offset_seconds) instead of the
  // browser's time zone, which may differ from the location's.
  const observationTime = new Date(`${current.time}Z`).getTime() - ((weatherData.utc_offset_seconds ?? 0) * 1000);
  const isStale = now - observationTime > 30 * 60 * 1000;

  return (
    <div className="min-h-screen relative overflow-x-hidden">
      {/* Atmospheric background blobs */}
      <div className="background-blobs">
        <div className="blob w-96 h-96 bg-blue-500 top-[-10%] left-[-10%]"></div>
        <div className="blob w-[70px] h-[70px] bg-purple-500 bottom-[20%] right-[10%] animation-delay-1000"></div>
        <div className="blob w-64 h-64 bg-indigo-500 top-[40%] left-[60%] animation-delay-2000"></div>
      </div>

      {/* Grain/noise texture */}
      <div className="grain" />

      {/* Weather overlays */}
      {overlay === 'rain' && (
        <div className="rain-overlay" aria-hidden="true">
          {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18].map((i) => (
            <div
              key={i}
              className="rain-drop"
              style={{
                left: `${(i * 7) % 100}%`,
                animationDelay: `-${i * 0.5}s`,
                animationDuration: `${0.6 + (i % 5) * 0.2}s`,
                opacity: 0.3 + (i % 3) * 0.1,
              }}
            />
          ))}
        </div>
      )}
      {overlay === 'snow' && (
        <div className="snow-overlay" aria-hidden="true">
          {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map((i) => (
            <div
              key={i}
              className="snow-flake"
              style={{
                left: `${(i * 9) % 100}%`,
                width: `${2 + (i % 3)}px`,
                height: `${2 + (i % 3)}px`,
                animationDelay: `-${i * 0.4}s`,
                animationDuration: `${1.2 + (i % 4) * 0.3}s`,
                opacity: 0.5 + (i % 3) * 0.1,
              }}
            />
          ))}
        </div>
      )}

      {/* Stars for clear night */}
      {isClearNight && (
        <div className="stars" aria-hidden="true">
          {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15].map((i) => (
            <div
              key={i}
              className="star"
              style={{
                left: `${(i * 13) % 100}%`,
                top: `${(i * 17) % 100}%`,
                width: `${1 + (i % 3)}px`,
                height: `${1 + (i % 3)}px`,
                opacity: 0.4 + (i % 3) * 0.15,
                ...(prefersReducedMotion
                  ? {}
                  : { animation: `twinkle ${2 + (i % 4)}s ease-in-out infinite` }),
              }}
            />
          ))}
        </div>
      )}

      <div className={`relative z-10 min-h-screen p-4 sm:p-6 lg:p-8 pb-[env(safe-area-inset-bottom)] pt-[env(safe-area-inset-top)] ${bgClass} transition-colors duration-1000`}>
        <div className="max-w-[1100px] mx-auto">

          {/* Top bar */}
          <header className="relative z-50 flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-8">
            <div className="flex w-full sm:w-auto flex-col sm:flex-row gap-3 items-start sm:items-end">
              <LocationSearch
                onLocationSelect={handleLocationSelect}
                onCurrentLocation={handleCurrentLocation}
                t={t.search}
                lang={lang}
              />
            </div>
            <div className="flex items-center gap-3">
              <div className="segmented-control" role="group" aria-label={t.header.temperatureUnit}>
                {(['celsius', 'fahrenheit'] as const).map((unit) => (
                  <button
                    key={unit}
                    onClick={() => setTemperatureUnit(unit)}
                    aria-pressed={temperatureUnit === unit}
                    className={`segment-btn ${temperatureUnit === unit ? 'bg-white/30 text-white shadow-sm' : 'text-white/60 hover:text-white'}`}
                  >
                    °{unit === 'celsius' ? 'C' : 'F'}
                  </button>
                ))}
              </div>
              <div className="segmented-control" role="group" aria-label={t.header.language}>
                {(['en', 'zh'] as const).map((l) => (
                  <button
                    key={l}
                    onClick={() => setLang(l)}
                    aria-pressed={lang === l}
                    className={`segment-btn ${lang === l ? 'bg-white/30 text-white shadow-sm' : 'text-white/60 hover:text-white'}`}
                  >
                    {l === 'en' ? 'EN' : '中文'}
                  </button>
                ))}
              </div>
              <button onClick={handleShare} className="glass-btn w-[44px] h-[44px] flex items-center justify-center" aria-label={t.share.button}>
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8" />
                  <polyline points="16 6 12 2 8 6" />
                  <line x1="12" y1="2" x2="12" y2="15" />
                </svg>
              </button>
              {copiedAt && <span className="text-green-400 text-xs whitespace-nowrap">{t.share.copied}</span>}
              <button onClick={handleRefresh} className="glass-btn w-[44px] h-[44px] flex items-center justify-center" disabled={refreshing} aria-label={t.footer.refresh}>
                {refreshing ? <span className="animate-spin">⟳</span> : '⟳'}
              </button>
            </div>
          </header>

          <main>
            {updateAvailable && (
              <div className="mb-6 rounded-xl bg-amber-500/20 border border-amber-400/50 px-4 py-3 text-white text-sm flex items-center justify-between gap-3 animate-fade-in">
                <span className="flex-1">
                  {lang === 'zh' ? '有新版本，点击重新加载' : 'New version available — click to reload.'}
                </span>
                <button onClick={installUpdate} className="glass-btn px-3 py-1 text-sm font-medium">
                  {lang === 'zh' ? '重新加载' : 'Reload'}
                </button>
              </div>
            )}
            {locationError && (
              <div role="alert" className="mb-6 rounded-3xl bg-red-500/20 px-4 py-3 text-white text-sm flex items-center gap-3">
                <span className="flex-1 text-center">{locationError}</span>
                <button
                  onClick={() => setLocationError(null)}
                  aria-label={t.common.dismiss}
                  className="glass-btn w-[44px] h-[44px] flex items-center justify-center shrink-0"
                >
                  <span aria-hidden="true" className="text-white text-xl leading-none">×</span>
                </button>
              </div>
            )}
            {(error || refreshing || fetching) && weatherData && (!errorDismissed || refreshing || fetching) && (
              <p role="alert" className="mb-6 rounded-3xl bg-yellow-500/20 px-4 py-3 text-yellow-200 text-sm flex items-center justify-between gap-3">
                <span className="flex items-center gap-2 flex-1 text-center">
                  {(refreshing || fetching) && <span className="animate-spin">⟳</span>}
                  {error && !errorDismissed ? error : t.loading.subtitle}
                </span>
                {error && !errorDismissed && (
                  <button
                    onClick={() => setErrorDismissed(true)}
                    aria-label={t.common.dismiss}
                    className="glass-btn w-[44px] h-[44px] flex items-center justify-center shrink-0"
                  >
                    <span aria-hidden="true" className="text-white text-xl leading-none">×</span>
                  </button>
                )}
              </p>
            )}

            {/* Hero row: hero on the left, city photo card on the right (desktop). Stacked on mobile. */}
            <div className={`animate-fade-in stagger-1 mb-10 grid grid-cols-1 items-stretch gap-6 ${photoShown ? 'lg:grid-cols-[1fr_1.1fr]' : 'lg:grid-cols-1'}`}>
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-6 sm:justify-start">
                <div className="flex items-center gap-4 sm:gap-6">
                  <WeatherIcon code={current.weather_code} isDay={current.is_day} size={80} className="stagger-2" />
                  <div className="text-right sm:text-left">
                    <h1 className="text-white/90 text-xl sm:text-2xl font-medium tracking-wide leading-tight">
                      {city}
                    </h1>
                    <div className="text-6xl sm:text-[clamp(88px,18vw,150px)] md:text-[clamp(110px,22vw,180px)] font-light text-white tracking-tighter leading-none">
                      {tempStr}°{temperatureSymbol}
                    </div>
                    <div className="text-white/70 text-lg sm:text-xl mt-1">
                      {getWeatherDescription(current.weather_code, lang)}
                    </div>
                    <div className="text-white/60 text-sm sm:text-base mt-2 flex items-center justify-center sm:justify-start gap-3">
                      <span>{low}°{temperatureSymbol}</span>
                      <span>{high}°{temperatureSymbol}</span>
                    </div>
                    <div className="text-white/50 text-sm mt-2 flex items-center gap-1.5 sm:mt-1">
                      <span>{t.currentWeather.lastUpdated}:</span>
                      <span className="text-white/70">{formatApiTime(current.time)}</span>
                      {isStale && (
                        <span className="text-yellow-400 text-xs sm:text-sm" aria-label={t.errors.staleData}>
                          {t.errors.staleData}
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              </div>
              <CityPhoto key={city} city={city} credit={t.common.photoCredit} onShownChange={setPhotoShown} />
            </div>

            <div className="mb-10 animate-fade-in stagger-3">
            {/* Current-conditions detail panel — always visible above the tab bar, on all tabs */}
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8 animate-fade-in stagger-3">
                  <BentoTile label={t.currentWeather.feelsLike} value={displayTemp(current.apparent_temperature)} unit={`°${temperatureSymbol}`} sub={`${t.currentWeather.actual} ${displayTemp(current.temperature_2m)}°${temperatureSymbol}`} />
                  <BentoTile label={t.currentWeather.humidity} value={current.relative_humidity_2m} unit="%" sub={current.dew_point_2m !== undefined ? `${t.currentWeather.dewPoint} ${displayTemp(current.dew_point_2m)}°${temperatureSymbol}` : ''} />
                  <BentoTile label={t.currentWeather.windSpeed} value={displayWind(current.wind_speed_10m)} unit={windUnit} sub={current.wind_gusts_10m !== undefined ? `${t.currentWeather.gusts} ${displayWind(current.wind_gusts_10m)} ${windUnit}` : ''} />
                  <BentoTile label={t.currentWeather.precipitation} value={formatPrecip(current.precipitation)} unit={precipSymbol} sub={`${t.currentWeather.todayTotal} ${formatPrecip(weatherData.daily.precipitation_sum[0] ?? 0)}${precipSymbol}`} />
                  {/* Wind Direction is its own tile: compass label as value, arrow rotated to the direction.
                       When AQI data is unavailable it spans 2 columns so the grid never has an orphan half-row. */}
                  <BentoTile
                    label={t.currentWeather.windDirection}
                    value={getWindDirection(current.wind_direction_10m)}
                    unit=""
                    sub={`${Math.round(current.wind_direction_10m)}°`}
                    arrowDeg={current.wind_direction_10m}
                    wide={!hasAQI}
                  />
                  <BentoTile
                    label={t.uv}
                    value={Math.round(weatherData.daily.uv_index_max[0] ?? 0)}
                    unit=""
                    sub={(() => {
                      const uv = weatherData.daily.uv_index_max[0] ?? 0;
                      const cat = uv < 3 ? ['Low', '低'] : uv < 6 ? ['Moderate', '中等'] : uv < 8 ? ['High', '高'] : uv < 11 ? ['Very High', '很高'] : ['Extreme', '极高'];
                      return lang === 'zh' ? cat[1] : cat[0];
                    })()}
                  />
                  {hasAQI ? (
                    <BentoTile
                      label={t.currentWeather.airQuality}
                      value={current.us_aqi!}
                      unit={' ' + t.currentWeather.aqi}
                      sub={`${getAQICategory(current.us_aqi!, lang).label} · ${t.currentWeather.pm25}: ${current.pm2_5!.toFixed(1)} µg/m³`}
                      subClassName={getAQICategory(current.us_aqi!, lang).color}
                      valueClassName={getAQICategory(current.us_aqi!, lang).color}
                    />
                  ) : null}
                  <div className="glass-card p-5 sm:p-6 animate-fade-in flex flex-col">
                    <div className="text-white/50 text-[10px] uppercase tracking-wider font-medium mb-1.5">
                      {t.sunrise}
                    </div>
                    <div className="text-2xl sm:text-3xl font-light leading-none text-white">
                      {formatApiTime(weatherData.daily.sunrise[0])}
                    </div>
                    <div className="text-white/50 text-[10px] uppercase tracking-wider font-medium mt-3 mb-1.5">
                      {t.sunset}
                    </div>
                    <div className="text-2xl sm:text-3xl font-light leading-none text-white">
                      {formatApiTime(weatherData.daily.sunset[0])}
                    </div>
                  </div>
                </div>

            {/* Tab bar under the detail panel */}
            <div className="mb-8">
              <TabBar activeTab={activeTab} onChange={setActiveTab} t={t.tabs} />
            </div>

            {activeTab === 'forecast' && (
              <>
                <HourlyForecast data={weatherData} t={t.forecast.hourly} temperatureUnit={temperatureUnit} lang={lang} />

                <DailyForecast data={weatherData} t={t.forecast.daily} tDays={t.days} lang={lang} temperatureUnit={temperatureUnit} />
              </>
            )}
            <PastTenDays
              lat={location.latitude}
              lon={location.longitude}
              unit={temperatureUnit}
              lang={lang}
              activeTab={activeTab}
              t={t.past10}
            />
            <HistoryTab
              lat={location.latitude}
              lon={location.longitude}
              unit={temperatureUnit}
              lang={lang}
              activeTab={activeTab}
              today={todayStr}
              city={city}
              t={t.history}
            />
          </div>

          <footer className="text-center mt-12 text-white/60 text-sm">
              <p className="mb-2">
                {t.footer.attribution} <a href="https://open-meteo.com/" target="_blank" rel="noopener noreferrer" className="underline hover:text-white">{t.footer.openMeteo}</a> • {t.footer.geocoding} <a href="https://photon.komoot.io/" target="_blank" rel="noopener noreferrer" className="underline hover:text-white">{t.footer.photon}</a> & <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer" className="underline hover:text-white">{t.footer.openStreetMap}</a>
              </p>
              <button onClick={handleRefresh} className="mt-4 glass-btn px-4 py-2 text-sm font-medium" disabled={refreshing}>
                {refreshing ? (
                  <span className="flex items-center gap-2"><span className="animate-spin">⟳</span> {t.loading.subtitle}</span>
                ) : (
                  t.footer.refresh
                )}
              </button>
            </footer>
          </main>
        </div>
      </div>
    </div>
  );
}

const getWindDirection = (deg: number): string => {
  const directions = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
  return directions[Math.round(deg / 45) % directions.length];
};

interface BentoTileProps {
  label: string;
  value: number | string;
  unit: string;
  sub: string;
  wide?: boolean;
  arrowDeg?: number;
  subClassName?: string;
  valueClassName?: string;
}

const BentoTile = ({ label, value, unit, sub, wide, arrowDeg, subClassName, valueClassName }: BentoTileProps) => {
  const base = 'glass-card p-5 sm:p-6 animate-fade-in';
  const wideCls = wide ? 'sm:col-span-2 lg:col-span-2' : '';
  return (
    <div className={`${base} ${wideCls} flex flex-col`}>
      <div className="text-white/50 text-[10px] uppercase tracking-wider font-medium mb-1.5">
        {label}
      </div>
      <div className="flex items-baseline gap-2">
        <div className={`text-2xl sm:text-3xl font-light leading-none ${valueClassName ?? 'text-white'}`}>
          {value}{unit}
        </div>
        {arrowDeg !== undefined && (
          <div className="ml-1" style={{ transform: `rotate(${arrowDeg}deg)` }} aria-hidden="true">
            ▲
          </div>
        )}
      </div>
      <div className={`text-white/40 text-xs mt-1.5 leading-snug ${subClassName ?? ''}`}>
        {sub}
      </div>
    </div>
  );
};

export default App;
