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
    wind_gusts_10m?: number;
    dew_point_2m?: number;
    is_day: number;
    us_aqi?: number;
    pm2_5?: number;
  };
  hourly: {
    time: string[];
    temperature_2m: number[];
    precipitation_probability: number[];
    weather_code: number[];
    is_day: number[];
  };
  daily: {
    time: string[];
    temperature_2m_max: number[];
    temperature_2m_min: number[];
    precipitation_sum: number[];
    weather_code: number[];
    sunrise: string[];
    sunset: string[];
    uv_index_max: number[];
  };
}

export interface LocationData {
  latitude: number;
  longitude: number;
  city?: string;
}

export type TemperatureUnit = 'celsius' | 'fahrenheit';

// The app always fetches metric (Celsius / km/h) from the API and converts at
// render time. This keeps the displayed data bound to the unit it was fetched
// with, so a failed unit switch never relabels old values (21C shown as 21F).
// Unit toggles need no refetch for temperature/wind display.
const METRIC_TEMP_UNIT = 'celsius';
const METRIC_WIND_UNIT = 'kmh';

const WEATHER_API_BASE = 'https://api.open-meteo.com/v1/forecast';
const AIR_QUALITY_API_BASE = 'https://air-quality-api.open-meteo.com/v1/air-quality';
const ARCHIVE_API_BASE = 'https://archive-api.open-meteo.com/v1/archive';

// The forecast endpoint already requests every daily variable the Past 10 Days
// tab needs (weather_code, temperature_2m_max, temperature_2m_min,
// precipitation_sum). past_days=10 appends the 10 days before today.
export interface PastDaysResponse {
  latitude: number;
  longitude: number;
  timezone: string;
  daily: {
    time: string[];
    weather_code: number[];
    temperature_2m_max: number[];
    temperature_2m_min: number[];
    precipitation_sum: number[];
  };
}

export interface ArchiveDay {
  date: string;
  tempMax: number | null;
  tempMean: number | null;
  tempMin: number | null;
  rhMax: number | null;
  rhMean: number | null;
  rhMin: number | null;
  precip: number | null;
  windMax: number | null;
}

export interface ArchiveResponse {
  latitude: number;
  longitude: number;
  timezone: string;
  daily: {
    time: string[];
    temperature_2m_max: number[];
    temperature_2m_mean: number[];
    temperature_2m_min: number[];
    relative_humidity_2m_mean: number[];
    relative_humidity_2m_max: number[];
    relative_humidity_2m_min: number[];
    precipitation_sum: number[];
    wind_speed_10m_max: number[];
  };
}

// Convert a Celsius temperature to the requested unit. Returns null (not 32F)
// when the input is null, so imperial exports never fabricate a freezing value
// from missing data (B2-02).
export const convertTemp = (c: number | null, unit: TemperatureUnit): number | null => {
  if (c === null || c === undefined) return null;
  return unit === 'fahrenheit' ? c * 9 / 5 + 32 : c;
};

// Convert a km/h wind speed to the requested unit. Returns null when the input
// is null.
export const convertWind = (kmh: number | null, unit: TemperatureUnit): number | null => {
  if (kmh === null || kmh === undefined) return null;
  return unit === 'fahrenheit' ? kmh * 0.621371 : kmh;
};

