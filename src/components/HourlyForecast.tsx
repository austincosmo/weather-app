import type { WeatherData } from '../services/weatherService';
import { getWeatherIcon } from '../services/weatherService';
import type { Translations } from '../i18n/translations';

interface HourlyForecastProps {
  data: WeatherData;
  t: Translations['forecast']['hourly'];
  temperatureUnit: 'celsius' | 'fahrenheit';
}

export const HourlyForecast = ({ data, t, temperatureUnit }: HourlyForecastProps) => {
  const { hourly } = data;
  
  // Show next 24 hours
  const next24Hours = hourly.time.slice(0, 24).map((time, index) => ({
    time,
    temperature: hourly.temperature_2m[index],
    precipitation: hourly.precipitation_probability[index],
    weatherCode: hourly.weather_code[index],
  }));

  const formatHour = (timeString: string) => {
    return new Date(timeString).toLocaleTimeString('en-US', {
      hour: 'numeric',
    });
  };

  return (
    <div className="glass-card p-6 mb-6">
      <h3 className="text-white text-2xl font-semibold mb-4">{t}</h3>
      
      <div className="overflow-x-auto pb-4">
        <div className="flex gap-4 min-w-max">
          {next24Hours.map((hour, index) => (
            <div
              key={index}
              className="flex flex-col items-center p-4 bg-white/5 rounded-xl backdrop-blur-sm min-w-[100px] hover:bg-white/10 transition-all duration-300 hover:scale-105"
            >
              <div className="text-white/80 text-sm mb-2">
                {formatHour(hour.time)}
              </div>
              
              <div className="text-4xl mb-2" role="img" aria-label="weather icon">
                {getWeatherIcon(hour.weatherCode)}
              </div>
              
              <div className="text-white text-xl font-semibold mb-2">
                {Math.round(hour.temperature)}°{temperatureUnit === 'fahrenheit' ? 'F' : 'C'}
              </div>
              
              <div className="text-blue-200 text-sm flex items-center gap-1">
                <span>💧</span>
                <span>{hour.precipitation}%</span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
