import type { WeatherData } from '../services/weatherService';
import { getWeatherIcon, getWeatherDescription } from '../services/weatherService';
import type { Translations, Language } from '../i18n/translations';

interface DailyForecastProps {
  data: WeatherData;
  t: Translations['forecast']['daily'];
  tDays: Translations['days'];
  lang: Language;
  temperatureUnit: 'celsius' | 'fahrenheit';
}

export const DailyForecast = ({ data, t, tDays, lang, temperatureUnit }: DailyForecastProps) => {
  const { daily } = data;
  
  const forecast = daily.time.map((time, index) => ({
    date: time,
    maxTemp: daily.temperature_2m_max[index],
    minTemp: daily.temperature_2m_min[index],
    precipitation: daily.precipitation_sum[index],
    weatherCode: daily.weather_code[index],
    sunrise: daily.sunrise[index],
    sunset: daily.sunset[index],
  }));

  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    const today = new Date();
    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);
    
    if (date.toDateString() === today.toDateString()) {
      return tDays.today;
    } else if (date.toDateString() === tomorrow.toDateString()) {
      return tDays.tomorrow;
    }
    
    return date.toLocaleDateString(lang === 'zh' ? 'zh-CN' : 'en-US', { weekday: 'short', month: 'short', day: 'numeric' });
  };

  const formatTime = (timeString: string) => {
    return new Date(timeString).toLocaleTimeString(lang === 'zh' ? 'zh-CN' : 'en-US', {
      hour: 'numeric',
      minute: '2-digit',
    });
  };

  return (
    <div className="glass-card p-6">
      <h3 className="text-white text-2xl font-semibold mb-4">{t}</h3>
      
      <div className="space-y-3">
        {forecast.map((day, index) => (
          <div
            key={index}
            className="flex items-center justify-between p-4 bg-white/5 rounded-xl backdrop-blur-sm hover:bg-white/10 transition-all duration-300 hover:scale-[1.02]"
          >
            <div className="flex items-center gap-4 flex-1">
              <div className="text-white font-medium w-32">
                {formatDate(day.date)}
              </div>
              
              <div className="flex items-center gap-3">
                <span className="text-4xl" role="img" aria-label="weather icon">
                  {getWeatherIcon(day.weatherCode)}
                </span>
                <span className="text-white/80 text-sm hidden md:block">
                  {getWeatherDescription(day.weatherCode, lang)}
                </span>
              </div>
            </div>

            <div className="flex items-center gap-6">
              <div className="text-blue-200 text-sm flex items-center gap-1">
                <span>💧</span>
                <span>{day.precipitation.toFixed(1)} mm</span>
              </div>
              
              <div className="flex items-center gap-2">
                <div className="text-white font-semibold text-lg">
                  {Math.round(day.maxTemp)}°{temperatureUnit === 'fahrenheit' ? 'F' : 'C'}
                </div>
                <div className="text-white/50 text-lg">
                  {Math.round(day.minTemp)}°{temperatureUnit === 'fahrenheit' ? 'F' : 'C'}
                </div>
              </div>

              <div className="hidden lg:flex items-center gap-3 text-sm text-white/60">
                <div className="flex items-center gap-1">
                  <span>🌅</span>
                  <span>{formatTime(day.sunrise)}</span>
                </div>
                <div className="flex items-center gap-1">
                  <span>🌇</span>
                  <span>{formatTime(day.sunset)}</span>
                </div>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
