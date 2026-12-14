import { useState, useEffect, useCallback } from 'react';
import type { WeatherData } from './services/weatherService';
import { getWeatherData } from './services/weatherService';
import { CurrentWeather } from './components/CurrentWeather';
import { HourlyForecast } from './components/HourlyForecast';
import { DailyForecast } from './components/DailyForecast';
import { Loading } from './components/Loading';
import { ErrorDisplay } from './components/ErrorDisplay';
import { LocationSearch } from './components/LocationSearch';
import { translations } from './i18n/translations';
import type { Language } from './i18n/translations';

// Default location: San Jose, CA
const DEFAULT_LOCATION = { latitude: 37.3382, longitude: -121.8863 };

interface SelectedLocation {
  latitude: number;
  longitude: number;
  // null means the default location, whose display name follows the language
  name: string | null;
}

function App() {
  const [weatherData, setWeatherData] = useState<WeatherData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [location, setLocation] = useState<SelectedLocation>({
    ...DEFAULT_LOCATION,
    name: null,
  });
  const [lang, setLang] = useState<Language>('en');

  const t = translations[lang];
  const city = location.name ?? (lang === 'zh' ? '圣何塞' : 'San Jose');

  const fetchWeather = useCallback(async (latitude: number, longitude: number) => {
    try {
      setLoading(true);
      setError(null);

      const data = await getWeatherData(latitude, longitude);
      setWeatherData(data);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Failed to fetch weather data'
      );
    } finally {
      setLoading(false);
    }
  }, []);

  // Load the default location once on startup. Language changes only
  // re-render with the other translations; they never refetch or
  // reset the selected city.
  useEffect(() => {
    fetchWeather(DEFAULT_LOCATION.latitude, DEFAULT_LOCATION.longitude);
  }, [fetchWeather]);

  const handleLocationSelect = (latitude: number, longitude: number, cityName: string) => {
    setLocation({ latitude, longitude, name: cityName });
    fetchWeather(latitude, longitude);
  };

  const handleRefresh = () => {
    fetchWeather(location.latitude, location.longitude);
  };

  if (loading) {
    return <Loading t={t.loading} />;
  }

  if (error) {
    return <ErrorDisplay message={error} onRetry={handleRefresh} t={t.errors} />;
  }

  if (!weatherData) {
    return <ErrorDisplay message={t.errors.noData} onRetry={handleRefresh} t={t.errors} />;
  }

  return (
    <div className="min-h-screen p-4 md:p-8">
      <div className="max-w-7xl mx-auto">
        {/* Language Switcher */}
        <div className="flex justify-end mb-4">
          <div className="flex gap-2 bg-white/10 p-1 rounded-xl backdrop-blur-md">
            <button
              onClick={() => setLang('en')}
              className={`px-3 py-1 rounded-lg text-sm font-semibold transition-all duration-300 ${
                lang === 'en' ? 'bg-white/20 text-white shadow-lg' : 'text-white/60 hover:text-white'
              }`}
            >
              EN
            </button>
            <button
              onClick={() => setLang('zh')}
              className={`px-3 py-1 rounded-lg text-sm font-semibold transition-all duration-300 ${
                lang === 'zh' ? 'bg-white/20 text-white shadow-lg' : 'text-white/60 hover:text-white'
              }`}
            >
              中文
            </button>
          </div>
        </div>

        {/* Header */}
        <header className="text-center mb-8">
          <h1 className="text-5xl md:text-6xl font-bold text-white mb-2 drop-shadow-lg">
            {t.header.title}
          </h1>
          {/* <p className="text-white/80 text-lg">
            {t.header.subtitle}
          </p> */}
        </header>

        {/* Main Content */}
        <main>
          <LocationSearch onLocationSelect={handleLocationSelect} t={t.search} lang={lang} />
          <CurrentWeather data={weatherData} city={city} t={t.currentWeather} lang={lang} />
          <HourlyForecast data={weatherData} t={t.forecast.hourly} />
          <DailyForecast data={weatherData} t={t.forecast.daily} tDays={t.days} lang={lang} />
        </main>

        {/* Footer */}
        <footer className="text-center mt-12 text-white/60 text-sm">
          {/* <p>{t.footer.dataProvider}</p> */}
          <button
            onClick={handleRefresh}
            className="mt-4 px-4 py-2 bg-white/10 hover:bg-white/20 rounded-lg transition-all duration-300 hover:scale-105"
          >
            {t.footer.refresh}
          </button>
        </footer>
      </div>
    </div>
  );
}

export default App;
