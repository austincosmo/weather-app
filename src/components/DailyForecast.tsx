import type { WeatherData } from '../services/weatherService';
import { WeatherIcon } from './WeatherIcon';
import { getWeatherDescription } from '../services/weatherService';
import { convertTemp } from '../utils/units';
import { rangeBar } from '../utils/chart';
import { parseCalendarDate, sameCalendarDate } from '../utils/calendar';
import type { Translations, Language } from '../i18n/translations';

interface DailyForecastProps {
  data: WeatherData;
  t: Translations['forecast']['daily'];
  tDays: Translations['days'];
  lang: Language;
  temperatureUnit: 'celsius' | 'fahrenheit';
}

export const DailyForecast = ({ data, t, tDays, lang, temperatureUnit }: DailyForecastProps) => {
  const { daily, current } = data;
  const unitSymbol = temperatureUnit === 'fahrenheit' ? 'F' : 'C';

  // Open-Meteo current.time and daily dates are location-local. The location's
  // current local date is the date part of current.time (daily[0] is the same day).
  const todayDate = parseCalendarDate(current.time.slice(0, 10)) ?? parseCalendarDate(daily.time[0]);

  // Overall week min/max for relative range bar positioning
  const allTemps = [...daily.temperature_2m_max, ...daily.temperature_2m_min];
  const weekMin = Math.min(...allTemps);
  const weekMax = Math.max(...allTemps);

  // Convert stored Celsius temperatures for display in the selected unit.
  const displayTemp = (c: number) => Math.round(convertTemp(c, temperatureUnit) as number);
  const precipUnit = temperatureUnit === 'fahrenheit' ? 'in' : 'mm';
  // Precipitation comes in mm from the API; show inches in imperial mode.
  const formatPrecip = (mm: number) => {
    const value = temperatureUnit === 'fahrenheit' ? mm / 25.4 : mm;
    return value < 10 ? value.toFixed(1) : Math.round(value).toString();
  };

  const forecast = daily.time.map((time, index) => ({
    date: time,
    maxTemp: daily.temperature_2m_max[index],
    minTemp: daily.temperature_2m_min[index],
    precipitation: daily.precipitation_sum[index],
    weatherCode: daily.weather_code[index],
    sunrise: daily.sunrise[index],
    sunset: daily.sunset[index],
    uv: daily.uv_index_max?.[index],
  }));

  const formatDate = (dateString: string) => {
    const date = parseCalendarDate(dateString);
    if (!date) return dateString;

    if (todayDate && sameCalendarDate(date, todayDate)) {
      return tDays.today;
    }

    // Tomorrow = location's local today + 1 calendar day, computed at local noon
    // to avoid midnight/UTC timezone shifts.
    const tomorrow = todayDate ? new Date(todayDate.year, todayDate.month - 1, todayDate.day, 12) : null;
    if (tomorrow) {
      tomorrow.setDate(tomorrow.getDate() + 1);
      const tomorrowDate = { year: tomorrow.getFullYear(), month: tomorrow.getMonth() + 1, day: tomorrow.getDate() };
      if (sameCalendarDate(date, tomorrowDate)) {
        return tDays.tomorrow;
      }
    }

    const displayDate = new Date(date.year, date.month - 1, date.day, 12);
    return displayDate.toLocaleDateString(lang === 'zh' ? 'zh-CN' : 'en-US', {
      weekday: 'short',
      month: 'short',
      day: 'numeric',
    });
  };

  const formatTime = (timeString: string) => {
    // Parse hour/minute straight from the ISO string; never
    // new Date(timeString).toLocaleTimeString, which applies the browser's
    // timezone offset to location-local times.
    const match = /T(\d{2}):(\d{2})/.exec(timeString);
    if (!match) return timeString;
    const hour = Number(match[1]);
    const minute = Number(match[2]);
    if (lang === 'zh') return `${hour}:${String(minute).padStart(2, '0')}`;
    return `${hour % 12 || 12}:${String(minute).padStart(2, '0')} ${hour >= 12 ? 'PM' : 'AM'}`;
  };

  return (
    <div className="glass-card p-6 mb-6 animate-fade-in stagger-5">
      <h3 className="text-white text-2xl font-semibold mb-6">{t}</h3>

      <div className="space-y-2">
        {forecast.map((day, index) => {
          const { start, width } = rangeBar(day.minTemp, day.maxTemp, weekMin, weekMax);
          return (
            <div
              key={index}
              className="flex items-center justify-between gap-3 px-3 py-3 sm:grid sm:grid-cols-[9rem_minmax(0,1fr)_auto_minmax(11rem,18rem)_auto] sm:gap-5 sm:px-4 sm:py-3.5 bg-white/5 rounded-2xl backdrop-blur-sm border border-white/10"
            >
              <div className="flex items-center gap-3 sm:contents">
                <div className="text-white font-medium text-sm sm:text-base whitespace-nowrap shrink-0">
                  {formatDate(day.date)}
                </div>

                <div className="flex items-center gap-2 sm:gap-3 min-w-0">
                  <WeatherIcon code={day.weatherCode} isDay={1} size={26} className="shrink-0" />
                  <span className="text-white/80 text-sm hidden sm:block">
                    {getWeatherDescription(day.weatherCode, lang)}
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-4 sm:contents">
                <div className="text-blue-200 text-xs sm:text-sm flex items-center gap-1">
                  <span className="text-current" aria-hidden="true">•</span>
                  <span>{formatPrecip(day.precipitation)} {precipUnit}</span>
                </div>

                {/* Apple-style temperature range bar */}
                <div className="hidden sm:flex items-center gap-2 w-full">
                  <div className="flex-1 h-1.5 rounded-full bg-white/10 overflow-hidden">
                    <div
                      className="h-full bg-gradient-to-r from-white via-white to-white drop-shadow-sm"
                      style={{ width: `${Math.max(width, 4)}%`, marginLeft: `${start}%` }}
                    />
                  </div>
                  <div className="text-white font-semibold text-sm text-right w-10">
                    {displayTemp(day.maxTemp)}°{unitSymbol}
                  </div>
                  <div className="text-white/50 text-sm text-left w-10">
                    {displayTemp(day.minTemp)}°{unitSymbol}
                  </div>
                </div>

                <div className="flex sm:hidden flex-col items-end gap-0.5">
                  <div className="text-white font-semibold text-sm sm:text-base">
                    {displayTemp(day.maxTemp)}°{unitSymbol}
                  </div>
                  <div className="text-white/50 text-sm">
                    {displayTemp(day.minTemp)}°{unitSymbol}
                  </div>
                </div>

                <div className="hidden lg:flex flex-col items-end gap-1 text-sm text-white/60">
                  <div className="flex items-center gap-1">
                    <span className="text-current" aria-hidden="true">▲</span>
                    <span>{formatTime(day.sunrise)}</span>
                  </div>
                  <div className="flex items-center gap-1">
                    <span className="text-current" aria-hidden="true">▼</span>
                    <span>{formatTime(day.sunset)}</span>
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