export const getWeatherData = async (
  latitude: number,
  longitude: number,
  // temperatureUnit is accepted for API compatibility but the app always fetches
  // metric (Celsius / km/h) and converts at render time (B2-04).
  _temperatureUnit: TemperatureUnit = 'celsius',
  signal?: AbortSignal
): Promise<WeatherData> => {
  // Always fetch metric; the unit parameter is accepted for API compatibility
  // but conversion happens at render time (B2-04).
  void _temperatureUnit;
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
      'wind_gusts_10m',
      'dew_point_2m',
      'is_day',
    ].join(','),
    hourly: [
      'temperature_2m',
      'precipitation_probability',
      'weather_code',
      'is_day',
    ].join(','),
    daily: [
      'temperature_2m_max',
      'temperature_2m_min',
      'precipitation_sum',
      'weather_code',
      'sunrise',
      'sunset',
      'uv_index_max',
    ].join(','),
    timezone: 'auto',
    forecast_days: '7',
    temperature_unit: METRIC_TEMP_UNIT,
    wind_speed_unit: METRIC_WIND_UNIT,
  });

  const aqiParams = new URLSearchParams({
    latitude: latitude.toString(),
    longitude: longitude.toString(),
    current: ['us_aqi', 'pm2_5'].join(','),
    timezone: 'auto',
  });

  // Forecast + air quality in parallel; AQI failure must not fail the whole load.
  const [weatherResp, aqiResp] = await Promise.allSettled([
    fetch(`${WEATHER_API_BASE}?${params}`, { signal }),
    fetch(`${AIR_QUALITY_API_BASE}?${aqiParams}`, { signal }),
  ]);

  if (weatherResp.status === 'rejected') throw weatherResp.reason;
  const weatherResponse = weatherResp.value;
  if (!weatherResponse.ok) {
    throw new Error('Failed to fetch weather data');
  }

  const weatherData = await weatherResponse.json();

  // AQI failure does not fail the load; AQI tile shows unavailable state.
  if (aqiResp.status === 'fulfilled') {
    const aqiResponse = aqiResp.value;
    if (aqiResponse.ok) {
      const aqiData = await aqiResponse.json();
      weatherData.current.us_aqi = aqiData.current?.us_aqi;
      weatherData.current.pm2_5 = aqiData.current?.pm2_5;
    }
  }

  return weatherData;
};

export const getPastDaysData = async (
  latitude: number,
  longitude: number,
  // Always fetch metric from the API; conversion happens at render time.
  _temperatureUnit: TemperatureUnit = 'celsius'
): Promise<PastDaysResponse> => {
  // Always fetch metric; conversion happens at render time.
  void _temperatureUnit;
  const params = new URLSearchParams({
    latitude: latitude.toString(),
    longitude: longitude.toString(),
    daily: ['weather_code', 'temperature_2m_max', 'temperature_2m_min', 'precipitation_sum'].join(','),
    timezone: 'auto',
    past_days: '10',
    forecast_days: '1',
    temperature_unit: METRIC_TEMP_UNIT,
    wind_speed_unit: METRIC_WIND_UNIT,
  });

  const response = await fetch(`${WEATHER_API_BASE}?${params}`);

  if (!response.ok) {
    throw new Error('Failed to fetch past weather data');
  }

  return (await response.json()) as PastDaysResponse;
};

export const getArchiveData = async (
  latitude: number,
  longitude: number,
  startDate: string,
  endDate: string
): Promise<ArchiveResponse> => {
  const params = new URLSearchParams({
    latitude: latitude.toString(),
    longitude: longitude.toString(),
    start_date: startDate,
    end_date: endDate,
    daily: [
      'temperature_2m_max',
      'temperature_2m_mean',
      'temperature_2m_min',
      'relative_humidity_2m_mean',
      'relative_humidity_2m_max',
      'relative_humidity_2m_min',
      'precipitation_sum',
      'wind_speed_10m_max',
    ].join(','),
    timezone: 'auto',
    models: 'era5',
  });

  const response = await fetch(`${ARCHIVE_API_BASE}?${params}`);

  if (!response.ok) {
    throw new Error('Failed to load history data');
  }

  return (await response.json()) as ArchiveResponse;
};

