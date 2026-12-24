export type Language = 'en' | 'zh';

export interface Translations {
  header: {
    title: string;
    subtitle: string;
    temperatureUnit: string;
    language: string;
  };
  search: {
    placeholder: string;
    button: string;
    myLocation: string;
  };
  currentWeather: {
    feelsLike: string;
    actual: string;
    dewPoint: string;
    gusts: string;
    todayTotal: string;
    humidity: string;
    windSpeed: string;
    windDirection: string;
    precipitation: string;
    lastUpdated: string;
    airQuality: string;
    aqi: string;
    pm25: string;
  };
  forecast: {
    hourly: string;
    daily: string;
    temperatureChart: string;
    minTemp: string;
    maxTemp: string;
    avgTemp: string;
  };
  charts: {
    summary: string;
  };
  tabs: {
    tabGroup: string;
    forecast: string;
    past10Days: string;
    history: string;
  };
  past10: {
    title: string;
    trend: string;
    today: string;
    precip: string;
    loading: string;
    empty: string;
    error: string;
    common: {
      dismiss: string;
    };
  };
  history: {
    title: string;
    presets: {
      last30: string;
      last90: string;
      last12Months: string;
      sameMonthLastYear: string;
      custom: string;
    };
    startDate: string;
    endDate: string;
    load: string;
    loading: string;
    errorFetch: string;
    coverage: string;
    common: {
      dismiss: string;
    };
    errors: {
      invalidRange: string;
      futureEnd: string;
      startTooEarly: string;
      retry: string;
    };
    summary: {
      title: string;
      avgHigh: string;
      avgLow: string;
      avgHumidity: string;
      avgMean: string;
      maxWind: string;
      rainTotal: string;
      rainyDays: string;
      hottest: string;
      coldest: string;
      hdd: string;
      cdd: string;
      degreeDays: string;
      base: string;
    };
    output: {
      downloadCsv: string;
      downloadJson: string;
      copySummary: string;
      copied: string;
      exportUnits: string;
      metric: string;
      imperial: string;
      source: string;
      range: string;
      on: string;
    };
    legend: {
      meanTemp: string;
      range: string;
      rain: string;
      humidity: string;
    };
  };
  footer: {
    dataProvider: string;
    refresh: string;
    attribution: string;
    openMeteo: string;
    geocoding: string;
    photon: string;
    openStreetMap: string;
  };
  errors: {
    cityNotFound: string;
    searchFailed: string;
    locationFailed: string;
    fetchFailed: string;
    noData: string;
    retry: string;
    staleData: string;
  };
  loading: {
    title: string;
    subtitle: string;
  };
  days: {
    today: string;
    tomorrow: string;
  };
  share: {
    button: string;
    copied: string;
  };
  aqiCategories: {
    good: string;
    moderate: string;
    unhealthyForSensitive: string;
    unhealthy: string;
    veryUnhealthy: string;
    hazardous: string;
  };
  uv: string;
  pressure: string;
  visibility: string;
  sunrise: string;
  sunset: string;
  gusts: string;
  common: {
    dismiss: string;
    photoCredit: string;
  };
}

