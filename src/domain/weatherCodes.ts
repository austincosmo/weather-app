// Shared WMO weather-code classification (Open-Meteo weather_code).
// One source of truth for icons, backgrounds and precipitation overlays.
export type WeatherCondition =
  | 'clear'
  | 'cloudy'
  | 'fog'
  | 'rain'
  | 'snow'
  | 'thunderstorm';

export const classifyWeatherCode = (code: number): WeatherCondition => {
  if (code === 0) return 'clear';
  if (code >= 1 && code <= 3) return 'cloudy';
  if (code === 45 || code === 48) return 'fog';
  // Drizzle 51-57, rain 61-67, rain showers 80-82
  if ((code >= 51 && code <= 57) || (code >= 61 && code <= 67) || (code >= 80 && code <= 82)) return 'rain';
  // Snowfall 71-77, snow showers 85-86
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) return 'snow';
  // Thunderstorm 95, with hail 96/99
  if (code >= 95) return 'thunderstorm';
  return 'cloudy';
};

export const weatherOverlay = (code: number): 'rain' | 'snow' | 'none' => {
  const condition = classifyWeatherCode(code);
  if (condition === 'rain' || condition === 'thunderstorm') return 'rain';
  if (condition === 'snow') return 'snow';
  return 'none';
};

export const bgCondition = (code: number, isDay: number): string => {
  const condition = classifyWeatherCode(code);
  if (condition === 'clear') return isDay === 1 ? 'bg-clear-day' : 'bg-clear-night';
  if (condition === 'cloudy') return 'bg-cloudy';
  if (condition === 'fog') return 'bg-fog';
  if (condition === 'rain') return 'bg-rain';
  if (condition === 'snow') return 'bg-snow';
  return 'bg-thunderstorm';
};
