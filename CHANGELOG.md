# Changelog

## v1.1.0

- Search: Photon (Komoot) is the primary geocoder with Open-Meteo as fallback; search suggestions are allow-listed to `osm_key=place` results.
- Batch 4.3 P1 fixes:
  - City photo: curated photo matches the first address segment only, with a country check ("Paris, Texas" no longer shows Paris, France).
  - `public/_headers`: CSP (connect-src/img-src/style-src/script-src/frame-ancestors), `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`.
  - Weather fetch: ~15s `AbortSignal.timeout` combined with the existing signal; refetch on tab visibility regain when data is stale (>30 min); retry button disabled while refreshing.
  - History: custom ranges over 180 days aggregate monthly (month-year chart labels, HDD/CDD summary).
  - Reduced motion: stars no longer animate.
  - `functions/city-photo.js`: validates resolved URLs point at upload.wikimedia.org, rejects non-photo lead images (SVG, locator/flag/map/seal/emblem/logo), tries zh.wikipedia for CJK names, normalizes cache keys.
- City photos: credit Wikimedia Commons per card.

## v1.0.0

- Initial release: React 19 + TypeScript + Vite weather app powered by Open-Meteo, with bilingual UI, forecast / past 10 days / history tabs, city photos, and PWA support.
