import type { WeatherData } from '../services/weatherService';
import { getWeatherDescription, getWeatherIcon, getAQICategory } from '../services/weatherService';
import type { Translations, Language } from '../i18n/translations';

interface CurrentWeatherProps {
  data: WeatherData;
  city?: string;
  t: Translations['currentWeather'];
  lang: Language;
  temperatureUnit: 'celsius' | 'fahrenheit';
}

export const CurrentWeather = ({ data, city, t, lang, temperatureUnit }: CurrentWeatherProps) => {
  const { current } = data;
  const temperatureSymbol = temperatureUnit === 'fahrenheit' ? 'F' : 'C';
  const windUnit = temperatureUnit === 'fahrenheit' ? 'mph' : 'km/h';
  const directions = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
  const windDirection = directions[Math.round(current.wind_direction_10m / 45) % directions.length];
  
  const formatTime = (timeString: string) => {
    return new Date(timeString).toLocaleTimeString('en-US', {
      hour: 'numeric',
      minute: '2-digit',
    });
  };

  const showAQI = current.us_aqi !== undefined && current.us_aqi !== null;
  const aqiCategory = showAQI ? getAQICategory(current.us_aqi!, lang) : null;

  return (
    <div className="glass-card p-8 mb-6 animate-fade-in">
      <div className="flex flex-col md:flex-row justify-between items-center">
        <div className="text-center md:text-left mb-6 md:mb-0">
          <h2 className="text-white/80 text-xl mb-2">
            {city || `${data.latitude.toFixed(2)}°, ${data.longitude.toFixed(2)}°`}
          </h2>
          <div className="flex items-center justify-center md:justify-start gap-4">
            <span className="text-8xl" role="img" aria-label="weather icon">
              {getWeatherIcon(current.weather_code)}
            </span>
            <div>
              <div className="text-7xl font-bold text-white">
                {Math.round(current.temperature_2m)}°{temperatureSymbol}
              </div>
              <div className="text-white/70 text-lg mt-2">
                {getWeatherDescription(current.weather_code, lang)}
              </div>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-6 text-white">
          <div className="text-center p-4 bg-white/5 rounded-xl backdrop-blur-sm">
            <div className="text-white/60 text-sm mb-1">{t.feelsLike}</div>
            <div className="text-2xl font-semibold">
              {Math.round(current.apparent_temperature)}°{temperatureSymbol}
            </div>
          </div>
          
          <div className="text-center p-4 bg-white/5 rounded-xl backdrop-blur-sm">
            <div className="text-white/60 text-sm mb-1">{t.humidity}</div>
            <div className="text-2xl font-semibold">
              {current.relative_humidity_2m}%
            </div>
          </div>
          
          <div className="text-center p-4 bg-white/5 rounded-xl backdrop-blur-sm">
            <div className="text-white/60 text-sm mb-1">{t.windSpeed}</div>
            <div className="text-2xl font-semibold">
              {Math.round(current.wind_speed_10m)} {windUnit}
            </div>
          </div>

          <div className="text-center p-4 bg-white/5 rounded-xl backdrop-blur-sm">
            <div className="text-white/60 text-sm mb-1">{t.windDirection}</div>
            <div className="text-2xl font-semibold flex items-center justify-center gap-2">
              <span aria-hidden="true" style={{ transform: `rotate(${current.wind_direction_10m}deg)` }}>↑</span>
              <span>{windDirection}</span>
            </div>
          </div>
          
          <div className="text-center p-4 bg-white/5 rounded-xl backdrop-blur-sm">
            <div className="text-white/60 text-sm mb-1">{t.precipitation}</div>
            <div className="text-2xl font-semibold">
              {current.precipitation} mm
            </div>
          </div>
        </div>

        {showAQI && aqiCategory && (
          <div className="mt-6 p-4 bg-white/5 rounded-xl backdrop-blur-sm border border-white/10 animate-slide-up">
            <div className="text-white/60 text-sm mb-2">{t.airQuality}</div>
            <div className="flex flex-wrap items-center justify-center gap-4">
              <div className="flex items-center gap-2">
                <span className="text-white/60 text-sm">{t.aqi}</span>
                <span className={`text-2xl font-bold ${aqiCategory.color}`}>{current.us_aqi}</span>
                <span className={`text-lg font-medium ${aqiCategory.color}`}>{aqiCategory.label}</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-white/60 text-sm">{t.pm25}</span>
                <span className="text-2xl font-bold text-white">{current.pm2_5?.toFixed(1)} µg/m³</span>
              </div>
            </div>
          </div>
        )}
      </div>

      <div className="mt-6 text-white/60 text-sm text-center md:text-left">
        {t.lastUpdated}: {formatTime(current.time)}
      </div>
    </div>
  );
};
