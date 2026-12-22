import type { TemperatureUnit } from '../services/weatherService';
import type { Language } from '../i18n/translations';
import { isValidLatitude, isValidLongitude } from './storage';

export type UrlParams = {
  lat?: number;
  lon?: number;
  city?: string;
  lang?: Language;
  unit?: TemperatureUnit;
};

export const parseUrlParams = (): UrlParams => {
  const params = new URLSearchParams(window.location.search);
  const latRaw = params.get('lat');
  const lonRaw = params.get('lon');
  let lat: number | undefined;
  let lon: number | undefined;
  if (latRaw !== null && latRaw.trim() !== '') {
    const n = Number(latRaw);
    if (Number.isFinite(n) && isValidLatitude(n)) lat = n;
  }
  if (lonRaw !== null && lonRaw.trim() !== '') {
    const n = Number(lonRaw);
    if (Number.isFinite(n) && isValidLongitude(n)) lon = n;
  }
  const cityRaw = params.get('city')?.trim().slice(0, 200);
  const langRaw = params.get('lang');
  const unitRaw = params.get('unit');
  return {
    lat,
    lon,
    city: cityRaw ? cityRaw : undefined,
    lang: langRaw === 'en' || langRaw === 'zh' ? langRaw : undefined,
    unit: unitRaw === 'celsius' || unitRaw === 'fahrenheit' ? unitRaw : undefined,
  };
};
