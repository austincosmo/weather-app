// Module-level cache so repeat loads across the page lifetime are instant.
// Maps city name -> thumbnail URL, or null when no photo exists.
export const photoCache = new Map<string, string | null>();

const storageKey = (name: string) => `city-photo4:${name}`;

/** Reads a cached photo URL from memory or localStorage. undefined when never looked up. */
export const readStoredPhoto = (name: string): string | null | undefined => {
  if (photoCache.has(name)) return photoCache.get(name);
  try {
    const raw = localStorage.getItem(storageKey(name));
    if (raw === null) return undefined;
    return raw === 'null' ? null : raw;
  } catch {
    return undefined;
  }
};

export const writeStoredPhoto = (name: string, url: string | null): void => {
  try {
    localStorage.setItem(storageKey(name), url == null ? 'null' : url);
  } catch {
    /* localStorage unavailable; fall back to the module cache only. */
  }
};
