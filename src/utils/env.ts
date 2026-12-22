/**
 * Read a Vite env variable with a current-value default. Vite exposes env
 * variables prefixed with VITE_ on import.meta.env; anything else falls back
 * to the provided default so the code stays meaningful when read directly.
 */
export const getEnv = (key: string, fallback: string): string => {
  try {
    const value = (import.meta.env as Record<string, string | undefined>)[key]
    if (value !== undefined && value !== '') return value
  } catch {
    // import.meta.env unavailable (e.g. some test/sandbox runners).
  }
  return fallback
}

// Base URL of the city-photo proxy (fallback for cities without a curated
// static photo). Override with VITE_PHOTO_PROXY_BASE. The proxy contact is
// the UA contact string used by the Cloudflare function (kzheng@muse.ai).
export const PHOTO_PROXY_BASE = getEnv('VITE_PHOTO_PROXY_BASE', 'https://weather.digitalenergy.work')
