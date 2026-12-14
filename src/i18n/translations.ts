export type Language = 'en' | 'zh';

export interface Translations {
  header: {
    title: string;
    subtitle: string;
    temperatureUnit: string;
  };
  search: {
    placeholder: string;
    button: string;
    myLocation: string;
  };
  currentWeather: {
    feelsLike: string;
    humidity: string;
    windSpeed: string;
    windDirection: string;
    precipitation: string;
    lastUpdated: string;
  };
  forecast: {
    hourly: string;
    daily: string;
  };
  footer: {
    dataProvider: string;
    refresh: string;
  };
  errors: {
    cityNotFound: string;
    searchFailed: string;
    locationFailed: string;
    fetchFailed: string;
    noData: string;
    retry: string;
  };
  loading: {
    title: string;
    subtitle: string;
  };
  days: {
    today: string;
    tomorrow: string;
  };
}

export const translations: Record<Language, Translations> = {
  en: {
    header: {
      title: 'Weather Forecast',
      subtitle: 'Powered by Open-Meteo API',
      temperatureUnit: 'Temperature unit',
    },
    search: {
      placeholder: 'Search for a city (e.g., New York, London, Tokyo)...',
      button: '🔍 Search',
      myLocation: '📍 My Location',
    },
    currentWeather: {
      feelsLike: 'Feels Like',
      humidity: 'Humidity',
      windSpeed: 'Wind Speed',
      windDirection: 'Wind Direction',
      precipitation: 'Precipitation',
      lastUpdated: 'Last updated',
    },
    forecast: {
      hourly: 'Hourly Forecast',
      daily: '7-Day Forecast',
    },
    footer: {
      dataProvider: 'Data provided by Open-Meteo.com',
      refresh: '🔄 Refresh Data',
    },
    errors: {
      cityNotFound: 'City not found. Please try another search.',
      searchFailed: 'Failed to search for city. Please try again.',
      locationFailed: 'Unable to get your location. Please check location permissions and try again.',
      fetchFailed: 'Failed to fetch weather data. Please try again.',
      noData: 'No weather data available',
      retry: 'Try Again',
    },
    loading: {
      title: 'Loading Weather Data',
      subtitle: 'Fetching your local forecast...',
    },
    days: {
      today: 'Today',
      tomorrow: 'Tomorrow',
    },
  },
  zh: {
    header: {
      title: '天气预报',
      subtitle: '由 Open-Meteo API 提供支持',
      temperatureUnit: '温度单位',
    },
    search: {
      placeholder: '搜索城市（例如：北京、上海、东京）...',
      button: '🔍 搜索',
      myLocation: '📍 我的位置',
    },
    currentWeather: {
      feelsLike: '体感温度',
      humidity: '湿度',
      windSpeed: '风速',
      windDirection: '风向',
      precipitation: '降水量',
      lastUpdated: '最后更新',
    },
    forecast: {
      hourly: '每小时预报',
      daily: '7天预报',
    },
    footer: {
      dataProvider: '数据由 Open-Meteo.com 提供',
      refresh: '🔄 刷新数据',
    },
    errors: {
      cityNotFound: '未找到城市。请尝试其他搜索。',
      searchFailed: '搜索城市失败。请重试。',
      locationFailed: '无法获取您的位置。请检查位置权限后重试。',
      fetchFailed: '获取天气数据失败。请重试。',
      noData: '无可用天气数据',
      retry: '重试',
    },
    loading: {
      title: '加载天气数据',
      subtitle: '正在获取您的本地预报...',
    },
    days: {
      today: '今天',
      tomorrow: '明天',
    },
  },
};

export const getTranslation = (lang: Language): Translations => {
  return translations[lang];
};