export const parseArchiveDays = (data: ArchiveResponse): ArchiveDay[] => {
  const { daily } = data;
  const count = daily.time.length;
  const days: ArchiveDay[] = [];
  for (let i = 0; i < count; i++) {
    days.push({
      date: daily.time[i],
      tempMax: daily.temperature_2m_max[i] ?? null,
      tempMean: daily.temperature_2m_mean[i] ?? null,
      tempMin: daily.temperature_2m_min[i] ?? null,
      rhMax: daily.relative_humidity_2m_max[i] ?? null,
      rhMean: daily.relative_humidity_2m_mean[i] ?? null,
      rhMin: daily.relative_humidity_2m_min[i] ?? null,
      precip: daily.precipitation_sum[i] ?? null,
      windMax: daily.wind_speed_10m_max[i] ?? null,
    });
  }
  return days;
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
    56: { en: 'Light freezing drizzle', zh: '冻毛毛雨' },
    57: { en: 'Dense freezing drizzle', zh: '冻浓毛毛雨' },
    61: { en: 'Slight rain', zh: '小雨' },
    63: { en: 'Moderate rain', zh: '中雨' },
    65: { en: 'Heavy rain', zh: '大雨' },
    66: { en: 'Light freezing rain', zh: '冻小雨' },
    67: { en: 'Heavy freezing rain', zh: '冻大雨' },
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

export const getAQICategory = (aqi: number, lang: 'en' | 'zh' = 'en'): { label: string; color: string } => {
  if (aqi <= 50) return { label: lang === 'zh' ? '优' : 'Good', color: 'text-green-400' };
  if (aqi <= 100) return { label: lang === 'zh' ? '良' : 'Moderate', color: 'text-yellow-400' };
  if (aqi <= 150) return { label: lang === 'zh' ? '对敏感人群不健康' : 'Unhealthy for Sensitive Groups', color: 'text-orange-400' };
  if (aqi <= 200) return { label: lang === 'zh' ? '不健康' : 'Unhealthy', color: 'text-red-400' };
  if (aqi <= 300) return { label: lang === 'zh' ? '非常不健康' : 'Very Unhealthy', color: 'text-purple-400' };
  return { label: lang === 'zh' ? '危险' : 'Hazardous', color: 'text-red-600 dark:text-red-400' };
};

export const getBackgroundClass = (weatherCode: number, isDay: number): string => {
  const isDaytime = isDay === 1;
  
  if (weatherCode === 0) {
    return isDaytime ? 'bg-gradient-to-br from-blue-400 via-blue-600 to-indigo-800' : 'bg-gradient-to-br from-indigo-900 via-blue-900 to-slate-900';
  }
  if (weatherCode <= 3) {
    return isDaytime ? 'bg-gradient-to-br from-blue-300 via-blue-500 to-indigo-700' : 'bg-gradient-to-br from-indigo-800 via-blue-800 to-slate-900';
  }
  if (weatherCode <= 48) {
    return isDaytime ? 'bg-gradient-to-br from-slate-400 via-slate-500 to-slate-700' : 'bg-gradient-to-br from-slate-700 via-slate-800 to-slate-900';
  }
  if (weatherCode <= 57 || weatherCode <= 67) {
    return isDaytime ? 'bg-gradient-to-br from-blue-500 via-blue-700 to-indigo-800' : 'bg-gradient-to-br from-indigo-900 via-blue-900 to-slate-900';
  }
  if (weatherCode <= 77) {
    return isDaytime ? 'bg-gradient-to-br from-blue-200 via-blue-400 to-indigo-700' : 'bg-gradient-to-br from-indigo-800 via-blue-700 to-slate-900';
  }
  if (weatherCode <= 82) {
    return isDaytime ? 'bg-gradient-to-br from-blue-500 via-blue-700 to-indigo-800' : 'bg-gradient-to-br from-indigo-900 via-blue-900 to-slate-900';
  }
  if (weatherCode <= 86) {
    return isDaytime ? 'bg-gradient-to-br from-blue-200 via-blue-400 to-indigo-700' : 'bg-gradient-to-br from-indigo-800 via-blue-700 to-slate-900';
  }
  // Thunderstorm
  return isDaytime ? 'bg-gradient-to-br from-purple-500 via-purple-700 to-indigo-900' : 'bg-gradient-to-br from-purple-900 via-indigo-900 to-slate-900';
};
