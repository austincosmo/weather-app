import { useState, useEffect, useCallback, useRef } from 'react';
import type { TemperatureUnit, WeatherData } from './services/weatherService';
import { getCurrentLocation, getWeatherData } from './services/weatherService';
import { CurrentWeather } from './components/CurrentWeather';
import { HourlyForecast } from './components/HourlyForecast';
import { DailyForecast } from './components/DailyForecast';
import { Loading } from './components/Loading';
import { ErrorDisplay } from './components/ErrorDisplay';
import { LocationSearch } from './components/LocationSearch';
import { translations } from './i18n/translations';
import type { Language } from './i18n/translations';

const DEFAULT_LOCATION = { latitude: 37.3382, longitude: -121.8863 };
const STORAGE_KEYS = { location: 'weather-location', language: 'weather-language', unit: 'weather-temperature-unit' };

interface SelectedLocation {
  latitude: number;
  longitude: number;
  name: string | null;
}

const getStoredLocation = (): SelectedLocation => {
  try {
    const saved = localStorage.getItem(STORAGE_KEYS.location);
    if (saved) {
      const location = JSON.parse(saved) as SelectedLocation;
      if (Number.isFinite(location.latitude) && Number.isFinite(location.longitude) && (typeof location.name === 'string' || location.name === null)) return location;
    }
  } catch { /* Use the default location when storage is unavailable or invalid. */ }
  return { ...DEFAULT_LOCATION, name: null };
};

function App() {
  const [weatherData, setWeatherData] = useState<WeatherData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [locationError, setLocationError] = useState<string | null>(null);
  const [location, setLocation] = useState<SelectedLocation>(getStoredLocation);
  const [lang, setLang] = useState<Language>(() => localStorage.getItem(STORAGE_KEYS.language) === 'zh' ? 'zh' : 'en');
  const [temperatureUnit, setTemperatureUnit] = useState<TemperatureUnit>(() => localStorage.getItem(STORAGE_KEYS.unit) === 'fahrenheit' ? 'fahrenheit' : 'celsius');

  const t = translations[lang];
  const fetchFailedMessage = useRef(t.errors.fetchFailed);
  fetchFailedMessage.current = t.errors.fetchFailed;
  const city = location.name ?? (lang === 'zh' ? '圣何塞' : 'San Jose');

  const fetchWeather = useCallback(async (latitude: number, longitude: number, unit: TemperatureUnit) => {
    try {
      setLoading(true);
      setError(null);
      setWeatherData(await getWeatherData(latitude, longitude, unit));
    } catch {
      setError(fetchFailedMessage.current);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchWeather(location.latitude, location.longitude, temperatureUnit);
  }, [fetchWeather, location.latitude, location.longitude, temperatureUnit]);

  useEffect(() => { localStorage.setItem(STORAGE_KEYS.location, JSON.stringify(location)); }, [location]);
  useEffect(() => { localStorage.setItem(STORAGE_KEYS.language, lang); }, [lang]);
  useEffect(() => { localStorage.setItem(STORAGE_KEYS.unit, temperatureUnit); }, [temperatureUnit]);

  const handleLocationSelect = (latitude: number, longitude: number, cityName: string) => {
    setLocationError(null);
    setLocation({ latitude, longitude, name: cityName });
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

  const handleRefresh = () => fetchWeather(location.latitude, location.longitude, temperatureUnit);

  if (loading && !weatherData) return <Loading t={t.loading} />;
  if (error && !weatherData) return <ErrorDisplay message={error} onRetry={handleRefresh} t={t.errors} />;
  if (!weatherData) return <ErrorDisplay message={t.errors.noData} onRetry={handleRefresh} t={t.errors} />;

  return (
    <div className="min-h-screen p-4 md:p-8">
      <div className="max-w-7xl mx-auto">
        <div className="flex justify-end gap-3 mb-4">
          <div className="flex gap-2 bg-white/10 p-1 rounded-xl backdrop-blur-md" aria-label={t.header.temperatureUnit}>
            {(['celsius', 'fahrenheit'] as const).map((unit) => <button key={unit} onClick={() => setTemperatureUnit(unit)} className={`px-3 py-1 rounded-lg text-sm font-semibold transition-all duration-300 ${temperatureUnit === unit ? 'bg-white/20 text-white shadow-lg' : 'text-white/60 hover:text-white'}`}>°{unit === 'celsius' ? 'C' : 'F'}</button>)}
          </div>
          <div className="flex gap-2 bg-white/10 p-1 rounded-xl backdrop-blur-md">
            <button onClick={() => setLang('en')} className={`px-3 py-1 rounded-lg text-sm font-semibold transition-all duration-300 ${lang === 'en' ? 'bg-white/20 text-white shadow-lg' : 'text-white/60 hover:text-white'}`}>EN</button>
            <button onClick={() => setLang('zh')} className={`px-3 py-1 rounded-lg text-sm font-semibold transition-all duration-300 ${lang === 'zh' ? 'bg-white/20 text-white shadow-lg' : 'text-white/60 hover:text-white'}`}>中文</button>
          </div>
        </div>
        <header className="text-center mb-8"><h1 className="text-5xl md:text-6xl font-bold text-white mb-2 drop-shadow-lg">{t.header.title}</h1></header>
        <main>
          <LocationSearch onLocationSelect={handleLocationSelect} onCurrentLocation={handleCurrentLocation} t={t.search} lang={lang} />
          {locationError && <p role="alert" className="mb-6 rounded-xl bg-red-500/20 px-4 py-3 text-center text-white">{locationError}</p>}
          {error && <p role="alert" className="mb-6 rounded-xl bg-red-500/20 px-4 py-3 text-center text-white">{error}</p>}
          <CurrentWeather data={weatherData} city={city} t={t.currentWeather} lang={lang} temperatureUnit={temperatureUnit} />
          <HourlyForecast data={weatherData} t={t.forecast.hourly} temperatureUnit={temperatureUnit} />
          <DailyForecast data={weatherData} t={t.forecast.daily} tDays={t.days} lang={lang} temperatureUnit={temperatureUnit} />
        </main>
        <footer className="text-center mt-12 text-white/60 text-sm"><button onClick={handleRefresh} className="mt-4 px-4 py-2 bg-white/10 hover:bg-white/20 rounded-lg transition-all duration-300 hover:scale-105">{t.footer.refresh}</button></footer>
      </div>
    </div>
  );
}

export default App;
