export interface WeatherData {
  latitude: number;
  longitude: number;
  timezone: string;
  current: {
    time: string;
    temperature_2m: number;
    relative_humidity_2m: number;
    apparent_temperature: number;
    precipitation: number;
    weather_code: number;
    wind_speed_10m: number;
    wind_direction_10m: number;
  };
  hourly: {
    time: string[];
    temperature_2m: number[];
    precipitation_probability: number[];
    weather_code: number[];
  };
  daily: {
    time: string[];
    temperature_2m_max: number[];
    temperature_2m_min: number[];
    precipitation_sum: number[];
    weather_code: number[];
    sunrise: string[];
    sunset: string[];
  };
}

export interface LocationData {
  latitude: number;
  longitude: number;
  city?: string;
}

export type TemperatureUnit = 'celsius' | 'fahrenheit';

const WEATHER_API_BASE = 'https://api.open-meteo.com/v1/forecast';

export const getWeatherData = async (
  latitude: number,
  longitude: number,
  temperatureUnit: TemperatureUnit = 'celsius'
): Promise<WeatherData> => {
  const params = new URLSearchParams({
    latitude: latitude.toString(),
    longitude: longitude.toString(),
    current: [
      'temperature_2m',
      'relative_humidity_2m',
      'apparent_temperature',
      'precipitation',
      'weather_code',
      'wind_speed_10m',
      'wind_direction_10m',
    ].join(','),
    hourly: [
      'temperature_2m',
      'precipitation_probability',
      'weather_code',
    ].join(','),
    daily: [
      'temperature_2m_max',
      'temperature_2m_min',
      'precipitation_sum',
      'weather_code',
      'sunrise',
      'sunset',
    ].join(','),
    timezone: 'auto',
    forecast_days: '7',
    temperature_unit: temperatureUnit,
    wind_speed_unit: temperatureUnit === 'fahrenheit' ? 'mph' : 'kmh',
  });

  const response = await fetch(`${WEATHER_API_BASE}?${params}`);
  
  if (!response.ok) {
    throw new Error('Failed to fetch weather data');
  }

  return response.json();
};

export const getCurrentLocation = (): Promise<LocationData> => {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) {
      reject(new Error('Geolocation is not supported by your browser'));
      return;
    }

    navigator.geolocation.getCurrentPosition(
      (position) => {
        resolve({
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
        });
      },
      (error) => {
        reject(error);
      }
    );
  });
};

// Weather code interpretation based on WMO Weather interpretation codes
export const getWeatherDescription = (code: number, lang: 'en' | 'zh' = 'en'): string => {
  const weatherCodes: { [key: number]: { en: string, zh: string } } = {
    0: { en: 'Clear sky', zh: '晴朗' },
    1: { en: 'Mainly clear', zh: '大部晴朗' },
    2: { en: 'Partly cloudy', zh: '多云' },
    3: { en: 'Overcast', zh: '阴天' },
    45: { en: 'Foggy', zh: '有雾' },
    48: { en: 'Depositing rime fog', zh: '雾凇' },
    51: { en: 'Light drizzle', zh: '毛毛细雨' },
    53: { en: 'Moderate drizzle', zh: '中等细雨' },
    55: { en: 'Dense drizzle', zh: '浓密细雨' },
    61: { en: 'Slight rain', zh: '小雨' },
    63: { en: 'Moderate rain', zh: '中雨' },
    65: { en: 'Heavy rain', zh: '大雨' },
    71: { en: 'Slight snow', zh: '小雪' },
    73: { en: 'Moderate snow', zh: '中雪' },
    75: { en: 'Heavy snow', zh: '大雪' },
    77: { en: 'Snow grains', zh: '雪粒' },
    80: { en: 'Slight rain showers', zh: '阵雨' },
    81: { en: 'Moderate rain showers', zh: '中等阵雨' },
    82: { en: 'Violent rain showers', zh: '强阵雨' },
    85: { en: 'Slight snow showers', zh: '阵雪' },
    86: { en: 'Heavy snow showers', zh: '强阵雪' },
    95: { en: 'Thunderstorm', zh: '雷暴' },
    96: { en: 'Thunderstorm with slight hail', zh: '雷暴伴有小冰雹' },
    99: { en: 'Thunderstorm with heavy hail', zh: '雷暴伴有大冰雹' },
  };

  const weather = weatherCodes[code];
  if (!weather) return lang === 'zh' ? '未知' : 'Unknown';
  return weather[lang];
};

export const getWeatherIcon = (code: number): string => {
  if (code === 0) return '☀️';
  if (code <= 3) return '⛅';
  if (code <= 48) return '🌫️';
  if (code <= 55) return '🌦️';
  if (code <= 65) return '🌧️';
  if (code <= 77) return '❄️';
  if (code <= 82) return '🌧️';
  if (code <= 86) return '🌨️';
  return '⛈️';
};
