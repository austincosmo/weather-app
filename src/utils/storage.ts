/**
 * Safe localStorage wrapper.
 *
 * get/set/remove wrap the underlying localStorage calls in try/catch so the
 * app never crashes when storage is disabled, quota-exceeded, or otherwise
 * unavailable (e.g. private browsing). Every localStorage touch in the app
 * goes through these helpers.
 */
export const storage = {
  get: <T>(key: string, fallback: T): T => {
    try {
      const raw = localStorage.getItem(key);
      if (raw === null) return fallback;
      return JSON.parse(raw) as T;
    } catch {
      return fallback;
    }
  },
  set: <T>(key: string, value: T): void => {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch {
      // Storage unavailable or quota exceeded; silently ignore.
    }
  },
  remove: (key: string): void => {
    try {
      localStorage.removeItem(key);
    } catch {
      // Ignore.
    }
  },
};

/**
 * Shared coordinate validator for URL params, stored location, and selection.
 * lat: -90..90, lon: -180..180.
 */
export const isValidCoordinate = (lat: number, lon: number): boolean =>
  Number.isFinite(lat) &&
  Number.isFinite(lon) &&
  lat >= -90 &&
  lat <= 90 &&
  lon >= -180 &&
  lon <= 180;

export const isValidLatitude = (lat: number): boolean =>
  Number.isFinite(lat) && lat >= -90 && lat <= 90;

export const isValidLongitude = (lon: number): boolean =>
  Number.isFinite(lon) && lon >= -180 && lon <= 180;