export const translations: Record<Language, Translations> = {
  en: {
    header: {
      title: 'Weather Forecast',
      subtitle: 'Powered by Open-Meteo API',
      temperatureUnit: 'Temperature unit',
      language: 'Language',
    },
    search: {
      placeholder: 'Search a city…',
      button: 'Search',
      myLocation: 'My Location',
    },
    currentWeather: {
      feelsLike: 'Feels Like',
      actual: 'Actual',
      dewPoint: 'Dew point',
      gusts: 'Gusts',
      todayTotal: 'Today total',
      humidity: 'Humidity',
      windSpeed: 'Wind Speed',
      windDirection: 'Wind Direction',
      precipitation: 'Precipitation',
      lastUpdated: 'Last updated',
      airQuality: 'Air Quality',
      aqi: 'US AQI',
      pm25: 'PM2.5',
    },
    forecast: {
      hourly: 'Hourly Forecast',
      daily: '7-Day Forecast',
      temperatureChart: 'Temperature Chart',
      minTemp: 'Min',
      maxTemp: 'Max',
      avgTemp: 'Avg',
    },
    tabs: {
      tabGroup: 'Tabs',
      forecast: 'Forecast',
      past10Days: 'Past 10 Days',
      history: 'History',
    },
    charts: {
      summary: 'Min {min}°, max {max}°, avg {avg}° {unit}.',
    },
    past10: {
      title: 'Past 10 Days',
      trend: 'Temperature Trend',
      today: 'Today',
      precip: 'mm',
      loading: 'Loading past data…',
      empty: 'No past data available',
      error: 'Failed to load past data. Please try again.',
      common: {
        dismiss: 'Dismiss',
      },
    },
    history: {
      title: 'History',
      presets: {
        last30: 'Last 30 days',
        last90: 'Last 90 days',
        last12Months: 'Last 12 months',
        sameMonthLastYear: 'Same month last year',
        custom: 'Custom range',
      },
      startDate: 'Start date',
      endDate: 'End date',
      load: 'Load',
      loading: 'Loading history data…',
      errorFetch: 'Failed to load history data. Please try again.',
      coverage: 'Data for {covered} of {total} days',
      common: {
        dismiss: 'Dismiss',
      },
      errors: {
        invalidRange: 'Start date must be before or equal to end date.',
        futureEnd: 'End date cannot be in the future.',
        startTooEarly: 'Start date must be on or after 1940-01-01.',
        retry: 'Try Again',
      },
      summary: {
        title: 'History Summary',
        avgHigh: 'Avg High',
        avgLow: 'Avg Low',
        avgHumidity: 'Avg Humidity',
        avgMean: 'Avg Temp',
        maxWind: 'Max Wind',
        rainTotal: 'Rain Total',
        rainyDays: 'Rainy Days',
        hottest: 'Hottest',
        coldest: 'Coldest',
        hdd: 'Heating Degree Days',
        cdd: 'Cooling Degree Days',
        degreeDays: 'degree-days',
        base: 'base 18°C',
      },
      output: {
        downloadCsv: 'Download CSV',
        downloadJson: 'Download JSON',
        copySummary: 'Copy Summary',
        copied: 'Copied to clipboard!',
        exportUnits: 'Export units',
        metric: 'Metric °C',
        imperial: 'Imperial °F',
        source: 'Open-Meteo archive (ERA5 reanalysis). Recent ~5 days may not be included yet.',
        range: 'Range',
        on: 'on',
      },
      legend: {
        meanTemp: 'Mean Temp',
        range: 'High–Low Range',
        rain: 'Rain',
        humidity: 'Humidity',
      },
    },
    footer: {
      dataProvider: 'Data provided by Open-Meteo.com',
      refresh: 'Refresh Data',
      attribution: 'Weather data by',
      openMeteo: 'Open-Meteo',
      geocoding: 'Geocoding by',
      photon: 'Photon (Komoot)',
      openStreetMap: 'OpenStreetMap contributors',
    },
    errors: {
      cityNotFound: 'City not found. Please try another search.',
      searchFailed: 'Failed to search for city. Please try again.',
      locationFailed: 'Unable to get your location. Please check location permissions and try again.',
      fetchFailed: 'Failed to fetch weather data. Please try again.',
      noData: 'No weather data available',
      retry: 'Try Again',
      staleData: 'Stale data',
    },
    loading: {
      title: 'Loading Weather Data',
      subtitle: 'Fetching your local forecast...',
    },
    days: {
      today: 'Today',
      tomorrow: 'Tomorrow',
    },
    share: {
      button: 'Share',
      copied: 'Link copied to clipboard!',
    },
    aqiCategories: {
      good: 'Good',
      moderate: 'Moderate',
      unhealthyForSensitive: 'Unhealthy for Sensitive Groups',
      unhealthy: 'Unhealthy',
      veryUnhealthy: 'Very Unhealthy',
      hazardous: 'Hazardous',
    },
    uv: 'UV Index',
    pressure: 'Pressure',
    visibility: 'Visibility',
    sunrise: 'Sunrise',
    sunset: 'Sunset',
    gusts: 'Gusts',
    common: {
      dismiss: 'Dismiss',
      photoCredit: 'Photo: Wikimedia Commons',
    },
  },
  zh: {
    header: {
      title: '天气预报',
      subtitle: '由 Open-Meteo API 提供支持',
      temperatureUnit: '温度单位',
      language: '语言',
    },
    search: {
      placeholder: '搜索城市…',
      button: '搜索',
      myLocation: '我的位置',
    },
    currentWeather: {
      feelsLike: '体感温度',
      actual: '实际温度',
      dewPoint: '露点',
      gusts: '阵风',
      todayTotal: '今日总计',
      humidity: '湿度',
      windSpeed: '风速',
      windDirection: '风向',
      precipitation: '降水量',
      lastUpdated: '最后更新',
      airQuality: '空气质量',
      aqi: '美国 AQI',
      pm25: 'PM2.5',
    },
    forecast: {
      hourly: '每小时预报',
      daily: '7天预报',
      temperatureChart: '温度图表',
      minTemp: '最低',
      maxTemp: '最高',
      avgTemp: '平均',
    },
    tabs: {
      tabGroup: '标签页',
      forecast: '预报',
      past10Days: '过去10天',
      history: '历史',
    },
    charts: {
      summary: '最低 {min}°，最高 {max}°，平均 {avg}° {unit}。',
    },
    past10: {
      title: '过去10天',
      trend: '气温走势',
      today: '今天',
      precip: '毫米',
      loading: '正在加载过去数据…',
      empty: '暂无过去数据',
      error: '加载过去数据失败，请重试。',
      common: {
        dismiss: '关闭',
      },
    },
    history: {
      title: '历史数据',
      presets: {
        last30: '最近30天',
        last90: '最近90天',
        last12Months: '最近12个月',
        sameMonthLastYear: '去年同月',
        custom: '自定义范围',
      },
      startDate: '开始日期',
      endDate: '结束日期',
      load: '加载',
      loading: '正在加载历史数据…',
      errorFetch: '加载历史数据失败，请重试。',
      coverage: '共 {total} 天，{covered} 天有数据',
      common: {
        dismiss: '关闭',
      },
      errors: {
        invalidRange: '开始日期必须早于或等于结束日期。',
        futureEnd: '结束日期不能是未来日期。',
        startTooEarly: '开始日期必须在 1940-01-01 或之后。',
        retry: '重试',
      },
      summary: {
        title: '历史摘要',
        avgHigh: '平均最高温',
        avgLow: '平均最低温',
        avgHumidity: '平均湿度',
        avgMean: '平均气温',
        maxWind: '最大风速',
        rainTotal: '降水总量',
        rainyDays: '雨天天数',
        hottest: '最高气温',
        coldest: '最低气温',
        hdd: '供暖度日',
        cdd: '制冷度日',
        degreeDays: '度日',
        base: '基准 18°C',
      },
      output: {
        downloadCsv: '下载 CSV',
        downloadJson: '下载 JSON',
        copySummary: '复制摘要',
        copied: '已复制到剪贴板！',
        exportUnits: '导出单位',
        metric: '公制 °C',
        imperial: '英制 °F',
        source: 'Open-Meteo 历史数据存档（ERA5 再分析），最近约 5 天的数据可能尚未包含。',
        range: '范围',
        on: '于',
      },
      legend: {
        meanTemp: '平均温度',
        range: '最高最低温区间',
        rain: '降水',
        humidity: '湿度',
      },
    },
    footer: {
      dataProvider: '数据由 Open-Meteo.com 提供',
      refresh: '刷新数据',
      attribution: '天气数据由',
      openMeteo: 'Open-Meteo',
      geocoding: '地理编码由',
      photon: 'Photon (Komoot)',
      openStreetMap: 'OpenStreetMap 贡献者',
    },
    errors: {
      cityNotFound: '未找到城市。请尝试其他搜索。',
      searchFailed: '搜索城市失败。请重试。',
      locationFailed: '无法获取您的位置。请检查位置权限后重试。',
      fetchFailed: '获取天气数据失败。请重试。',
      noData: '无可用天气数据',
      retry: '重试',
      staleData: '数据已过时',
    },
    loading: {
      title: '加载天气数据',
      subtitle: '正在获取您的本地预报...',
    },
    days: {
      today: '今天',
      tomorrow: '明天',
    },
    share: {
      button: '分享',
      copied: '链接已复制到剪贴板！',
    },
    aqiCategories: {
      good: '优',
      moderate: '良',
      unhealthyForSensitive: '对敏感人群不健康',
      unhealthy: '不健康',
      veryUnhealthy: '非常不健康',
      hazardous: '危险',
    },
    uv: '紫外线指数',
    pressure: '气压',
    visibility: '能见度',
    sunrise: '日出',
    sunset: '日落',
    gusts: '阵风',
    common: {
      dismiss: '关闭',
      photoCredit: '图片：Wikimedia Commons',
    },
  },
};

export const getTranslation = (lang: Language): Translations => {
  return translations[lang];
};
