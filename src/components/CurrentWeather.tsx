import type { WeatherData } from '../services/weatherService';
import { getWeatherDescription, getWeatherIcon } from '../services/weatherService';
import type { Translations, Language } from '../i18n/translations';

interface CurrentWeatherProps {
  data: WeatherData;
  city?: string;
  t: Translations['currentWeather'];
  lang: Language;
}

export const CurrentWeather = ({ data, city, t, lang }: CurrentWeatherProps) => {
  const { current } = data;
  
  const formatTime = (timeString: string) => {
    return new Date(timeString).toLocaleTimeString('en-US', {
      hour: 'numeric',
      minute: '2-digit',
    });
  };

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
                {Math.round(current.temperature_2m)}°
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
              {Math.round(current.apparent_temperature)}°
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
              {Math.round(current.wind_speed_10m)} km/h
            </div>
          </div>
          
          <div className="text-center p-4 bg-white/5 rounded-xl backdrop-blur-sm">
            <div className="text-white/60 text-sm mb-1">{t.precipitation}</div>
            <div className="text-2xl font-semibold">
              {current.precipitation} mm
            </div>
          </div>
        </div>
      </div>

      <div className="mt-6 text-white/60 text-sm text-center md:text-left">
        {t.lastUpdated}: {formatTime(current.time)}
      </div>
    </div>
  );
};
